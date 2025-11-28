const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const PDFDocument = require('pdfkit');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Configuración para producción
const isProduction = process.env.NODE_ENV === 'production';

// Middleware
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static('public'));

// Configuración de sesión para producción
app.use(session({
    secret: process.env.SESSION_SECRET || 'carrito-secreto',
    resave: false,
    saveUninitialized: false,
    cookie: { 
        secure: isProduction, // HTTPS en producción
        maxAge: 24 * 60 * 60 * 1000,
        httpOnly: true
    }
}));

// Configuración EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Configuración de la base de datos
const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'carrito_compras',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
};

const pool = mysql.createPool(dbConfig);

// Middleware para verificar autenticación
const requireAuth = (req, res, next) => {
    if (!req.session.user) {
        return res.redirect('/login');
    }
    next();
};

// Middleware para compartir datos del usuario con las vistas
app.use((req, res, next) => {
    res.locals.user = req.session.user || null;
    next();
});

// Función para convertir precios a números
const parseProductPrices = (products) => {
    return products.map(product => ({
        ...product,
        precio: parseFloat(product.precio)
    }));
};

// Función para convertir items del carrito
const parseCartPrices = (cart) => {
    if (!cart) return [];
    return cart.map(item => ({
        ...item,
        precio: parseFloat(item.precio)
    }));
};

// Rutas

// Página principal - Productos
app.get('/', async (req, res) => {
    try {
        const connection = await pool.getConnection();
        const [products] = await connection.execute('SELECT * FROM productos WHERE stock > 0');
        connection.release();
        
        res.render('index', { 
            title: 'Tienda de Tecnología',
            products: parseProductPrices(products),
            cartCount: req.session.cart ? req.session.cart.reduce((total, item) => total + item.quantity, 0) : 0
        });
    } catch (error) {
        console.error('Error al obtener productos:', error);
        res.status(500).send('Error del servidor');
    }
});

// Login
app.get('/login', (req, res) => {
    if (req.session.user) {
        return res.redirect('/');
    }
    res.render('login', { title: 'Iniciar Sesión', error: null });
});

app.post('/login', async (req, res) => {
    const { email, password } = req.body;
    
    try {
        const connection = await pool.getConnection();
        const [users] = await connection.execute('SELECT * FROM usuarios WHERE email = ?', [email]);
        connection.release();
        
        if (users.length === 0) {
            return res.render('login', { title: 'Iniciar Sesión', error: 'Usuario no encontrado' });
        }
        
        const user = users[0];
        const validPassword = await bcrypt.compare(password, user.password);
        
        if (!validPassword) {
            return res.render('login', { title: 'Iniciar Sesión', error: 'Contraseña incorrecta' });
        }
        
        req.session.user = {
            id: user.id,
            nombre: user.nombre,
            email: user.email
        };
        
        res.redirect('/');
    } catch (error) {
        console.error('Error en login:', error);
        res.render('login', { title: 'Iniciar Sesión', error: 'Error del servidor' });
    }
});

// Registro
app.get('/register', (req, res) => {
    if (req.session.user) {
        return res.redirect('/');
    }
    res.render('register', { title: 'Registrarse', error: null });
});

app.post('/register', async (req, res) => {
    const { nombre, email, password, confirmPassword } = req.body;
    
    if (password !== confirmPassword) {
        return res.render('register', { title: 'Registrarse', error: 'Las contraseñas no coinciden' });
    }
    
    try {
        const connection = await pool.getConnection();
        
        // Verificar si el usuario ya existe
        const [existingUsers] = await connection.execute('SELECT id FROM usuarios WHERE email = ?', [email]);
        
        if (existingUsers.length > 0) {
            connection.release();
            return res.render('register', { title: 'Registrarse', error: 'El email ya está registrado' });
        }
        
        // Hash de la contraseña
        const hashedPassword = await bcrypt.hash(password, 10);
        
        // Insertar nuevo usuario
        await connection.execute(
            'INSERT INTO usuarios (nombre, email, password) VALUES (?, ?, ?)',
            [nombre, email, hashedPassword]
        );
        
        connection.release();
        res.redirect('/login');
    } catch (error) {
        console.error('Error en registro:', error);
        res.render('register', { title: 'Registrarse', error: 'Error del servidor' });
    }
});

// Logout
app.post('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/');
});

// Carrito
app.get('/cart', requireAuth, (req, res) => {
    const cart = parseCartPrices(req.session.cart) || [];
    const total = cart.reduce((sum, item) => sum + (item.precio * item.quantity), 0);
    
    res.render('cart', {
        title: 'Carrito de Compras',
        cart,
        total: total.toFixed(2),
        cartCount: cart.reduce((total, item) => total + item.quantity, 0)
    });
});

// Agregar al carrito
app.post('/cart/add', requireAuth, async (req, res) => {
    const { productId, quantity = 1 } = req.body;
    
    try {
        const connection = await pool.getConnection();
        const [products] = await connection.execute('SELECT * FROM productos WHERE id = ?', [productId]);
        connection.release();
        
        if (products.length === 0) {
            return res.status(404).json({ success: false, message: 'Producto no encontrado' });
        }
        
        const product = products[0];
        const productPrice = parseFloat(product.precio); // Convertir a número
        
        if (!req.session.cart) {
            req.session.cart = [];
        }
        
        const existingItemIndex = req.session.cart.findIndex(item => item.id == productId);
        
        if (existingItemIndex > -1) {
            req.session.cart[existingItemIndex].quantity += parseInt(quantity);
        } else {
            req.session.cart.push({
                id: product.id,
                nombre: product.nombre,
                precio: productPrice, // Usar número en lugar de string
                imagen: product.imagen,
                quantity: parseInt(quantity)
            });
        }
        
        const cartCount = req.session.cart.reduce((total, item) => total + item.quantity, 0);
        
        res.json({ 
            success: true, 
            message: 'Producto agregado al carrito',
            cartCount 
        });
    } catch (error) {
        console.error('Error al agregar al carrito:', error);
        res.status(500).json({ success: false, message: 'Error del servidor' });
    }
});

// Actualizar carrito
app.post('/cart/update', requireAuth, (req, res) => {
    const { productId, quantity } = req.body;
    
    if (!req.session.cart) {
        return res.json({ success: false, message: 'Carrito vacío' });
    }
    
    const itemIndex = req.session.cart.findIndex(item => item.id == productId);
    
    if (itemIndex > -1) {
        if (quantity <= 0) {
            req.session.cart.splice(itemIndex, 1);
        } else {
            req.session.cart[itemIndex].quantity = parseInt(quantity);
        }
    }
    
    const cart = parseCartPrices(req.session.cart);
    const total = cart.reduce((sum, item) => sum + (item.precio * item.quantity), 0);
    const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
    
    res.json({ 
        success: true, 
        total: total.toFixed(2),
        cartCount 
    });
});

// Eliminar del carrito
app.post('/cart/remove', requireAuth, (req, res) => {
    const { productId } = req.body;
    
    if (!req.session.cart) {
        return res.json({ success: false, message: 'Carrito vacío' });
    }
    
    req.session.cart = req.session.cart.filter(item => item.id != productId);
    
    const cart = parseCartPrices(req.session.cart);
    const total = cart.reduce((sum, item) => sum + (item.precio * item.quantity), 0);
    const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
    
    res.json({ 
        success: true, 
        total: total.toFixed(2),
        cartCount 
    });
});

// Finalizar compra
app.post('/checkout', requireAuth, async (req, res) => {
    if (!req.session.cart || req.session.cart.length === 0) {
        return res.redirect('/cart');
    }
    
    try {
        const connection = await pool.getConnection();
        
        // Calcular total (usando precios convertidos)
        const cart = parseCartPrices(req.session.cart);
        const total = cart.reduce((sum, item) => sum + (item.precio * item.quantity), 0);
        
        // Crear pedido
        const [orderResult] = await connection.execute(
            'INSERT INTO pedidos (usuario_id, total, fecha) VALUES (?, ?, NOW())',
            [req.session.user.id, total]
        );
        
        const orderId = orderResult.insertId;
        
        // Agregar items del pedido
        for (const item of cart) {
            await connection.execute(
                'INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio) VALUES (?, ?, ?, ?)',
                [orderId, item.id, item.quantity, item.precio]
            );
            
            // Actualizar stock
            await connection.execute(
                'UPDATE productos SET stock = stock - ? WHERE id = ?',
                [item.quantity, item.id]
            );
        }
        
        connection.release();
        
        // Limpiar carrito
        req.session.cart = [];
        
        res.redirect(`/ticket/${orderId}`);
    } catch (error) {
        console.error('Error en checkout:', error);
        res.status(500).send('Error al procesar la compra');
    }
});

// Ticket de compra
app.get('/ticket/:id', requireAuth, async (req, res) => {
    try {
        const connection = await pool.getConnection();
        const [orders] = await connection.execute(`
            SELECT p.*, u.nombre as usuario_nombre, u.email 
            FROM pedidos p 
            JOIN usuarios u ON p.usuario_id = u.id 
            WHERE p.id = ? AND p.usuario_id = ?
        `, [req.params.id, req.session.user.id]);
        
        if (orders.length === 0) {
            return res.status(404).send('Pedido no encontrado');
        }
        
        const [items] = await connection.execute(`
            SELECT pi.*, pr.nombre, pr.imagen 
            FROM pedido_items pi 
            JOIN productos pr ON pi.producto_id = pr.id 
            WHERE pi.pedido_id = ?
        `, [req.params.id]);
        
        connection.release();
        
        // Convertir precios de items
        const itemsWithNumbers = items.map(item => ({
            ...item,
            precio: parseFloat(item.precio)
        }));
        
        res.render('ticket', {
            title: 'Ticket de Compra',
            order: orders[0],
            items: itemsWithNumbers,
            cartCount: 0
        });
    } catch (error) {
        console.error('Error al obtener ticket:', error);
        res.status(500).send('Error del servidor');
    }
});

// Generar PDF del ticket
app.get('/ticket/:id/pdf', requireAuth, async (req, res) => {
    try {
        const connection = await pool.getConnection();
        const [orders] = await connection.execute(`
            SELECT p.*, u.nombre as usuario_nombre, u.email 
            FROM pedidos p 
            JOIN usuarios u ON p.usuario_id = u.id 
            WHERE p.id = ? AND p.usuario_id = ?
        `, [req.params.id, req.session.user.id]);
        
        if (orders.length === 0) {
            return res.status(404).send('Pedido no encontrado');
        }
        
        const [items] = await connection.execute(`
            SELECT pi.*, pr.nombre 
            FROM pedido_items pi 
            JOIN productos pr ON pi.producto_id = pr.id 
            WHERE pi.pedido_id = ?
        `, [req.params.id]);
        
        connection.release();

        const order = orders[0];
        const orderTotal = parseFloat(order.total);
        
        // Crear documento PDF
        const doc = new PDFDocument();
        
        // Configurar headers para descarga
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=ticket-${order.id}.pdf`);
        
        doc.pipe(res);
        
        // Logo y encabezado
        doc.fontSize(20).text('TECHSTORE', 50, 50);
        doc.fontSize(16).text('Ticket de Compra', 50, 80);
        doc.fontSize(10).text('Gracias por su compra', 50, 100);
        
        // Línea separadora
        doc.moveTo(50, 120).lineTo(550, 120).stroke();
        
        // Información del pedido
        doc.fontSize(12);
        doc.text(`Número de Pedido: ${order.id}`, 50, 140);
        doc.text(`Fecha: ${new Date(order.fecha).toLocaleDateString('es-MX')}`, 50, 160);
        doc.text(`Cliente: ${order.usuario_nombre}`, 50, 180);
        doc.text(`Email: ${order.email}`, 50, 200);
        
        // Espacio
        doc.moveTo(50, 220).lineTo(550, 220).stroke();
        
        // Encabezado de productos
        let y = 240;
        doc.fontSize(12).font('Helvetica-Bold');
        doc.text('Producto', 50, y);
        doc.text('Cantidad', 300, y);
        doc.text('Precio', 400, y);
        doc.text('Subtotal', 480, y);
        
        y += 30;
        doc.font('Helvetica');
        
        // Productos
        items.forEach(item => {
            const itemPrice = parseFloat(item.precio);
            const subtotal = itemPrice * item.cantidad;
            
            // Nombre del producto (puede necesitar ajuste si es muy largo)
            const productName = item.nombre.length > 30 ? item.nombre.substring(0, 30) + '...' : item.nombre;
            
            doc.text(productName, 50, y);
            doc.text(item.cantidad.toString(), 300, y);
            doc.text(`$${itemPrice.toFixed(2)}`, 400, y);
            doc.text(`$${subtotal.toFixed(2)}`, 480, y);
            
            y += 20;
            
            // Si hay muchos productos, crear nueva página
            if (y > 700) {
                doc.addPage();
                y = 50;
            }
        });
        
        // Totales
        y += 20;
        doc.moveTo(50, y).lineTo(550, y).stroke();
        y += 20;
        
        doc.font('Helvetica-Bold');
        doc.text('Subtotal:', 400, y);
        doc.text(`$${orderTotal.toFixed(2)}`, 480, y);
        
        y += 20;
        doc.text('IVA (16%):', 400, y);
        doc.text(`$${(orderTotal * 0.16).toFixed(2)}`, 480, y);
        
        y += 20;
        doc.text('TOTAL:', 400, y);
        doc.text(`$${(orderTotal * 1.16).toFixed(2)}`, 480, y);
        
        // Pie de página
        y += 40;
        doc.font('Helvetica');
        doc.fontSize(10).text('¡Gracias por su compra!', 50, y);
        y += 15;
        doc.text('Para cualquier aclaración, contacte a: soporte@techstore.com', 50, y);
        
        doc.end();
    } catch (error) {
        console.error('Error al generar PDF:', error);
        res.status(500).send('Error al generar PDF: ' + error.message);
    }
});

// Perfil del usuario con historial
app.get('/profile', requireAuth, async (req, res) => {
    try {
        const connection = await pool.getConnection();
        const [orders] = await connection.execute(`
            SELECT p.* 
            FROM pedidos p 
            WHERE p.usuario_id = ? 
            ORDER BY p.fecha DESC
        `, [req.session.user.id]);
        
        connection.release();
        
        // Convertir totales de pedidos
        const ordersWithNumbers = orders.map(order => ({
            ...order,
            total: parseFloat(order.total)
        }));
        
        res.render('profile', {
            title: 'Mi Perfil',
            orders: ordersWithNumbers,
            cartCount: req.session.cart ? req.session.cart.reduce((total, item) => total + item.quantity, 0) : 0
        });
    } catch (error) {
        console.error('Error al obtener perfil:', error);
        res.status(500).send('Error del servidor');
    }
});

// Detalle del pedido
app.get('/order/:id', requireAuth, async (req, res) => {
    try {
        const connection = await pool.getConnection();
        const [orders] = await connection.execute(`
            SELECT p.* 
            FROM pedidos p 
            WHERE p.id = ? AND p.usuario_id = ?
        `, [req.params.id, req.session.user.id]);
        
        if (orders.length === 0) {
            return res.status(404).send('Pedido no encontrado');
        }
        
        const [items] = await connection.execute(`
            SELECT pi.*, pr.nombre, pr.imagen 
            FROM pedido_items pi 
            JOIN productos pr ON pi.producto_id = pr.id 
            WHERE pi.pedido_id = ?
        `, [req.params.id]);
        
        connection.release();
        
        // Convertir precios
        const orderWithNumbers = {
            ...orders[0],
            total: parseFloat(orders[0].total)
        };
        
        const itemsWithNumbers = items.map(item => ({
            ...item,
            precio: parseFloat(item.precio)
        }));
        
        res.render('order-detail', {
            title: `Pedido #${orders[0].id}`,
            order: orderWithNumbers,
            items: itemsWithNumbers,
            cartCount: req.session.cart ? req.session.cart.reduce((total, item) => total + item.quantity, 0) : 0
        });
    } catch (error) {
        console.error('Error al obtener pedido:', error);
        res.status(500).send('Error del servidor');
    }
});

app.listen(PORT, () => {
    console.log(`Servidor ejecutándose en http://localhost:${PORT}`);
});
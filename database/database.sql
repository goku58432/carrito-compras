-- Crear base de datos
CREATE DATABASE IF NOT EXISTS carrito_compras;
USE carrito_compras;

-- Tabla de usuarios
CREATE TABLE usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- En la creación de la tabla productos
CREATE TABLE productos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    precio DECIMAL(10,2) NOT NULL, -- Esto está bien
    stock INT NOT NULL,
    imagen VARCHAR(255),
    categoria VARCHAR(50),
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de pedidos
CREATE TABLE pedidos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL,
    total DECIMAL(10,2) NOT NULL,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

-- Tabla de items del pedido
CREATE TABLE pedido_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    pedido_id INT NOT NULL,
    producto_id INT NOT NULL,
    cantidad INT NOT NULL,
    precio DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (pedido_id) REFERENCES pedidos(id),
    FOREIGN KEY (producto_id) REFERENCES productos(id)
);

-- Insertar productos de tecnología
INSERT INTO productos (nombre, descripcion, precio, stock, imagen, categoria) VALUES
('iPhone 15 Pro', 'Último modelo de iPhone con cámara profesional', 1299.99, 15, '/images/iphone15.jpg', 'Smartphones'),
('Samsung Galaxy S24', 'Android de última generación con IA', 999.99, 12, '/images/galaxy24.jpg', 'Smartphones'),
('MacBook Air M2', 'Laptop ultradelgada con chip M2', 1199.99, 8, '/images/macbook.jpg', 'Laptops'),
('Dell XPS 13', 'Laptop premium con pantalla InfinityEdge', 899.99, 10, '/images/dellxps.jpg', 'Laptops'),
('iPad Pro 12.9', 'Tablet profesional con pantalla Liquid Retina', 1099.99, 6, '/images/ipadpro.jpg', 'Tablets'),
('Samsung Tab S9', 'Tablet Android de alto rendimiento', 799.99, 9, '/images/tabs9.jpg', 'Tablets'),
('Apple Watch Series 9', 'Smartwatch con monitor avanzado de salud', 399.99, 20, '/images/applewatch.jpg', 'Wearables'),
('Samsung Galaxy Watch', 'Reloj inteligente con Android Wear', 299.99, 18, '/images/galaxywatch.jpg', 'Wearables'),
('AirPods Pro', 'Audífonos inalámbricos con cancelación de ruido', 249.99, 25, '/images/airpods.jpg', 'Audio'),
('Sony WH-1000XM5', 'Audífonos con cancelación de ruido líder', 349.99, 12, '/images/sonyxm5.jpg', 'Audio'),
('PlayStation 5', 'Consola de videojuegos de última generación', 499.99, 5, '/images/ps5.jpg', 'Gaming'),
('Xbox Series X', 'Consola de Microsoft con Game Pass', 499.99, 7, '/images/xbox.jpg', 'Gaming'),
('Nintendo Switch OLED', 'Consola híbrida para gaming en movimiento', 349.99, 10, '/images/switch.jpg', 'Gaming'),
('Monitor Samsung 4K', 'Monitor UHD de 32 pulgadas para trabajo y gaming', 399.99, 8, '/images/monitor.jpg', 'Monitores'),
('Teclado Mecánico RGB', 'Teclado gaming con switches mecánicos', 129.99, 15, '/images/teclado.jpg', 'Periféricos'),
('Mouse Logitech G Pro', 'Mouse gaming profesional con sensor HERO', 79.99, 20, '/images/mouse.jpg', 'Periféricos'),
('Webcam Logitech 4K', 'Cámara web para streaming y videollamadas', 199.99, 12, '/images/webcam.jpg', 'Accesorios'),
('SSD Samsung 1TB', 'Disco sólido de alta velocidad NVMe', 89.99, 30, '/images/ssd.jpg', 'Componentes'),
('Router WiFi 6', 'Router de última generación con WiFi 6', 149.99, 10, '/images/router.jpg', 'Redes'),
('Power Bank 20000mAh', 'Batería externa de alta capacidad', 49.99, 25, '/images/powerbank.jpg', 'Accesorios');

-- Insertar usuarios de prueba (contraseña: password123)
INSERT INTO usuarios (nombre, email, password) VALUES 
('Usuario Demo', 'usuario@test.com', '$2a$10$8K1p/a0dRTlB0Z6bB8GQeO5Q2JkZ5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y'),
('Cliente Tech', 'cliente@tech.com', '$2a$10$8K1p/a0dRTlB0Z6bB8GQeO5Q2JkZ5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y5Y');
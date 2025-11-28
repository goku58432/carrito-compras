// Funciones del carrito
class CartManager {
    constructor() {
        this.initEventListeners();
    }

    initEventListeners() {
        // Agregar al carrito
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('add-to-cart')) {
                this.addToCart(e.target);
            }
        });

        // Actualizar cantidad
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('quantity-btn')) {
                this.updateQuantity(e.target);
            }
        });

        // Eliminar del carrito
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('remove-from-cart')) {
                this.removeFromCart(e.target);
            }
        });
    }

    async addToCart(button) {
        const productId = button.dataset.productId;
        
        try {
            const response = await fetch('/cart/add', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    productId: productId,
                    quantity: 1
                })
            });

            const result = await response.json();

            if (result.success) {
                this.showMessage('Producto agregado al carrito', 'success');
                this.updateCartCount(result.cartCount);
                
                // Actualizar botón temporalmente
                const originalText = button.innerHTML;
                button.innerHTML = '<i class="fas fa-check"></i> Agregado';
                button.disabled = true;
                
                setTimeout(() => {
                    button.innerHTML = originalText;
                    button.disabled = false;
                }, 2000);
            } else {
                this.showMessage(result.message, 'error');
            }
        } catch (error) {
            console.error('Error:', error);
            this.showMessage('Error al agregar al carrito', 'error');
        }
    }

    async updateQuantity(button) {
        const item = button.closest('.cart-item');
        const productId = item.dataset.productId;
        const quantityInput = item.querySelector('.quantity-input');
        let quantity = parseInt(quantityInput.value);

        if (button.classList.contains('increase')) {
            quantity++;
        } else if (button.classList.contains('decrease') && quantity > 1) {
            quantity--;
        }

        await this.updateCartItem(productId, quantity);
    }

    async updateCartItem(productId, quantity) {
        try {
            const response = await fetch('/cart/update', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    productId: productId,
                    quantity: quantity
                })
            });

            const result = await response.json();

            if (result.success) {
                this.updateCartDisplay(result);
            } else {
                this.showMessage(result.message, 'error');
            }
        } catch (error) {
            console.error('Error:', error);
            this.showMessage('Error al actualizar carrito', 'error');
        }
    }

    async removeFromCart(button) {
        const item = button.closest('.cart-item');
        const productId = item.dataset.productId;

        try {
            const response = await fetch('/cart/remove', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    productId: productId
                })
            });

            const result = await response.json();

            if (result.success) {
                item.remove();
                this.updateCartDisplay(result);
                this.showMessage('Producto eliminado del carrito', 'success');
                
                // Si no hay más items, recargar la página
                if (document.querySelectorAll('.cart-item').length === 0) {
                    location.reload();
                }
            } else {
                this.showMessage(result.message, 'error');
            }
        } catch (error) {
            console.error('Error:', error);
            this.showMessage('Error al eliminar del carrito', 'error');
        }
    }

    updateCartDisplay(data) {
        // Actualizar total
        const totalElement = document.querySelector('.summary-total');
        if (totalElement) {
            totalElement.textContent = `$${data.total}`;
        }

        // Actualizar contador del carrito
        this.updateCartCount(data.cartCount);
    }

    updateCartCount(count) {
        const cartCountElements = document.querySelectorAll('.cart-count');
        cartCountElements.forEach(element => {
            element.textContent = count;
        });
    }

    showMessage(message, type) {
        // Crear elemento de mensaje
        const messageDiv = document.createElement('div');
        messageDiv.className = `alert alert-${type}`;
        messageDiv.textContent = message;

        // Agregar al inicio del main
        const main = document.querySelector('.main');
        main.insertBefore(messageDiv, main.firstChild);

        // Remover después de 3 segundos
        setTimeout(() => {
            messageDiv.remove();
        }, 3000);
    }
}

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
    new CartManager();
});

// Funciones para formularios de login/register
function validateForm(form) {
    const inputs = form.querySelectorAll('input[required]');
    let isValid = true;

    inputs.forEach(input => {
        if (!input.value.trim()) {
            isValid = false;
            input.style.borderColor = 'var(--danger)';
        } else {
            input.style.borderColor = '';
        }
    });

    return isValid;
}

// Manejar envío de formularios de autenticación
const authForms = document.querySelectorAll('.auth-form');
authForms.forEach(form => {
    form.addEventListener('submit', (e) => {
        if (!validateForm(form)) {
            e.preventDefault();
            alert('Por favor, completa todos los campos requeridos.');
        }
    });
});

let productos = [];
let carrito = [];
const formatterCLP = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });

function cargarStock(productos) {
    const stockGuardado = JSON.parse(localStorage.getItem('stockMinimol'));
    if (!stockGuardado) return;
    productos.forEach((p, i) => {
        if (typeof stockGuardado[p.id] === 'number') productos[i].stock = stockGuardado[p.id];
    });
}

function calcularDescuento(cantidad, precio) {
    if (cantidad < 10) return precio * cantidad;
    const bloques = Math.floor(cantidad / 10);
    const descuento = Math.min(bloques * 0.1, 0.3);
    return precio * cantidad * (1 - descuento);
}

function mostrarMensaje(texto, tipo = 'info') {
    const msg = document.createElement('div');
    msg.className = 'mensaje-flotante ' + tipo;
    msg.innerText = texto;
    document.body.appendChild(msg);
    requestAnimationFrame(() => msg.classList.add('visible'));
    setTimeout(() => { msg.classList.remove('visible'); setTimeout(() => msg.remove(), 400); }, 1800);
}

function renderProductos() {
    const cont = document.getElementById('productosLista');
    cont.innerHTML = '';
    productos.forEach(prod => {
        const stockClass = prod.stock <= 5 ? 'prod-stock bajo' : 'prod-stock';
        const emojiMatch = prod.nombre.match(/\p{Emoji}/gu);
        const emoji = emojiMatch ? emojiMatch[emojiMatch.length - 1] : '🛒';
        const pesajeMatch = prod.nombre.match(/(\d+\s?(kg|g|ml|u|l))/i);
        const pesaje = pesajeMatch ? pesajeMatch[0] : '';
        const nombreSinEmoji = prod.nombre.replace(/\p{Emoji}/gu, '').replace(/(\d+\s?(kg|g|ml|u|l))/i, '').trim();
        cont.innerHTML += `
        <div class="producto-minimal card-anim">
            <div class="prod-img">${emoji}</div>
            <div class="prod-info">
                <span class="prod-nombre">${nombreSinEmoji}</span>
                <span class="${stockClass}">Stock: ${prod.stock}${prod.stock <= 5 ? ' ⚠️' : ''}</span>
                <span class="prod-pesaje">${pesaje}</span>
                <div class="cantidad-control">
                    <button class="restar" data-id="${prod.id}" data-delta="-1" aria-label="Restar">-</button>
                    <input id="cant_${prod.id}" type="number" min="1" max="${prod.stock}" value="1" readonly>
                    <button class="sumar" data-id="${prod.id}" data-delta="1" aria-label="Sumar">+</button>
                </div>
                <button class="agregar" onclick="agregarAlCarrito(${prod.id})" ${prod.stock === 0 ? 'disabled' : ''}>Agregar</button>
                <span class="prod-precio">${formatterCLP.format(prod.precio)}</span>
            </div>
        </div>
        `;
    });
    setTimeout(() => {
        document.querySelectorAll('.card-anim').forEach(c => c.classList.add('in'));
        setupQuantityControls();
    }, 10);
}

function setupQuantityControls() {
    document.querySelectorAll('.cantidad-control button').forEach(btn => {
        btn.onpointerdown = function(e) {
            e.preventDefault();
            const id = parseInt(btn.dataset.id);
            const delta = parseInt(btn.dataset.delta);
            if (isNaN(id) || isNaN(delta)) return;
            cambiarCantidad(id, delta);
            if (btn._holdTimeout) clearTimeout(btn._holdTimeout);
            if (btn._holdTimer) clearInterval(btn._holdTimer);
            btn._holdTimeout = setTimeout(() => {
                btn._holdTimer = setInterval(() => cambiarCantidad(id, delta), 140);
            }, 400);
        };
        const stopHold = () => {
            if (btn._holdTimeout) { clearTimeout(btn._holdTimeout); btn._holdTimeout = null; }
            if (btn._holdTimer) { clearInterval(btn._holdTimer); btn._holdTimer = null; }
        };
        btn.onpointerup = btn.onpointercancel = btn.onpointerleave = stopHold;
        btn.onkeydown = function(e) {
            if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter') {
                e.preventDefault();
                const id = parseInt(btn.dataset.id);
                const delta = parseInt(btn.dataset.delta);
                if (isNaN(id) || isNaN(delta)) return;
                cambiarCantidad(id, delta);
                if (btn._keyInterval) clearInterval(btn._keyInterval);
                btn._keyInterval = setInterval(() => cambiarCantidad(id, delta), 160);
            }
        };
        btn.onkeyup = function(e) {
            if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter') {
                if (btn._keyInterval) { clearInterval(btn._keyInterval); btn._keyInterval = null; }
            }
        };
    });
}

window.cambiarCantidad = function(id, delta) {
    const input = document.getElementById('cant_' + id);
    if (!input) return;
    let val = parseInt(input.value) || 1;
    const prod = productos.find(p => p.id === id);
    val += delta;
    if (val < 1) val = 1;
    if (val > prod.stock) val = prod.stock;
    input.value = val;
};

window.agregarAlCarrito = function(id) {
    const prod = productos.find(p => p.id === id);
    const input = document.getElementById('cant_' + id);
    const cant = parseInt(input.value);
    if (!cant || cant < 1 || cant > prod.stock) { mostrarMensaje('Cantidad inválida', 'error'); return; }
    const item = carrito.find(i => i.id === id);
    if (item) item.cantidad += cant; else carrito.push({ id, nombre: prod.nombre, precio: prod.precio, cantidad: cant });
    prod.stock -= cant;
    renderProductos();
    renderCarrito();
    input.value = 1;
    mostrarMensaje('Producto agregado', 'ok');
};

window.eliminarDelCarrito = function(idx) {
    const item = carrito[idx];
    const prod = productos.find(p => p.id === item.id);
    prod.stock += item.cantidad;
    carrito.splice(idx, 1);
    renderProductos();
    renderCarrito();
};

function actualizarContador() {
    const c = document.getElementById('carritoCount');
    if (!c) return;
    const total = carrito.reduce((s, i) => s + i.cantidad, 0);
    c.innerText = total;
}

function renderCarrito() {
    const items = document.getElementById('carritoItems');
    const totalEl = document.getElementById('carritoTotal');
    if (carrito.length === 0) {
        items.innerHTML = '<em>El carrito está vacío</em>';
        totalEl.innerHTML = '';
        document.getElementById('finalizarCompra').style.display = 'none';
        actualizarContador();
        return;
    }
    let total = 0;
    items.innerHTML = '';
    let totalConDescuento = 0;
    let totalSinDescuento = 0;
    carrito.forEach((item, idx) => {
        const sinDesc = item.precio * item.cantidad;
        const conDesc = calcularDescuento(item.cantidad, item.precio);
        const porcentaje = sinDesc > 0 ? Math.round((1 - conDesc / sinDesc) * 100) : 0;
        totalSinDescuento += sinDesc;
        totalConDescuento += conDesc;
        items.innerHTML += `<div>${item.nombre} x${item.cantidad} - <span style="text-decoration:line-through;color:#777;margin-right:0.5rem;">${formatterCLP.format(sinDesc)}</span> <span style="color:#039be5;font-weight:600;">${formatterCLP.format(conDesc)}</span>${porcentaje > 0 ? ' <span style="color:#039be5;font-size:0.95em;">(' + porcentaje + '% desc.)</span>' : ''} <button onclick='eliminarDelCarrito(${idx})'>Quitar</button></div>`;
    });
    totalEl.innerHTML = `<div style="margin-bottom:0.35rem;">Total sin descuento: <span style="text-decoration:line-through;color:#777;">${formatterCLP.format(totalSinDescuento)}</span></div><div>Total con descuento: <strong style="color:#01579b;">${formatterCLP.format(totalConDescuento)}</strong></div>`;
    document.getElementById('finalizarCompra').style.display = 'block';
    actualizarContador();
    if (typeof aplicarPulse === 'function') aplicarPulse();
}

document.getElementById('finalizarCompra').onclick = function() {
    const stockObj = {};
    productos.forEach(p => stockObj[p.id] = p.stock);
    localStorage.setItem('stockMinimol', JSON.stringify(stockObj));
    const ventas = JSON.parse(localStorage.getItem('ventasMinimol')) || [];
    ventas.push({ fecha: new Date().toISOString(), items: [...carrito] });
    localStorage.setItem('ventasMinimol', JSON.stringify(ventas));
    carrito = [];
    renderProductos();
    renderCarrito();
    mostrarMensaje('¡Venta registrada!', 'ok');
};

let abierto = false;
function setupCartToggle() {
    const carritoPanel = document.getElementById('carritoPanel');
    const carritoToggle = document.getElementById('carritoToggle');
    if (!carritoPanel || !carritoToggle) return;
    let backdrop = document.getElementById('carritoBackdrop');
    if (!backdrop) { backdrop = document.createElement('div'); backdrop.id = 'carritoBackdrop'; document.body.appendChild(backdrop); }
    function aplicarPulse() {
        const btn = document.getElementById('finalizarCompra');
        if (!btn) return;
        btn.classList.remove('pulse', 'pulse-strong');
        const tieneMayor = carrito.some(i => i.cantidad >= 10);
        if (tieneMayor) btn.classList.add('pulse-strong'); else btn.classList.add('pulse');
    }
    function abrir() { abierto = true; carritoPanel.classList.add('abierto'); backdrop.classList.add('visible'); aplicarPulse(); }
    function cerrar() { abierto = false; carritoPanel.classList.remove('abierto'); backdrop.classList.remove('visible'); const btn = document.getElementById('finalizarCompra'); if (btn) btn.classList.remove('pulse','pulse-strong'); }
    carritoToggle.onclick = function(e) { e.stopPropagation(); abierto ? cerrar() : abrir(); };
    backdrop.onclick = function() { cerrar(); };
    document.addEventListener('keydown', function(e) { if (e.key === 'Escape') cerrar(); });
}

fetch('productos.json')
    .then(r => r.json())
    .then(data => {
        productos = data;
        cargarStock(productos);
        renderProductos();
        renderCarrito();
        setupCartToggle();
    })
    .catch(err => console.error(err));


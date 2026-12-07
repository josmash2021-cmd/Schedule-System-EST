/* ============================================================
   ElectronicST — Carrito de compras (localStorage, sin backend)
   - Store: items {id, name, desc, price, img, qty}
   - Inyecta el enlace Carrito + contador en el nav (páginas con .nav-links)
   - Botón "Agregar al carrito" (#addToCart) en la página de producto
   - Render completo en cart.html (#cartItems / #cartEmpty / #cartContent)
   ============================================================ */
(function () {
    'use strict';

    var KEY = 'est_cart';
    var LANG = window.EST_LANG || 'es';
    function T(es, en) { return LANG === 'en' ? en : es; }
    var COND_EN = { 'bueno': 'Good', 'muybueno': 'Very good', 'excelente': 'Excellent', 'nuevo': 'Brand new' };
    function condLabel(cond) {
        if (LANG !== 'en') return cond;
        var key = String(cond || '').toLowerCase().replace(/\s+/g, '');
        return COND_EN[key] || cond;
    }

    /* ---------- Store ---------- */
    function getCart() {
        try {
            var data = JSON.parse(localStorage.getItem(KEY));
            return Array.isArray(data) ? data : [];
        } catch (e) { return []; }
    }
    function saveCart(items) {
        localStorage.setItem(KEY, JSON.stringify(items));
        updateBadge(true);
    }
    function cartCount() {
        return getCart().reduce(function (n, i) { return n + i.qty; }, 0);
    }
    function cartTotal() {
        return getCart().reduce(function (s, i) { return s + effectivePrice(i) * i.qty; }, 0);
    }
    function addItem(item) {
        var items = getCart();
        var found = null;
        items.forEach(function (i) { if (i.id === item.id) found = i; });
        if (found) found.qty = Math.min(found.qty + 1, MAX_QTY);
        else items.push({ id: item.id, name: item.name, desc: item.desc, cond: item.cond || '', price: item.price, img: item.img, qty: 1, freeShip: !!item.freeShip });
        saveCart(items);
        // Píxel de Meta (assets/pixel.js): alguien agregó un equipo.
        if (window.estPixel) window.estPixel('AddToCart', {
            content_ids: [item.id], content_name: item.name, content_type: 'product',
            value: Number(item.price) || 0, currency: 'USD'
        });
    }
    // Píxel de Meta: empezó a pagar (tarjeta o PayPal). Devuelve el id del
    // evento: el mismo va al servidor (campo `ini`), que también se lo avisa a
    // Meta por la API de conversiones; con el mismo id Meta no lo cuenta doble.
    // También avisa a la página "En vivo" del panel (assets/vivo.js).
    function pixelPagar(via) {
        if (window.estVivo) window.estVivo('pago');
        var id = 'ini-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
        if (!window.estPixel) return id;
        var items = getCart();
        window.estPixel('InitiateCheckout', {
            content_ids: items.map(function (i) { return i.id; }), content_type: 'product',
            num_items: cartCount(), value: Math.round(cartTotal() * 100) / 100, currency: 'USD',
            payment_method: via
        }, { eventID: id });
        return id;
    }
    function setQty(id, qty) {
        var items = [];
        getCart().forEach(function (i) {
            if (i.id === id) i.qty = qty;
            if (i.qty > 0) items.push(i);
        });
        saveCart(items);
    }
    function removeItem(id) {
        saveCart(getCart().filter(function (i) { return i.id !== id; }));
    }
    function money(n) {
        var r = Math.round(n * 100) / 100;
        return '$' + r.toLocaleString('en-US', {
            minimumFractionDigits: r % 1 ? 2 : 0,
            maximumFractionDigits: 2
        });
    }
    // Impuestos (server/lib/impuestos.js): se calculan AL PAGAR. Con PayPal,
    // con la dirección (Hoover 9.5%, resto de Alabama 4%, otros estados 0%);
    // con tarjeta, 4% fijo hasta que el dueño active Stripe Tax. El carrito
    // solo muestra "Al pagar" y el total antes de impuestos.
    var SHIPPING = 16; // envío flat; debe coincidir con SHIPPING_FLAT del backend (routes/checkout.js)
    var MAX_QTY = 10; // debe coincidir con MAX_QTY del backend (routes/checkout.js)
    /* Código de descuento welcome26: la Victus baja a $420 y el envío sale
       gratis. Debe coincidir con PROMO_* del backend (routes/checkout.js) —
       el precio real lo valida SIEMPRE el server al crear la sesión. */
    var PROMO_KEY = 'est_promo';
    var PROMO_CODE = 'welcome26';
    var PROMO_ITEM = 'victus-gaming-excelente';
    var PROMO_PRICE = 420;
    function getPromo() {
        try { return localStorage.getItem(PROMO_KEY) || ''; } catch (e) { return ''; }
    }
    function setPromo(code) {
        try {
            if (code) localStorage.setItem(PROMO_KEY, code); else localStorage.removeItem(PROMO_KEY);
        } catch (e) { /* sin storage */ }
    }
    // El código solo aplica si la Victus está en el carrito
    function promoValid() {
        if (getPromo().trim().toLowerCase() !== PROMO_CODE) return false;
        return getCart().some(function (i) { return i.id === PROMO_ITEM; });
    }
    function effectivePrice(item) {
        return (promoValid() && item.id === PROMO_ITEM) ? PROMO_PRICE : item.price;
    }
    /* Envío gratis por producto: los botones con data-ship="0" (p. ej. la
       Alienware) guardan freeShip en el item. El envío sale en $0 si TODOS
       los items lo tienen o si hay un código válido — igual que el backend. */
    function cartShipping() {
        var items = getCart();
        if (!items.length) return SHIPPING;
        if (promoValid()) return 0;
        return items.every(function (i) { return i.freeShip; }) ? 0 : SHIPPING;
    }
    /* Escapa texto antes de insertarlo con innerHTML: defensa en profundidad y,
       además, evita que caracteres como la comilla de 'MacBook Air 13"' rompan
       atributos (src/alt/data-id). */
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    /* ---------- Enlace Carrito + contador en el nav ---------- */
    var countEl = null;
    function updateBadge(bump) {
        if (!countEl) return;
        var n = cartCount();
        countEl.textContent = n;
        countEl.classList.toggle('hidden', n === 0);
        if (bump && n > 0) {
            countEl.classList.add('bump');
            setTimeout(function () { countEl.classList.remove('bump'); }, 280);
        }
    }
    function injectCartLink() {
        var links = document.querySelector('.nav-links');
        if (!links || links.querySelector('.nav-cart')) return;
        var a = document.createElement('a');
        a.href = '/cart';
        a.className = 'nav-cart';
        a.setAttribute('aria-label', T('Carrito', 'Cart'));
        a.innerHTML =
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>' +
            '<span class="nav-cart-label">' + T('Carrito', 'Cart') + '</span>' +
            '<span class="nav-cart-count hidden">0</span>';
        var cta = links.querySelector('.nav-cta');
        links.insertBefore(a, cta || null);
        countEl = a.querySelector('.nav-cart-count');
        updateBadge(false);
    }

    /* ---------- Botón "Agregar al carrito" (opción A del dueño, 2026-11-30) ----------
       El botón se pone dorado con "✓ Agregado", una fotito del equipo vuela en
       curva del botón al ícono del carrito (en el teléfono, al botón del menú:
       ahí el carrito vive dentro del menú cerrado), el ícono da un saltito y se
       abre el mini-carrito. ~0.7 s. Con prefers-reduced-motion solo cambia el
       botón y se abre el mini-carrito. */
    var SIN_MOVIMIENTO = window.matchMedia('(prefers-reduced-motion: reduce)');

    /* ---------- Cambios suaves (dueño, 2026-11-30: "lo que aparece con
       animación también se quita con animación; nada de golpe") ---------- */
    // Cambia un texto: el viejo sale hacia arriba y el nuevo entra desde abajo.
    var textoDirecto = false;
    function cambiarSuave(el, texto) {
        if (!el) return;
        var actual = el._meta != null ? el._meta : el.textContent;
        if (actual === texto) return;
        el._meta = texto;
        if (textoDirecto || SIN_MOVIMIENTO.matches || !el.animate || !el.textContent) {
            if (el._sale) { el._sale.cancel(); el._sale = null; }
            el.textContent = texto; el._meta = null; return;
        }
        if (el._sale) return; // ya va saliendo: al terminar pone el texto más nuevo
        el._sale = el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-5px)' }], { duration: 130, easing: 'ease-in', fill: 'forwards' });
        el._sale.onfinish = function () {
            var s = el._sale; el._sale = null;
            if (el._meta != null) el.textContent = el._meta;
            el._meta = null;
            s.cancel();
            el.animate([{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.22,1,.36,1)' });
        };
    }
    // Mensaje corto (código aplicado / inválido): entra y se va con fundido.
    function ponerMsg(el, texto, clase) {
        if (!el) return;
        if (el._fuera) { el._fuera.cancel(); el._fuera = null; }
        var antes = el.textContent;
        if (!texto) {
            if (!antes) { el.classList.remove('ok', 'bad'); el.classList.add('hidden'); return; }
            var limpiar = function () { el._fuera = null; el.textContent = ''; el.classList.remove('ok', 'bad'); el.classList.add('hidden'); };
            if (SIN_MOVIMIENTO.matches || !el.animate) return limpiar();
            el._fuera = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: 'ease-in', fill: 'forwards' });
            el._fuera.onfinish = function () { var f = el._fuera; limpiar(); if (f) f.cancel(); };
            return;
        }
        el.classList.remove('hidden', 'ok', 'bad');
        el.textContent = texto;
        if (clase) el.classList.add(clase);
        if (texto !== antes && !SIN_MOVIMIENTO.matches && el.animate) {
            el.animate([{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.22,1,.36,1)' });
        }
    }
    // Movimiento FLIP: lo que se queda se desliza a su lugar nuevo en vez de saltar.
    function moverSuave(cont, cambiar) {
        if (SIN_MOVIMIENTO.matches || !cont || !cont.animate) return cambiar();
        var antes = new Map();
        Array.prototype.forEach.call(cont.children, function (n) { antes.set(n, n.getBoundingClientRect()); });
        var r = cambiar();
        Array.prototype.forEach.call(cont.children, function (n) {
            var a = antes.get(n);
            if (!a) return;
            var b = n.getBoundingClientRect();
            if (!a.width && !a.height) {   // estaba escondida (p. ej. 3a tarjeta en el teléfono): solo aparece
                if (b.width) n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' });
                return;
            }
            var dx = a.left - b.left, dy = a.top - b.top;
            if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
            n.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' });
        });
        return r;
    }
    // Rect del elemento solo si de verdad se ve (el menú cerrado del teléfono
    // tiene tamaño pero opacidad 0).
    function rectVisible(el) {
        if (!el) return null;
        var r = el.getBoundingClientRect();
        if (!(r.width > 0 && r.height > 0)) return null;
        for (var e = el; e && e !== document.body; e = e.parentElement) {
            var cs = getComputedStyle(e);
            if (cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return null;
        }
        return r;
    }
    function destinoCarrito() {
        var icono = document.querySelector('.nav-cart');
        var r = rectVisible(icono);
        if (r) return { el: icono, r: r };
        var burger = document.querySelector('.burger');
        var rb = rectVisible(burger);
        if (rb) return { el: burger, r: rb };
        return null;
    }
    function marcarAgregado(btn) {
        if (!btn || btn.classList.contains('atc-ok')) return;
        var antes = btn.innerHTML;
        btn.classList.add('atc-ok');
        btn.innerHTML = '<svg class="atc-ok-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg><span>' + T('Agregado', 'Added') + '</span>';
        if (!SIN_MOVIMIENTO.matches) btn.animate([{ transform: 'scale(1)' }, { transform: 'scale(.95)' }, { transform: 'scale(1)' }], { duration: 280, easing: 'ease-out' });
        // De regreso a "Agregar al carrito" con fundido: el texto se desvanece,
        // el dorado pasa a blanco y el texto vuelve a aparecer (nada de golpe).
        setTimeout(function () {
            if (!btn.classList.contains('atc-ok')) return;
            var volver = function () { btn.classList.remove('atc-ok', 'atc-fundido'); btn.innerHTML = antes; };
            if (SIN_MOVIMIENTO.matches) return volver();
            btn.classList.add('atc-fundido');
            setTimeout(volver, 200);
        }, 1900);
    }
    function volarFoto(src, desde, dest, listo) {
        var img = document.createElement('img');
        img.src = src;
        img.alt = '';
        img.setAttribute('aria-hidden', 'true');
        img.style.cssText = 'position:fixed;left:' + desde.left + 'px;top:' + desde.top + 'px;width:' + desde.width + 'px;height:' + desde.height + 'px;object-fit:cover;border-radius:16px;z-index:95;pointer-events:none;box-shadow:0 18px 40px rgba(0,0,0,.5);will-change:transform;';
        document.body.appendChild(img);
        var dx = dest.r.left + dest.r.width / 2 - (desde.left + desde.width / 2);
        var dy = dest.r.top + dest.r.height / 2 - (desde.top + desde.height / 2);
        var s = 22 / Math.max(desde.width, desde.height);
        img.animate([
            { transform: 'translate(0,0) scale(1)', opacity: 1 },
            { transform: 'translate(' + (dx * .42) + 'px,' + (dy * .42 - 80) + 'px) scale(' + (s + (1 - s) * .4) + ')', opacity: 1, offset: .5 },
            { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + s + ')', opacity: .5 }
        ], { duration: 720, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards' }).onfinish = function () {
            img.remove();
            dest.el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'cubic-bezier(.34,1.56,.64,1)' });
            listo();
        };
    }
    function animarAgregar(btn, item, listo) {
        if (btn._atcVolando) return;            // dos toques seguidos = una sola vez
        btn._atcVolando = true;
        var fin = function () { btn._atcVolando = false; listo(); };
        marcarAgregado(btn);
        var barra = document.getElementById('ppBarraBtn');
        if (barra && barra !== btn) marcarAgregado(barra);
        var dest = SIN_MOVIMIENTO.matches ? null : destinoCarrito();
        if (!dest || !item.img) { setTimeout(fin, 200); return; }
        // Si el botón principal quedó fuera de la pantalla (se tocó la barra
        // del teléfono), la foto sale de la barra.
        var r = btn.getBoundingClientRect();
        if ((r.bottom < 0 || r.top > window.innerHeight) && barra) r = barra.getBoundingClientRect();
        var t = 64;
        volarFoto(item.img, { left: r.left + r.width / 2 - t / 2, top: r.top + r.height / 2 - t / 2, width: t, height: t }, dest, fin);
    }

    /* ---------- Selector de condición (página de producto) ---------- */
    function wireConditionPicker() {
        var picker = document.querySelector('.condition-options');
        if (!picker) return;
        var btn = document.getElementById('addToCart');
        var amount = document.getElementById('priceAmount');
        var note = document.getElementById('priceNote');
        picker.addEventListener('click', function (e) {
            var opt = e.target.closest('.condition-option');
            if (!opt) return;
            picker.querySelectorAll('.condition-option').forEach(function (o) {
                o.classList.toggle('active', o === opt);
                o.setAttribute('aria-checked', o === opt ? 'true' : 'false');
            });
            if (amount) amount.textContent = money(Number(opt.dataset.price));
            if (note) note.textContent = T('en condición: ', 'in condition: ') + condLabel(opt.dataset.cond);
            if (btn) {
                btn.dataset.price = opt.dataset.price;
                btn.dataset.cond = opt.dataset.cond;
            }
        });
    }

    /* Animación corta y contenida dentro del botón (tarjetas del catálogo):
       spinner → check dorado, y el mini-carrito abre fluido al confirmar. */
    function quickAddCard(btn, item) {
        if (btn.disabled) return;
        var label = btn.querySelector('span');
        btn.disabled = true;
        if (label) { label.style.transition = 'opacity .15s'; label.style.opacity = '0'; }
        btn.insertAdjacentHTML('beforeend', '<span class="atc-spin" aria-hidden="true"></span>');
        setTimeout(function () {
            var spin = btn.querySelector('.atc-spin');
            if (spin) spin.remove();
            btn.insertAdjacentHTML('beforeend', '<svg class="atc-done" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>');
            addItem(item);
            openCartDrawer(item);
        }, 550);
        setTimeout(function () {
            var done = btn.querySelector('.atc-done');
            if (done) done.remove();
            if (label) label.style.opacity = '1';
            btn.disabled = false;
        }, 1200);
    }

    function wireAddButton() {
        document.querySelectorAll('#addToCart, .add-cart-card').forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                var slug = (btn.dataset.cond || '').toLowerCase().replace(/\s+/g, '');
                var item = {
                    id: btn.dataset.id + (slug ? '-' + slug : ''),
                    name: btn.dataset.name,
                    desc: (LANG === 'en' && btn.dataset.descEn) ? btn.dataset.descEn : btn.dataset.desc,
                    cond: btn.dataset.cond || '',
                    price: Number(btn.dataset.price),
                    img: btn.dataset.img,
                    freeShip: btn.dataset.ship === '0'
                };
                if (btn.classList.contains('add-cart-card')) quickAddCard(btn, item);
                else animarAgregar(btn, item, function () { addItem(item); openCartDrawer(item); });
            });
        });
    }

    /* ---------- Mini-carrito al agregar (lateral en PC, hoja inferior en móvil) ---------- */
    var drawer = null, drawerOverlay = null;

    function buildDrawer() {
        drawerOverlay = document.createElement('div');
        drawerOverlay.className = 'cart-drawer-overlay';
        drawer = document.createElement('aside');
        drawer.className = 'cart-drawer';
        drawer.setAttribute('aria-label', T('Producto agregado al carrito', 'Product added to cart'));
        document.body.appendChild(drawerOverlay);
        document.body.appendChild(drawer);
        drawerOverlay.addEventListener('click', closeDrawer);
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });
    }

    // Bloquea el scroll de la página mientras el mini-carrito está abierto SIN
    // que la página brinque: en Windows la barra de scroll desaparecía y todo
    // se corría ~15 px al abrir y al cerrar. scrollbar-gutter guarda su lugar.
    function bloquearScroll(si) {
        var html = document.documentElement;
        if (si) {
            if (window.innerWidth - html.clientWidth > 0) html.style.scrollbarGutter = 'stable';
            document.body.classList.add('cart-drawer-lock');
        } else {
            document.body.classList.remove('cart-drawer-lock');
            html.style.scrollbarGutter = '';
        }
    }

    // Se cierra igual de suave que como abre: el contenido se desvanece, el
    // fondo se aclara y se desenfoca poco a poco y el panel sale deslizándose.
    function closeDrawer() {
        if (!drawer || !drawer.classList.contains('open')) return;
        drawer.classList.add('closing');
        drawerOverlay.classList.add('closing');
        drawer.classList.remove('open');
        drawerOverlay.classList.remove('open');
        bloquearScroll(false);
    }
    function pintarMsgCajon(m) {
        if (!getPromo()) return ponerMsg(m, '');
        if (promoValid()) ponerMsg(m, promoOkText(), 'ok');
        else ponerMsg(m, promoNaText(), 'bad');
    }
    // Al aplicar un código con el mini-carrito abierto: solo cambian el precio,
    // el subtotal y el mensaje (sin redibujar todo ni recargar PayPal).
    function refrescarCajon(item) {
        if (!drawer) return;
        cambiarSuave(drawer.querySelector('.cd-price'), money(effectivePrice(item)));
        cambiarSuave(drawer.querySelector('.cd-subtotal strong'), money(cartTotal()));
        pintarMsgCajon(drawer.querySelector('.cd-promo-msg'));
    }

    function openCartDrawer(item) {
        if (!drawer) buildDrawer();
        drawer.innerHTML =
            '<div class="cd-head">' +
                '<div class="cd-title">' +
                    '<span class="cd-check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span>' +
                    '<div class="cd-title-text">' +
                        '<strong>' + T('Agregado al carrito', 'Added to cart') + '</strong>' +
                        '<span>' + cartCount() + ' ' + T('artículo(s) en tu carrito', 'item(s) in your cart') + '</span>' +
                    '</div>' +
                '</div>' +
                '<button type="button" class="cd-close" aria-label="' + T('Cerrar', 'Close') + '">&times;</button>' +
            '</div>' +
            '<div class="cd-item">' +
                '<img src="' + esc(item.img) + '" alt="">' +
                '<div class="cd-item-info">' +
                    '<strong>' + esc(item.name) + '</strong>' +
                    '<span>' + esc(item.desc) + '</span>' +
                    (item.cond ? '<span class="cd-cond">' + T('Condición: ', 'Condition: ') + esc(condLabel(item.cond)) + '</span>' : '') +
                '</div>' +
                '<strong class="cd-price">' + money(effectivePrice(item)) + '</strong>' +
            '</div>' +
            '<div class="cd-subtotal"><span>' + T('Subtotal', 'Subtotal') + '</span><strong>' + money(cartTotal()) + '</strong></div>' +
            '<div class="cd-promo">' +
                '<input type="text" class="cd-promo-input" placeholder="' + T('Código de descuento', 'Discount code') + '" autocomplete="off" spellcheck="false" value="' + esc(getPromo()) + '">' +
                '<button type="button" class="btn btn-ghost btn-sm cd-promo-apply">' + T('Aplicar', 'Apply') + '</button>' +
            '</div>' +
            '<p class="cd-promo-msg hidden"></p>' +
            '<div class="cd-actions">' +
                '<button type="button" class="btn btn-blue cd-pay"><svg class="btn-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg><span>' + T('Finalizar compra', 'Checkout') + '</span></button>' +
                '<a href="/cart" class="btn btn-ghost"><svg class="btn-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>' + T('Ir al carrito', 'Go to cart') + '</a>' +
            '</div>' +
            '<div class="cd-paypal paypal-buttons hidden"></div>' +
            '<p class="cd-error hidden" role="alert"></p>' +
            '<button type="button" class="cd-continue">' + T('Seguir comprando', 'Continue shopping') + '</button>';
        drawer.querySelector('.cd-close').addEventListener('click', closeDrawer);
        drawer.querySelector('.cd-continue').addEventListener('click', closeDrawer);
        var payBtn = drawer.querySelector('.cd-pay');
        if (payBtn) payBtn.addEventListener('click', function () {
            startCheckout(payBtn, drawer.querySelector('.cd-error'));
        });
        renderPayPalButtons(drawer.querySelector('.cd-paypal'), drawer.querySelector('.cd-error'));
        var pMsg = drawer.querySelector('.cd-promo-msg');
        if (getPromo() && pMsg) {
            pMsg.classList.remove('hidden', 'ok', 'bad');
            if (promoValid()) { pMsg.textContent = promoOkText(); pMsg.classList.add('ok'); }
            else { pMsg.textContent = promoNaText(); pMsg.classList.add('bad'); }
        }
        wirePromo(drawer.querySelector('.cd-promo-input'), drawer.querySelector('.cd-promo-apply'), pMsg, function () {
            refrescarCajon(item);
        });
        drawer.classList.remove('closing');
        drawerOverlay.classList.remove('closing');
        void drawer.offsetWidth; // reflow para animar la entrada
        drawer.classList.add('open');
        drawerOverlay.classList.add('open');
        bloquearScroll(true);
    }

    /* ---------- Checkout con Stripe ---------- */
    var checkingOut = false;
    function setBtnLoading(btn, loading, loadingText) {
        if (!btn) return;
        var label = btn.querySelector('span');
        if (loading) {
            btn._prevLabel = label ? label.textContent : '';
            btn.disabled = true;
            if (label) label.textContent = loadingText;
            if (!btn.querySelector('.btn-spin')) {
                btn.insertAdjacentHTML('afterbegin', '<span class="btn-spin" aria-hidden="true"></span>');
            }
        } else {
            btn.disabled = false;
            var spin = btn.querySelector('.btn-spin');
            if (spin) spin.remove();
            if (label && btn._prevLabel != null) label.textContent = btn._prevLabel;
        }
    }

    function startCheckout(btn, errEl) {
        if (checkingOut) return;
        var items = getCart().map(function (i) { return { id: i.id, qty: i.qty }; });
        if (!items.length) return;
        checkingOut = true;
        if (errEl) { errEl.textContent = ''; errEl.classList.add('hidden'); }
        setBtnLoading(btn, true, T('Redirigiendo…', 'Redirecting…'));
        var ini = pixelPagar('card');

        fetch('/api/checkout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            // nopx: el cliente apagó el píxel de Meta (o su navegador pide no
            // compartir): el servidor tampoco avisa la compra a Meta.
            body: JSON.stringify({ items: items, lang: LANG, promo: promoValid() ? getPromo().trim() : '', nopx: !window.fbq, ini: ini })
        }).then(function (r) {
            return r.json().catch(function () { return {}; }).then(function (data) {
                return { ok: r.ok, data: data };
            });
        }).then(function (res) {
            if (res.ok && res.data && res.data.url) {
                window.location.href = res.data.url; // a Stripe Checkout
                return;
            }
            throw new Error((res.data && res.data.error) ||
                T('No se pudo iniciar el pago. Intenta de nuevo.', 'Could not start payment. Please try again.'));
        }).catch(function (err) {
            checkingOut = false;
            setBtnLoading(btn, false);
            if (errEl) { errEl.textContent = err.message; errEl.classList.remove('hidden'); }
            else alert(err.message);
        });
    }

    function wireCheckout() {
        var btn = document.getElementById('checkoutBtn');
        if (!btn) return;
        btn.addEventListener('click', function () {
            startCheckout(btn, document.getElementById('checkoutError'));
        });
        renderPayPalButtons(document.getElementById('paypalButtons'), document.getElementById('checkoutError'));
    }

    /* ---------- Checkout con PayPal / PayPal Credit ----------
       El client-id es público (lo pide el SDK); los totales se calculan
       server-side en /api/paypal/create-order, igual que con Stripe.
       Sin credenciales configuradas el contenedor queda oculto. */
    var paypalSdkPromise = null;
    function loadPayPalSdk(cfg) {
        if (paypalSdkPromise) return paypalSdkPromise;
        paypalSdkPromise = new Promise(function (resolve, reject) {
            var s = document.createElement('script');
            s.src = 'https://www.paypal.com/sdk/js?client-id=' + encodeURIComponent(cfg.clientId) +
                '&currency=' + encodeURIComponent(cfg.currency || 'USD') +
                '&components=buttons&enable-funding=credit&disable-funding=card&locale=' + (LANG === 'en' ? 'en_US' : 'es_US');
            s.onload = function () { window.paypal ? resolve(window.paypal) : reject(new Error('sdk')); };
            s.onerror = function () { paypalSdkPromise = null; reject(new Error('sdk')); };
            document.head.appendChild(s);
        });
        return paypalSdkPromise;
    }

    function paypalError(errEl, msg) {
        if (errEl) { errEl.textContent = msg; errEl.classList.remove('hidden'); }
    }

    function renderPayPalButtons(container, errEl) {
        if (!container) return;
        fetch('/api/paypal/config')
            .then(function (r) { return r.json().catch(function () { return {}; }); })
            .then(function (cfg) {
                if (!cfg || !cfg.clientId) { container.classList.add('pp-no'); return; } // sin PayPal configurado: oculto
                return loadPayPalSdk(cfg).then(function (pp) {
                    container.innerHTML = '';
                    container.classList.remove('hidden');
                    pp.Buttons({
                        style: { layout: 'vertical', color: 'gold', shape: 'pill', label: 'paypal', height: 44 },
                        createOrder: function () {
                            var ini = pixelPagar('paypal');
                            var items = getCart().map(function (i) { return { id: i.id, qty: i.qty }; });
                            return fetch('/api/paypal/create-order', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ items: items, lang: LANG, promo: promoValid() ? getPromo().trim() : '', nopx: !window.fbq, ini: ini })
                            }).then(function (r) {
                                return r.json().catch(function () { return {}; }).then(function (d) {
                                    if (r.ok && d.id) return d.id;
                                    throw new Error(d.error || T('No se pudo iniciar el pago.', 'Could not start payment.'));
                                });
                            }).catch(function (err) {
                                paypalError(errEl, err.message);
                                throw err;
                            });
                        },
                        // El impuesto depende del estado de envío: al elegir o
                        // cambiar la dirección en el popup se recalcula en el server.
                        onShippingAddressChange: function (data, actions) {
                            var a = data.shippingAddress || {};
                            if (a.countryCode && a.countryCode !== 'US') {
                                return actions.reject(data.errors && data.errors.COUNTRY_ERROR);
                            }
                            return fetch('/api/paypal/shipping-change', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ orderId: data.orderID, country: a.countryCode || 'US', state: a.state || '', city: a.city || '' })
                            }).then(function (r) {
                                if (r.status === 422) return actions.reject(data.errors && data.errors.COUNTRY_ERROR);
                            }).catch(function () { /* se queda el monto anterior */ });
                        },
                        onApprove: function (data) {
                            return fetch('/api/paypal/capture-order', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ orderId: data.orderID, nopx: !window.fbq })
                            }).then(function (r) {
                                return r.json().catch(function () { return {}; }).then(function (d) {
                                    if (r.ok && d.ok) {
                                        window.location.href = '/success?pp=' + encodeURIComponent(data.orderID);
                                        return;
                                    }
                                    throw new Error(d.error || T('No se pudo confirmar el pago.', 'Could not confirm payment.'));
                                });
                            }).catch(function (err) {
                                paypalError(errEl, err.message);
                            });
                        },
                        onError: function () {
                            paypalError(errEl, T('PayPal no está disponible ahora. Intenta con tarjeta.', 'PayPal is unavailable right now. Try card checkout.'));
                        }
                    }).render(container);
                });
            })
            .catch(function () { container.classList.add('pp-no'); /* PayPal oculto si falla la config/SDK */ });
    }

    /* ---------- Página del carrito ---------- */
    // Texto, precio y botones de un equipo (sin la foto: así se puede
    // actualizar sin volver a crear la imagen).
    function infoHTML(item) {
        var unit = effectivePrice(item);
        var envio = item.freeShip ? T('Envío gratis', 'Free shipping') : T('Envío con rastreo', 'Tracked shipping');
        return '<div class="ca-it-info">' +
            '<div class="ca-it-top"><h3>' + esc(item.name) + '</h3>' +
            '<b class="ca-it-precio">' + money(unit * item.qty) + (item.qty > 1 ? '<small>' + money(unit) + T(' c/u', ' each') + '</small>' : '') + '</b></div>' +
            (item.desc ? '<p class="ca-it-desc">' + esc(item.desc) + '</p>' : '') +
            '<p class="ca-it-meta">' + (item.cond ? '<span class="oro">' + esc(condLabel(item.cond)) + '</span> · ' : '') +
            T('Garantía de 30 días', '30-day warranty') + ' · ' + envio + '</p>' +
            '<div class="ca-it-acc">' +
            '<div class="ca-qty">' +
            '<button type="button" data-act="dec" aria-label="' + T('Quitar uno', 'Remove one') + '">−</button>' +
            '<span>' + item.qty + '</span>' +
            '<button type="button" data-act="inc" aria-label="' + T('Agregar uno', 'Add one') + '">+</button>' +
            '</div>' +
            '<button type="button" class="ca-quitar" data-act="del">' + T('Quitar', 'Remove') + '</button>' +
            '</div>' +
            '</div>';
    }
    function itemHTML(item) {
        // Carrito nuevo (opción C): sin caja, un solo precio, condición en dorado.
        return '<article class="cart-item" data-id="' + esc(item.id) + '">' +
            '<div class="ca-it-img"><img draggable="false" src="' + esc(item.img) + '" alt="' + esc(item.name) + '"' + claseFoto(esc(item.img)) + '></div>' +
            infoHTML(item) +
            '</article>';
    }
    function nodoDe(html) {
        var t = document.createElement('template');
        t.innerHTML = html.trim();
        return t.content.firstElementChild;
    }
    // Deja en `cont` un nodo por clave, EN ORDEN, reusando los que ya están
    // (las fotos que no cambian no se vuelven a crear: nada parpadea).
    // Devuelve los nodos nuevos.
    function reconciliar(cont, claves, crear, actualizar) {
        var viejos = {};
        Array.prototype.forEach.call(cont.children, function (n) { viejos[n.getAttribute('data-k')] = n; });
        var nuevos = [];
        claves.forEach(function (k, i) {
            var n = viejos[k];
            if (n) { delete viejos[k]; if (actualizar) actualizar(n, i); }
            else { n = crear(i); n.setAttribute('data-k', k); nuevos.push(n); }
            if (cont.children[i] !== n) cont.insertBefore(n, cont.children[i] || null);
        });
        Object.keys(viejos).forEach(function (k) { viejos[k].remove(); });
        return nuevos;
    }

    /* ---------- Sugerencias: "También te puede interesar" ----------
       Salen de la página de Productos (/products): las mismas tarjetas, fotos,
       precios y botones de carrito. Se quitan las vendidas (data-vendido o
       stock 0 en /api/stock, mismo cruce que productos.js) y las que ya están
       en el carrito. Hasta 3, en el orden recomendado (data-orden). */
    var sugCatalogo = null, sugPidiendo = false;
    function cargarSugerencias() {
        if (sugCatalogo || sugPidiendo || !document.getElementById('caSug')) return;
        sugPidiendo = true;
        Promise.all([
            fetch('/products').then(function (r) { return r.ok ? r.text() : ''; }),
            fetch('/api/stock').then(function (r) { return r.json(); }).catch(function () { return {}; })
        ]).then(function (res) {
            var doc = new DOMParser().parseFromString(res[0] || '', 'text/html');
            var mapa = {};
            ((res[1] && res[1].items) || []).forEach(function (it) {
                if (it.sku) mapa[String(it.sku).trim().toLowerCase()] = it;
                if (it.name) mapa[String(it.name).trim().toLowerCase()] = it;
            });
            sugCatalogo = Array.prototype.slice.call(doc.querySelectorAll('.pr-card')).map(function (c) {
                var btn = c.querySelector('.add-cart-card');
                var st = mapa[String(c.getAttribute('data-inv') || '').trim().toLowerCase()];
                if (!btn || c.getAttribute('data-vendido') === '1' || (st && Number(st.stock) <= 0)) return null;
                var specs = c.querySelector('.pr-specs');
                var slug = (btn.dataset.cond || '').toLowerCase().replace(/\s+/g, '');
                return {
                    orden: Number(c.getAttribute('data-orden')) || 0,
                    base: btn.dataset.id,
                    href: c.getAttribute('data-href') || '/products',
                    nombre: LANG === 'en' ? (c.getAttribute('data-nombre-en') || c.getAttribute('data-nombre')) : c.getAttribute('data-nombre'),
                    linea: specs ? (LANG === 'en' ? (specs.getAttribute('data-en') || specs.textContent) : specs.textContent) : '',
                    item: {
                        id: btn.dataset.id + (slug ? '-' + slug : ''),
                        name: btn.dataset.name,
                        desc: (LANG === 'en' && btn.dataset.descEn) ? btn.dataset.descEn : btn.dataset.desc,
                        cond: btn.dataset.cond || '',
                        price: Number(btn.dataset.price),
                        img: btn.dataset.img,
                        freeShip: btn.dataset.ship === '0'
                    }
                };
            }).filter(Boolean).sort(function (a, b) { return a.orden - b.orden; });
            pintarSugerencias();
        }).catch(function () { /* sin sugerencias */ });
    }
    // Fotos con fundido al cargar. Las que ya se vieron en esta visita salen
    // fijas desde el principio (si no, al volver a pintar el carrito se
    // apagaban y prendían: parpadeo).
    var fotosVistas = {};
    function claseFoto(src) { return fotosVistas[src] ? ' class="ok"' : ''; }
    function fundirFotos(raiz) {
        Array.prototype.forEach.call(raiz.querySelectorAll('img'), function (img) {
            var ok = function () { img.classList.add('ok'); fotosVistas[img.getAttribute('src')] = true; };
            if (img.complete) ok();
            else { img.addEventListener('load', ok); img.addEventListener('error', ok); }
        });
    }
    var sugAnteriores = null;
    function pintarSugerencias() {
        var caja = document.getElementById('caSug'), fila = document.getElementById('caSugFila');
        if (!caja || !fila || !sugCatalogo) return;
        var enCarrito = getCart().map(function (i) { return i.id; });
        var lista = sugCatalogo.filter(function (p) {
            return !enCarrito.some(function (id) { return id === p.item.id || id.indexOf(p.base + '-') === 0; });
        }).slice(0, 3);
        var primera = caja.hidden && lista.length > 0 && sugAnteriores === null;
        if (!lista.length && !caja.hidden && sugAnteriores !== null && !SIN_MOVIMIENTO.matches && caja.animate) {
            // Ya no queda nada que sugerir: la sección se desvanece, no desaparece de golpe.
            if (caja._sale) return;
            caja._sale = caja.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(8px)' }], { duration: 280, easing: 'ease-in', fill: 'forwards' });
            caja._sale.onfinish = function () { var s = caja._sale; caja._sale = null; caja.hidden = true; s.cancel(); fila.innerHTML = ''; sugAnteriores = []; };
            return;
        }
        if (caja._sale) { caja._sale.cancel(); caja._sale = null; }
        caja.hidden = !lista.length;
        sugAnteriores = lista.map(function (p) { return p.item.id; });
        var html = function (p, n) {
            return '<div class="ca-sg">' +
                '<a class="ca-sg-link" href="' + esc(p.href) + '" aria-label="' + esc(p.nombre) + '"></a>' +
                '<img src="' + esc(p.item.img) + '" alt="" loading="lazy" decoding="async"' + claseFoto(esc(p.item.img)) + '>' +
                '<div><b>' + esc(p.nombre) + '</b><span>' + esc(p.linea) + '</span><em>' + money(p.item.price) + '</em></div>' +
                '<button type="button" class="ca-sg-mas" data-sug="' + n + '" aria-label="' + T('Agregar al carrito: ', 'Add to cart: ') + esc(p.nombre) + '">' +
                '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>' +
                '</div>';
        };
        var nuevos = moverSuave(fila, function () {
            return reconciliar(fila, sugAnteriores, function (n) { return nodoDe(html(lista[n], n)); }, function (nodo, n) {
                var b = nodo.querySelector('[data-sug]');
                if (b) b.setAttribute('data-sug', n);
            });
        });
        if (!primera) nuevos.forEach(function (n) { n.classList.add('ca-nuevo'); });
        fila._lista = lista;
        fundirFotos(fila);
        if (primera) {
            caja.classList.add('ca-sug-entra');
            setTimeout(function () { caja.classList.remove('ca-sug-entra'); }, 900);
        }
    }
    function wireSugerencias() {
        var fila = document.getElementById('caSugFila');
        if (!fila) return;
        fila.addEventListener('click', function (e) {
            var b = e.target.closest('[data-sug]');
            if (!b || !fila._lista) return;
            var p = fila._lista[Number(b.getAttribute('data-sug'))];
            if (!p) return;
            if (b.classList.contains('listo')) return;
            b.classList.add('listo');
            b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
            // La tarjeta se va con fundido (después de ver la palomita) y las
            // demás se deslizan a su lugar (moverSuave en pintarSugerencias).
            var tarjeta = b.closest('.ca-sg');
            if (tarjeta && tarjeta.animate && !SIN_MOVIMIENTO.matches) {
                tarjeta.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.94)' }], { duration: 260, delay: 180, easing: 'ease-in', fill: 'forwards' });
            }
            setTimeout(function () { addItem(p.item); renderCartPage(); }, 460);
        });
    }

    /* ---------- Código de descuento plegado ---------- */
    function wirePromoToggle() {
        var abrir = document.getElementById('caPromoAbrir'), caja = document.getElementById('caPromo');
        if (!abrir || !caja) return;
        var poner = function (abierto) {
            caja.hidden = !abierto;
            abrir.setAttribute('aria-expanded', abierto ? 'true' : 'false');
        };
        poner(Boolean(getPromo()));
        // Se despliega y se pliega con altura + fundido (antes aparecía y
        // desaparecía de golpe).
        var anim = null;
        abrir.addEventListener('click', function () {
            var abriendo = caja.hidden || caja._cerrando;
            if (anim) { anim.cancel(); anim = null; }
            caja._cerrando = false;
            if (SIN_MOVIMIENTO.matches || !caja.animate) {
                poner(abriendo);
            } else if (abriendo) {
                poner(true);
                var mt = getComputedStyle(caja).marginTop;
                caja.style.overflow = 'hidden';
                anim = caja.animate([
                    { height: '0px', marginTop: '0px', opacity: 0 },
                    { height: caja.scrollHeight + 'px', marginTop: mt, opacity: 1 }
                ], { duration: 340, easing: 'cubic-bezier(.22,1,.36,1)' });
                anim.onfinish = function () { anim = null; caja.style.overflow = ''; };
            } else {
                caja._cerrando = true;
                abrir.setAttribute('aria-expanded', 'false');
                caja.style.overflow = 'hidden';
                anim = caja.animate([
                    { height: caja.offsetHeight + 'px', marginTop: getComputedStyle(caja).marginTop, opacity: 1 },
                    { height: '0px', marginTop: '0px', opacity: 0 }
                ], { duration: 280, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
                anim.onfinish = function () { var a = anim; anim = null; caja._cerrando = false; caja.style.overflow = ''; poner(false); if (a) a.cancel(); };
            }
            if (abriendo) { var inp = document.getElementById('promoInput'); if (inp) inp.focus({ preventScroll: true }); }
        });
    }

    /* ---------- Teléfono: barra fija con el total y "Pagar" ----------
       Se ve mientras el botón "Pagar con tarjeta" del resumen NO está en pantalla. */
    function wireBarra() {
        var barra = document.getElementById('caBarra'), btn = document.getElementById('caBarraPagar');
        var principal = document.getElementById('checkoutBtn');
        if (!barra || !btn || !principal) return;
        btn.addEventListener('click', function () { startCheckout(btn, document.getElementById('checkoutError')); });
        if ('IntersectionObserver' in window) {
            new IntersectionObserver(function (es) {
                es.forEach(function (en) { barra.classList.toggle('fuera', en.isIntersecting); });
            }, { threshold: 0.2 }).observe(principal);
        }
    }
    function pintarBarra(total, hay) {
        var barra = document.getElementById('caBarra');
        if (!barra) return;
        clearTimeout(barra._t);
        if (!hay && !barra.hidden && !SIN_MOVIMIENTO.matches) {
            // Carrito vacío: la barra baja deslizándose antes de esconderse.
            barra.classList.add('sale');
            document.body.classList.remove('ca-con-barra');
            barra._t = setTimeout(function () { barra.hidden = true; barra.classList.remove('sale'); }, 380);
            return;
        }
        barra.classList.remove('sale');
        barra.hidden = !hay;
        document.body.classList.toggle('ca-con-barra', hay);
        var t = document.getElementById('caBarraTotal');
        if (t) cambiarSuave(t, money(total));
    }

    var firstRender = true;
    // En la primera pintada los números se ponen directo (ya entran con la
    // animación de la página); después, cada cambio va con cambiarSuave.
    function renderCartPage() {
        textoDirecto = firstRender;
        try { pintarCarrito(); } finally { textoDirecto = false; }
    }
    function pintarCarrito() {
        var itemsEl = document.getElementById('cartItems');
        if (!itemsEl) return;
        var emptyEl = document.getElementById('cartEmpty');
        var contentEl = document.getElementById('cartContent');
        var items = getCart();
        var hasItems = items.length > 0;
        // Se quitó el último equipo: todo el carrito (resumen, sugerencias…) se
        // desvanece primero y luego entra el "carrito vacío" — nada de golpe.
        if (!hasItems && !firstRender && !contentEl.classList.contains('hidden') && !SIN_MOVIMIENTO.matches && contentEl.animate) {
            if (contentEl._vaciando) return;
            pintarBarra(0, false);
            contentEl._vaciando = contentEl.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(10px)' }], { duration: 300, easing: 'ease-in', fill: 'forwards' });
            contentEl._vaciando.onfinish = function () {
                var a = contentEl._vaciando; contentEl._vaciando = null;
                contentEl.classList.add('hidden');
                if (a) a.cancel();
                renderCartPage();
            };
            return;
        }
        if (contentEl._vaciando) { contentEl._vaciando.cancel(); contentEl._vaciando = null; }
        emptyEl.classList.toggle('hidden', hasItems);
        contentEl.classList.toggle('hidden', !hasItems);
        // Entrada animada solo en la PRIMERA carga de la página (después, al
        // agregar o quitar, solo se mueve ese equipo: nada parpadea).
        var primeraVez = firstRender;
        if (firstRender) {
            firstRender = false;
            if (hasItems) {
                contentEl.classList.add('ca-entra');
                setTimeout(function () { contentEl.classList.remove('ca-entra'); }, 1300);
            } else {
                emptyEl.classList.add('cart-enter');
            }
        } else if (!hasItems) {
            emptyEl.classList.add('cart-enter');
        }
        var cuenta = document.getElementById('caCuenta');
        if (cuenta) {
            var n = cartCount();
            cambiarSuave(cuenta, n ? (n === 1 ? T('1 equipo', '1 item') : n + T(' equipos', ' items')) : '');
        }
        pintarBarra(cartTotal() + cartShipping(), hasItems);
        if (!hasItems) return;
        var nuevosItems = reconciliar(itemsEl, items.map(function (i) { return i.id; }), function (n) {
            return nodoDe(itemHTML(items[n]));
        }, function (nodo, n) {
            var info = nodo.querySelector('.ca-it-info');
            if (!info) return;
            var nuevo = nodoDe(infoHTML(items[n]));
            if (info.outerHTML === nuevo.outerHTML) return; // nada cambió: no se toca
            info.replaceWith(nuevo);
            // Cambió (cantidad o precio con código): el texto nuevo entra con fundido.
            if (!textoDirecto && !SIN_MOVIMIENTO.matches && nuevo.animate) {
                nuevo.animate([{ opacity: .25 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' });
            }
        });
        if (!primeraVez) nuevosItems.forEach(function (n) { n.classList.add('ca-nuevo'); });
        fundirFotos(itemsEl);
        pintarSugerencias();
        cargarSugerencias();
        var subtotal = cartTotal();
        var ship = cartShipping();
        cambiarSuave(document.getElementById('cartSubtotal'), money(subtotal));
        document.getElementById('cartTax').textContent = T('Se calculan al pagar', 'Calculated at checkout');
        cambiarSuave(document.getElementById('cartShipping'), ship === 0 ? T('Gratis', 'Free') : money(ship));
        cambiarSuave(document.getElementById('cartTotal'), money(subtotal + ship));
        refreshPromoMsg();
    }

    function wireCartPage() {
        var itemsEl = document.getElementById('cartItems');
        if (!itemsEl) return;
        itemsEl.addEventListener('click', function (e) {
            var btn = e.target.closest('button[data-act]');
            if (!btn) return;
            var id = btn.closest('.cart-item').dataset.id;
            var item = getCart().filter(function (i) { return i.id === id; })[0];
            if (!item) return;
            var sale = btn.dataset.act === 'del' || (btn.dataset.act === 'dec' && item.qty <= 1);
            if (sale) {
                // Se cierra suave (alto → 0) y después se quita.
                var art = btn.closest('.cart-item');
                art.style.height = art.offsetHeight + 'px';
                void art.offsetHeight;
                art.classList.add('ca-sale');
                art.style.height = '0px';
                setTimeout(function () { removeItem(id); renderCartPage(); }, 340);
                return;
            }
            if (btn.dataset.act === 'inc') setQty(id, Math.min(item.qty + 1, MAX_QTY));
            else if (btn.dataset.act === 'dec') setQty(id, item.qty - 1);
            renderCartPage();
        });
    }

    /* ---------- Código de descuento (welcome26) ---------- */
    function promoOkText() { return T('Código aplicado: laptop Victus a $420 y envío gratis.', 'Code applied: Victus laptop at $420 and free shipping.'); }
    function promoNaText() { return T('El código no aplica a este carrito.', 'This code does not apply to this cart.'); }
    function applyPromo(input, msg, refresh) {
        var code = input.value.trim();
        if (!code) {
            setPromo('');
            if (refresh) refresh();
            return;
        }
        if (code.toLowerCase() !== PROMO_CODE) {
            ponerMsg(msg, T('Código inválido.', 'Invalid code.'), 'bad');
            return;
        }
        setPromo(code);
        if (refresh) refresh();
    }
    function wirePromo(input, btn, msg, refresh) {
        if (!input || !btn) return;
        btn.addEventListener('click', function () { applyPromo(input, msg, refresh); });
        input.addEventListener('keydown', function (e) { if (e.key === 'Enter') applyPromo(input, msg, refresh); });
    }
    /* Mensaje de estado del código en la página del carrito */
    function refreshPromoMsg() {
        var msg = document.getElementById('promoMsg');
        if (!msg) return;
        var code = getPromo();
        if (!code || !getCart().length) return ponerMsg(msg, ''); // queda oculto
        if (promoValid()) ponerMsg(msg, promoOkText(), 'ok');
        else ponerMsg(msg, promoNaText(), 'bad');
    }
    function wirePromoPage() {
        var input = document.getElementById('promoInput');
        if (!input) return;
        input.value = getPromo();
        wirePromo(input, document.getElementById('promoApply'), document.getElementById('promoMsg'), renderCartPage);
    }

    /* ---------- Init ---------- */
    injectCartLink();
    wireConditionPicker();
    wireAddButton();
    wireCartPage();
    wireCheckout();
    wirePromoPage();
    wirePromoToggle();
    wireSugerencias();
    wireBarra();
    renderCartPage();
})();

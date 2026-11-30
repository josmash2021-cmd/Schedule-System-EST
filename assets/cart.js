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

    /* ---------- Botón "Agregar al carrito": animación coreografiada ----------
       1) El botón se transforma en una bolsa dorada.
       2) El producto aparece y cae dentro de la bolsa (rebote al recibir).
       3) La bolsa vuela en arco hasta el icono del carrito en el nav.
       4) El icono recibe el golpe y sube el contador (ahí se guarda el item). */
    function restoreBtn(btn, label, rect, off) {
        // Regreso fluido SIN flash: la bolsa se retira mientras el botón
        // está oculto, y el botón se expande de vuelta desde opacidad 0,
        // creciendo desde el centro del círculo
        var bag = btn.querySelector('.atc-bag');
        if (bag) bag.remove();
        btn.style.visibility = 'visible';
        btn.style.opacity = '0';
        label.animate([{ opacity: '0' }, { opacity: '1' }], { duration: 240, delay: 200, easing: 'ease-out', fill: 'forwards' });
        var back = btn.animate([
            { left: (off.x + off.dx) + 'px', top: (off.y + off.dy) + 'px', width: '60px', height: '60px', borderRadius: '50%', opacity: '0' },
            { left: off.x + 'px', top: off.y + 'px', width: rect.width + 'px', height: rect.height + 'px', borderRadius: '999px', opacity: '1' }
        ], { duration: 440, delay: 90, easing: 'cubic-bezier(.3,1.25,.4,1)', fill: 'forwards' });
        back.onfinish = function () {
            btn.getAnimations().forEach(function (a) { a.cancel(); });
            label.getAnimations().forEach(function (a) { a.cancel(); });
            btn.style.cssText = '';
            label.style.cssText = '';
            if (bag) bag.remove();
            btn.disabled = false;
        };
    }

    function flyToCart(btn, finish) {
        var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reduced) { finish(); return; }
        var cartIcon = document.querySelector('.nav-cart');
        var iconRect = cartIcon ? cartIcon.getBoundingClientRect() : null;
        var canFly = !!(iconRect && iconRect.width > 0 && iconRect.height > 0);

        var rect = btn.getBoundingClientRect();
        var cx = rect.left + rect.width / 2;
        var cy = rect.top + rect.height / 2;
        var parent = btn.parentElement;
        var prect = parent.getBoundingClientRect();
        parent.style.position = 'relative';
        var baseX = rect.left - prect.left;
        var baseY = rect.top - prect.top;
        // Desplazamiento para que el círculo colapse hacia el CENTRO del botón
        var off = { x: baseX, y: baseY, dx: (rect.width - 60) / 2, dy: (rect.height - 60) / 2 };
        btn.style.cssText += ';position:absolute;left:' + baseX + 'px;top:' + baseY + 'px;width:' + rect.width + 'px;height:' + rect.height + 'px;margin:0;padding:0;z-index:70;display:flex;align-items:center;justify-content:center;';
        btn.disabled = true;
        var label = btn.querySelector('span');
        label.style.transition = 'opacity .15s';
        label.style.opacity = '0';

        // 1) Morph: botón → círculo, y la bolsa SE DIBUJA trazo a trazo
        btn.insertAdjacentHTML('beforeend', '<svg class="atc-bag" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>');
        var bag = btn.querySelector('.atc-bag');
        btn.animate([
            { left: off.x + 'px', top: off.y + 'px', width: rect.width + 'px', height: rect.height + 'px', borderRadius: '999px' },
            { left: (off.x + off.dx) + 'px', top: (off.y + off.dy) + 'px', width: '60px', height: '60px', borderRadius: '50%' }
        ], { duration: 440, delay: 120, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
        // La bolsa se "arma" dibujándose: cuerpo → línea media → asa
        var drawTimes = [[400, 500], [900, 150], [1050, 230]];
        bag.querySelectorAll('path').forEach(function (p, i) {
            var len = p.getTotalLength();
            p.style.strokeDasharray = len + ' ' + len;
            p.style.strokeDashoffset = len;
            var t = drawTimes[i] || [1050, 230];
            p.animate([
                { strokeDashoffset: len },
                { strokeDashoffset: 0 }
            ], { duration: t[1], delay: t[0], easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' });
        });
        bag.style.opacity = '1';

        // 2) El producto cae dentro de la bolsa
        var size = 104;
        var img = document.createElement('img');
        img.src = btn.dataset.img;
        img.alt = '';
        img.setAttribute('aria-hidden', 'true');
        img.style.cssText = 'position:fixed;left:' + (cx - size / 2) + 'px;top:' + (cy - 186) + 'px;width:' + size + 'px;height:' + size + 'px;object-fit:cover;border-radius:18px;z-index:80;opacity:0;pointer-events:none;box-shadow:0 18px 44px rgba(0,0,0,.55);';
        document.body.appendChild(img);
        img.animate([
            { opacity: 0, transform: 'translateY(-14px) scale(1.06)' },
            { opacity: 1, transform: 'translateY(0) scale(1)' }
        ], { duration: 240, delay: 1280, easing: 'ease-out', fill: 'forwards' });
        img.animate([
            { transform: 'translateY(0) scale(1)', opacity: 1 },
            { transform: 'translateY(126px) scale(.1)', opacity: .9 }
        ], { duration: 360, delay: 1520, easing: 'cubic-bezier(.55,0,.85,.36)', fill: 'forwards' });
        // rebote de la bolsa al recibir el producto
        btn.animate([
            { transform: 'scale(1,1)' },
            { transform: 'scale(1.08,.82)' },
            { transform: 'scale(.96,1.06)' },
            { transform: 'scale(1,1)' }
        ], { duration: 240, delay: 1740, easing: 'ease-out' });

        // 3) Vuelo de la bolsa al icono del carrito
        setTimeout(function () {
            img.remove();
            if (!canFly) {
                // Icono no visible (menú móvil cerrado): salida local elegante
                btn.animate([{ opacity: '1' }, { opacity: '0' }], { duration: 280, easing: 'ease-in', fill: 'forwards' }).onfinish = function () {
                    finish();
                    restoreBtn(btn, label, rect, off);
                };
                return;
            }
            var clone = document.createElement('div');
            clone.setAttribute('aria-hidden', 'true');
            clone.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>';
            clone.style.cssText = 'position:fixed;left:' + (cx - 30) + 'px;top:' + (cy - 30) + 'px;width:60px;height:60px;border-radius:50%;background:rgba(16,14,9,.96);border:1px solid rgba(212,175,55,.55);display:flex;align-items:center;justify-content:center;z-index:90;color:#d4af37;box-shadow:0 14px 34px rgba(0,0,0,.55);pointer-events:none;';
            clone.firstChild.style.cssText = 'width:26px;height:26px;';
            document.body.appendChild(clone);
            btn.style.visibility = 'hidden';

            var tx = iconRect.left + iconRect.width / 2 - cx;
            var ty = iconRect.top + iconRect.height / 2 - cy;
            clone.animate([
                { transform: 'translate(0,0) scale(1)', opacity: 1, offset: 0 },
                { transform: 'translate(' + tx * .5 + 'px,' + (ty * .5 - 72) + 'px) scale(.72)', opacity: 1, offset: .55 },
                { transform: 'translate(' + tx + 'px,' + ty + 'px) scale(.22)', opacity: .85, offset: 1 }
            ], { duration: 720, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'forwards' }).onfinish = function () {
                clone.remove();
                // 4) Golpe en el icono + contador
                cartIcon.animate([
                    { transform: 'scale(1)' },
                    { transform: 'scale(1.3)' },
                    { transform: 'scale(1)' }
                ], { duration: 380, easing: 'cubic-bezier(.34,1.56,.64,1)' });
                finish();
                restoreBtn(btn, label, rect, off);
            };
        }, 1900);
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
            if (amount) amount.textContent = '$' + opt.dataset.price;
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
                else flyToCart(btn, function () { addItem(item); openCartDrawer(item); });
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

    function closeDrawer() {
        if (!drawer) return;
        drawer.classList.add('closing');
        drawerOverlay.classList.add('closing');
        drawer.classList.remove('open');
        drawerOverlay.classList.remove('open');
        document.body.classList.remove('cart-drawer-lock');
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
            openCartDrawer(item);
        });
        drawer.classList.remove('closing');
        drawerOverlay.classList.remove('closing');
        void drawer.offsetWidth; // reflow para animar la entrada
        drawer.classList.add('open');
        drawerOverlay.classList.add('open');
        document.body.classList.add('cart-drawer-lock');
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

        fetch('/api/checkout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ items: items, lang: LANG, promo: promoValid() ? getPromo().trim() : '' })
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
                            var items = getCart().map(function (i) { return { id: i.id, qty: i.qty }; });
                            return fetch('/api/paypal/create-order', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ items: items, lang: LANG, promo: promoValid() ? getPromo().trim() : '' })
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
                                body: JSON.stringify({ orderId: data.orderID })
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
        var nuevos = reconciliar(fila, sugAnteriores, function (n) { return nodoDe(html(lista[n], n)); }, function (nodo, n) {
            var b = nodo.querySelector('[data-sug]');
            if (b) b.setAttribute('data-sug', n);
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
            b.classList.add('listo');
            b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
            setTimeout(function () { addItem(p.item); renderCartPage(); }, 380);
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
        abrir.addEventListener('click', function () {
            poner(caja.hidden);
            if (!caja.hidden) { var inp = document.getElementById('promoInput'); if (inp) inp.focus(); }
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
        barra.hidden = !hay;
        document.body.classList.toggle('ca-con-barra', hay);
        var t = document.getElementById('caBarraTotal');
        if (t) t.textContent = money(total);
    }

    var firstRender = true;
    function renderCartPage() {
        var itemsEl = document.getElementById('cartItems');
        if (!itemsEl) return;
        var emptyEl = document.getElementById('cartEmpty');
        var contentEl = document.getElementById('cartContent');
        var items = getCart();
        var hasItems = items.length > 0;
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
            cuenta.textContent = n ? (n === 1 ? T('1 equipo', '1 item') : n + T(' equipos', ' items')) : '';
        }
        pintarBarra(cartTotal() + cartShipping(), hasItems);
        if (!hasItems) return;
        var nuevosItems = reconciliar(itemsEl, items.map(function (i) { return i.id; }), function (n) {
            return nodoDe(itemHTML(items[n]));
        }, function (nodo, n) {
            var info = nodo.querySelector('.ca-it-info');
            if (info) info.outerHTML = infoHTML(items[n]);
        });
        if (!primeraVez) nuevosItems.forEach(function (n) { n.classList.add('ca-nuevo'); });
        fundirFotos(itemsEl);
        pintarSugerencias();
        cargarSugerencias();
        var subtotal = cartTotal();
        var ship = cartShipping();
        document.getElementById('cartSubtotal').textContent = money(subtotal);
        document.getElementById('cartTax').textContent = T('Se calculan al pagar', 'Calculated at checkout');
        document.getElementById('cartShipping').textContent = ship === 0 ? T('Gratis', 'Free') : money(ship);
        document.getElementById('cartTotal').textContent = money(subtotal + ship);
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
            msg.classList.remove('hidden', 'ok', 'bad');
            msg.textContent = T('Código inválido.', 'Invalid code.');
            msg.classList.add('bad');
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
        msg.classList.remove('hidden', 'ok', 'bad');
        if (!code || !getCart().length) return; // queda oculto
        if (promoValid()) { msg.textContent = promoOkText(); msg.classList.add('ok'); }
        else { msg.textContent = promoNaText(); msg.classList.add('bad'); }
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

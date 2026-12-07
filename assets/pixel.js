/* Píxel de Meta (Facebook/Instagram) — 2026-12-05, aprobado por el dueño.
   Mide qué anuncios traen visitas, carritos, compras y citas. Va en el <head>
   SIN defer, después de i18n.js, en todas las páginas MENOS track.html (su
   link lleva el código privado del pedido) y el panel.
   Eventos:
     PageView          cada página (en success.html lo manda la página
                       después de quitar el id del pago del link)
     ViewContent       página de un equipo (botón #addToCart)
     AddToCart         cart.js → addItem
     InitiateCheckout  cart.js → pagar con tarjeta o PayPal (eventID 'ini-…', el
                       mismo que el servidor manda por la API de conversiones)
     Purchase          success.html, con el monto real y eventID = id del pago
     Schedule          book-appointment.html, cita confirmada
     Contact           toque a WhatsApp, mensaje de texto o llamada
   Solo eventos que mandamos nosotros: autoConfig apagado (Meta no adivina
   botones ni lee la página por su cuenta). La política de privacidad lo
   explica (server/scripts/legal/contenido.py, sección "navegador"). */
(function () {
    'use strict';
    var ID = '601034095793091';
    if (window.estPixel) return;
    if (/^\/(x\/|x$|track)/.test(location.pathname)) return;
    // Quien no quiere participar no carga el píxel: la señal "Global Privacy
    // Control" de su navegador, o el botón de la política de privacidad
    // (localStorage est_px_no, lo maneja assets/legal.js).
    var no = false;
    try { no = navigator.globalPrivacyControl === true || localStorage.getItem('est_px_no') === '1'; } catch (e) { /* sin storage */ }
    if (no) {
        window.estPixel = function () {};
        window.estPixelVisita = function () {};
        return;
    }

    /* Código base de Meta (cola fbq + carga async de fbevents.js). */
    !function (f, b, e, v, n, t, s) {
        if (f.fbq) return; n = f.fbq = function () {
            n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
        };
        if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0';
        n.queue = []; t = b.createElement(e); t.async = !0;
        t.src = v; s = b.getElementsByTagName(e)[0];
        s.parentNode.insertBefore(t, s);
    }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');

    fbq('set', 'autoConfig', false, ID);
    fbq('init', ID);

    function track(ev, data, opts) {
        try { fbq('track', ev, data || {}, opts || {}); } catch (e) { /* sin píxel: sigue */ }
    }
    window.estPixel = track;
    var visita = false;
    window.estPixelVisita = function () {
        if (visita) return;
        visita = true;
        track('PageView');
    };
    // El link de "pago completado" trae el id del pago: esa página lo quita y
    // después manda la visita (estPixelVisita). Las demás, de una vez.
    if (!/[?&](session_id|pp)=/.test(location.search)) window.estPixelVisita();

    /* Id del equipo igual que en el carrito: "<data-id>-<condición>". */
    function idDe(btn) {
        var slug = String(btn.dataset.cond || '').toLowerCase().replace(/\s+/g, '');
        return btn.dataset.id + (slug ? '-' + slug : '');
    }

    function alCargar() {
        // Página de un equipo.
        var btn = document.getElementById('addToCart');
        if (btn && btn.dataset.id) {
            track('ViewContent', {
                content_ids: [idDe(btn)],
                content_name: btn.dataset.name || document.title,
                content_type: 'product',
                value: Number(btn.dataset.price) || 0,
                currency: 'USD'
            });
        }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', alCargar);
    else alCargar();

    // Contacto: WhatsApp, mensaje de texto o llamada (incluye los del chat).
    document.addEventListener('click', function (e) {
        var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        if (!a) return;
        var h = String(a.getAttribute('href') || '').toLowerCase();
        var via = /^https?:\/\/(wa\.me|api\.whatsapp\.com|(www\.)?whatsapp\.com)/.test(h) ? 'whatsapp'
            : /^sms:/.test(h) ? 'sms' : /^tel:/.test(h) ? 'tel' : '';
        if (via) track('Contact', { content_name: via });
    }, true);
})();

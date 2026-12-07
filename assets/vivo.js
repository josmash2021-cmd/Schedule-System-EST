/* Visitas en vivo — alimenta la página "En vivo" del panel (como el "Live
   View" de Shopify). Va en el <head> con defer en todas las páginas.

   Manda un pulso pequeño a /api/vivo (sendBeacon, nunca frena la página):
     ver     al abrir cada página (ruta SIN parámetros y título)
     sigo    cada 30 s mientras la página está a la vista y al cambiar el carrito
     pago    al empezar a pagar (cart.js → window.estVivo('pago'))
     compra  en success.html con el monto (window.estVivo('compra', monto))
     salir   al cerrar o cambiar de página
   Sin cookies ni datos personales: un número al azar por visitante
   (localStorage) y otro por sesión (30 min sin actividad = sesión nueva).
   El dueño no se cuenta a sí mismo: el panel marca su navegador
   (localStorage est_vivo_yo, lo pone admin-app al entrar). */
(function () {
    'use strict';
    if (window.estVivo) return;
    window.estVivo = function () {};
    if (/^\/x(\/|$)/.test(location.pathname)) return;
    if (navigator.webdriver) return;

    // En www (lo sirve Railway directo) el pulso va al dominio principal, que
    // pasa por la función de Vercel que agrega el estado de la visita.
    var URL_PULSO = /^www\./i.test(location.hostname) ? 'https://electronicservicetechnology.com/api/vivo' : '/api/vivo';
    var SESION_MIN = 30;
    var CADA_MS = 30000;
    var ls;
    try { ls = window.localStorage; ls.getItem('x'); } catch (e) { return; }
    if (ls.getItem('est_vivo_yo') === '1') return;

    function azar() {
        var a = new Uint8Array(12);
        (window.crypto || window.msCrypto).getRandomValues(a);
        return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    }

    // Visitante (para siempre en este navegador) y sesión (30 min).
    var nuevo = 0;
    var vid = ls.getItem('est_vivo_v');
    if (!vid) { vid = azar(); ls.setItem('est_vivo_v', vid); nuevo = 1; }
    var ses = null;
    try { ses = JSON.parse(ls.getItem('est_vivo_s') || 'null'); } catch (e) { ses = null; }
    var primera = !ses || !ses.id || Date.now() - (ses.t || 0) > SESION_MIN * 60000;
    if (primera) ses = { id: azar(), t: Date.now(), n: nuevo };
    function tocar() { ses.t = Date.now(); try { ls.setItem('est_vivo_s', JSON.stringify(ses)); } catch (e) { /* lleno */ } }
    tocar();

    function carrito() {
        var n = 0, t = 0;
        try {
            var items = JSON.parse(ls.getItem('est_cart') || '[]');
            if (Array.isArray(items)) items.forEach(function (i) {
                var q = Number(i.qty) || 0; n += q; t += (Number(i.price) || 0) * q;
            });
        } catch (e) { /* carrito dañado */ }
        return { n: n, t: Math.round(t * 100) / 100 };
    }

    function titulo() {
        var h = document.querySelector('h1');
        var t = (h && h.textContent) || document.title || '';
        return t.replace(/\s+/g, ' ').trim().slice(0, 120);
    }

    function mandar(k, extra) {
        var c = carrito();
        var d = { k: k, s: ses.id, v: vid, p: location.pathname, cn: c.n, ct: c.t };
        if (k === 'ver') {
            d.t = titulo();
            if (ses.n) d.n = 1;
            if (primera) {
                // Solo en la primera página de la sesión: de dónde llegó.
                try { d.r = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) { d.r = ''; }
                var u = /[?&]utm_source=([^&#]+)/.exec(location.search);
                if (u) d.u = decodeURIComponent(u[1]).slice(0, 60);
            }
        }
        if (extra) for (var x in extra) d[x] = extra[x];
        if (k !== 'salir') tocar();
        var cuerpo = JSON.stringify(d);
        try {
            if (navigator.sendBeacon && navigator.sendBeacon(URL_PULSO, new Blob([cuerpo], { type: 'text/plain' }))) return;
        } catch (e) { /* sin beacon */ }
        try { fetch(URL_PULSO, { method: 'POST', body: cuerpo, keepalive: true, headers: { 'Content-Type': 'text/plain' } }); } catch (e) { /* sin red */ }
    }

    window.estVivo = function (k, monto) {
        if (k === 'pago') mandar('pago');
        else if (k === 'compra') mandar('compra', { m: Number(monto) || 0 });
    };

    // Pulso cada 30 s solo mientras la página está a la vista; el carrito se
    // revisa cada 3 s y si cambió se avisa enseguida.
    var timer = null;
    var ultimoCarrito = ls.getItem('est_cart') || '';
    function latir() {
        clearInterval(timer);
        timer = setInterval(function () { mandar('sigo'); }, CADA_MS);
    }
    setInterval(function () {
        var c = ls.getItem('est_cart') || '';
        if (c !== ultimoCarrito) { ultimoCarrito = c; mandar('sigo'); }
    }, 3000);
    document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') { mandar('sigo'); latir(); }
        else clearInterval(timer);
    });
    window.addEventListener('pagehide', function () { mandar('salir'); });
    window.addEventListener('pageshow', function (e) { if (e.persisted) { mandar('ver'); latir(); } });

    function empezar() { mandar('ver'); primera = false; latir(); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', empezar);
    else empezar();
})();

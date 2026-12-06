/* ============================================================
   ElectronicST — Páginas legales (assets/legal.css)
   - Marca en el índice de la izquierda la sección que se está leyendo.
   - En el teléfono, el índice plegable se cierra al tocar un enlace.
   ============================================================ */
(function () {
    'use strict';
    var enlaces = Array.prototype.slice.call(document.querySelectorAll('.lg-indice a'));
    var secciones = Array.prototype.slice.call(document.querySelectorAll('.lg-sec'));
    if (enlaces.length && secciones.length && 'IntersectionObserver' in window) {
        var visibles = {};
        var marcar = function () {
            var actual = null;
            secciones.forEach(function (s) { if (!actual && visibles[s.id]) actual = s.id; });
            if (!actual) return;
            enlaces.forEach(function (a) { a.classList.toggle('activo', a.getAttribute('href') === '#' + actual); });
        };
        var io = new IntersectionObserver(function (es) {
            es.forEach(function (e) { visibles[e.target.id] = e.isIntersecting; });
            marcar();
        }, { rootMargin: '-90px 0px -55% 0px' });
        secciones.forEach(function (s) { io.observe(s); });
    }
    var tel = document.querySelector('.lg-indice-tel');
    if (tel) tel.addEventListener('click', function (e) { if (e.target.closest('a')) tel.open = false; });

    /* Política de privacidad: botón para dejar de compartir las visitas con
       Meta (píxel, assets/pixel.js) en este navegador, o volver a activarlo.
       Se pinta después de que i18n.js pone el inglés (DOMContentLoaded). */
    var EN = window.EST_LANG === 'en';
    function apagado() { try { return localStorage.getItem('est_px_no') === '1'; } catch (e) { return false; } }
    function gpc() { return navigator.globalPrivacyControl === true; }
    function pintarPx() {
        document.querySelectorAll('[data-px-opt]').forEach(function (b) {
            if (gpc()) {
                b.textContent = EN ? 'Your browser already asks not to share (Global Privacy Control): the pixel is off.'
                    : 'Tu navegador ya pide no compartir (Global Privacy Control): el píxel está apagado.';
                b.setAttribute('aria-disabled', 'true');
            } else if (apagado()) {
                b.textContent = EN ? 'Done: your visits are no longer shared with Meta in this browser · Turn it back on'
                    : 'Listo: ya no se comparten tus visitas con Meta en este navegador · Volver a activarlo';
            } else {
                b.textContent = EN ? 'Stop sharing my visits with Meta' : 'No compartir mis visitas con Meta';
            }
        });
    }
    document.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('[data-px-opt]') : null;
        if (!b) return;
        e.preventDefault();
        if (gpc()) return;
        try {
            if (apagado()) localStorage.removeItem('est_px_no');
            else localStorage.setItem('est_px_no', '1');
        } catch (err) { /* sin storage */ }
        pintarPx();
    });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pintarPx);
    else pintarPx();
})();

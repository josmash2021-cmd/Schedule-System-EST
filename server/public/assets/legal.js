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
})();

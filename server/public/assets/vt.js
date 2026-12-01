/* ============================================================
   ElectronicST — Qué foto viaja al cambiar de página (2026-12-01)
   Se carga en el <head> SIN defer (antes de pintar): el evento
   'pagereveal' de la página nueva sale antes del primer cuadro, y un
   script con defer llegaba tarde.

   Antes TODAS las fotos de producto tenían nombre de transición: durante
   el cambio de página subían a una capa propia y tapaban las etiquetas
   ("Nuevo", "Queda 1") y el degradado de su tarjeta, que reaparecían de
   golpe al final. Ahora, al salir (pageswap) y al llegar (pagereveal),
   solo UNA foto lleva el nombre, y lo lleva su CAJA (.pr-media / .pc-media
   / .pp-foto): viaja con su etiqueta y su degradado, y al terminar no
   aparece nada de golpe. Después se devuelven los nombres originales
   (los style="view-transition-name: prod-<página>" de cada foto).
   Las esquinas redondas del viaje están en site-v3.css (vtEsquinas).
   ============================================================ */
(function () {
    'use strict';
    if (!('onpagereveal' in window)) return; // sin transiciones nativas

    var CAJAS = '.pr-media, .pc-media, .pp-foto';
    function slugDe(url) {
        try {
            var u = new URL(url, location.href);
            if (u.origin !== location.origin) return null;
            return u.pathname.replace(/\.html$/, '').replace(/^\/+|\/+$/g, '');
        } catch (e) { return null; }
    }
    var aqui = slugDe(location.href);
    function esProducto() { return !!(document.body && document.body.classList.contains('producto')); }
    function fotos() { return Array.prototype.slice.call(document.querySelectorAll('img[style*="view-transition-class"]')); }
    function nombreDe(img) {
        if (!img.hasAttribute('data-vt')) img.setAttribute('data-vt', img.style.getPropertyValue('view-transition-name') || '');
        return img.getAttribute('data-vt');
    }
    var puestos = [];
    function devolver() {
        puestos.forEach(function (c) { c.style.removeProperty('view-transition-name'); c.style.removeProperty('view-transition-class'); });
        puestos = [];
        fotos().forEach(function (img) {
            if (!img.hasAttribute('data-vt')) return;
            img.style.setProperty('view-transition-name', img.getAttribute('data-vt'));
            img.style.setProperty('view-transition-class', 'producto');
        });
    }
    function soloViaja(slug) {
        devolver();
        var listo = false;
        fotos().forEach(function (img) {
            var n = nombreDe(img);
            img.style.setProperty('view-transition-name', 'none');
            if (listo || !slug || n !== 'prod-' + slug) return;
            listo = true;
            var caja = img.closest(CAJAS) || img;
            caja.style.setProperty('view-transition-name', n);
            caja.style.setProperty('view-transition-class', 'producto');
            puestos.push(caja);
        });
    }
    function hayFoto(slug) { return fotos().some(function (img) { return nombreDe(img) === 'prod-' + slug; }); }

    // Safari no dice a dónde vas: se recuerda el enlace que se tocó.
    var tocado = null;
    document.addEventListener('click', function (e) {
        var a = e.target.closest ? e.target.closest('a[href]') : null;
        tocado = a ? slugDe(a.href) : null;
    }, true);

    window.addEventListener('pageswap', function (e) {
        if (!e.viewTransition) return;
        var destino = null;
        try { if (e.activation && e.activation.entry) destino = slugDe(e.activation.entry.url); } catch (x) { destino = null; }
        if (!destino) destino = tocado;
        // Vas a un producto que tiene foto aquí → viaja esa. Si no (lista,
        // inicio…) y estás en un producto → viaja la foto de este producto.
        soloViaja(destino && hayFoto(destino) ? destino : (esProducto() ? aqui : null));
        try { sessionStorage.setItem('est_vt_desde', aqui || ''); } catch (x) { /* modo privado */ }
    });

    window.addEventListener('pagereveal', function (e) {
        if (!e.viewTransition) return;
        var desde = null;
        try { desde = sessionStorage.getItem('est_vt_desde'); } catch (x) { desde = null; }
        if (!desde) {
            try { if (window.navigation && navigation.activation && navigation.activation.from) desde = slugDe(navigation.activation.from.url); } catch (x) { desde = null; }
        }
        // En la página de un producto llega a su foto principal; en una
        // lista, a la tarjeta del producto de donde vienes.
        soloViaja(esProducto() ? aqui : desde);
        e.viewTransition.finished.then(devolver, devolver);
    });
})();

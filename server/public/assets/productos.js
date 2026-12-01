/* ============================================================
   ElectronicST — Página de productos (products.html)
   - Lee el inventario del panel (/api/stock, mismo cruce que
     stock-sync.js: data-inv = SKU o nombre). Stock 0 (o data-vendido)
     → la tarjeta sale de la cuadrícula y pasa a "Vendidos recientemente";
     stock 1 → "Queda 1". Sin respuesta en ~1.2 s, se muestra como venga.
   - Filtros con números armados con lo disponible (solo categorías con
     equipos); abre en "Todos".
   - "Ordenar por": recomendados (data-orden) o precio.
   ============================================================ */
(function () {
    'use strict';
    var raiz = document.getElementById('prProductos');
    if (!raiz) return;
    var ES = (window.EST_LANG || document.documentElement.lang || 'en') === 'es';
    var T = function (es, en) { return ES ? es : en; };
    var grid = document.getElementById('prGrid');
    var pills = document.getElementById('prPills');
    var orden = document.getElementById('prOrden');
    var vendidos = document.getElementById('prVendidos');
    var fila = document.getElementById('prFila');
    var CATS = [['macos', 'MacBook', 'MacBook'], ['windows', 'Windows', 'Windows'], ['tablet', 'iPad', 'iPad'], ['iphone', 'iPhone', 'iPhone'], ['audio', 'Audio', 'Audio']];
    var tarjetas = Array.prototype.slice.call(grid.querySelectorAll('.pr-card'));
    var filtro = 'all';
    var listo = false, conInventario = false;

    function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

    // Se arma sin inventario si tarda, y se vuelve a armar en cuanto llega.
    function armar(mapa) {
        if (mapa ? conInventario : listo) return;
        listo = true;
        if (mapa) conInventario = true;
        var vend = [];
        tarjetas.forEach(function (c) {
            c.removeAttribute('data-agotado');
            var it = mapa && mapa[String(c.getAttribute('data-inv') || '').trim().toLowerCase()];
            var agotado = c.getAttribute('data-vendido') === '1' || (it && Number(it.stock) <= 0);
            if (agotado) { c.setAttribute('data-agotado', '1'); vend.push(c); return; }
            if (it && Number(it.stock) === 1) {
                var b = c.querySelector('.pr-badge');
                if (b && !b.classList.contains('pr-nuevo')) { b.textContent = T('Queda 1', '1 Left'); b.className = 'pr-badge pr-hot'; }
            }
        });
        // Vendidos recientemente (fila pequeña, foto en gris).
        fila.innerHTML = vend.map(function (c) {
            var n = ES ? c.getAttribute('data-nombre') : (c.getAttribute('data-nombre-en') || c.getAttribute('data-nombre'));
            return '<a class="pr-vend" href="' + esc(c.getAttribute('data-href')) + '"><img src="' + esc(c.getAttribute('data-img')) + '" alt="" loading="lazy">' +
                '<span><b>' + esc(n) + '</b><small>' + T('Vendido', 'Sold') + ' · ' + esc(c.getAttribute('data-precio-texto')) + '</small></span></a>';
        }).join('');
        vendidos.hidden = !vend.length;
        // Filtros con números (solo categorías con equipos disponibles).
        var disp = tarjetas.filter(function (c) { return !c.hasAttribute('data-agotado'); });
        var cuenta = {};
        disp.forEach(function (c) { var k = c.getAttribute('data-cat'); cuenta[k] = (cuenta[k] || 0) + 1; });
        var html = '<button class="pr-pill on" type="button" data-filtro="all">' + T('Todos', 'All') + ' <b>' + disp.length + '</b></button>';
        CATS.forEach(function (k) { if (cuenta[k[0]]) html += '<button class="pr-pill" type="button" data-filtro="' + k[0] + '">' + T(k[1], k[2]) + ' <b>' + cuenta[k[0]] + '</b></button>'; });
        pills.innerHTML = html;
        aplicar();
        raiz.classList.remove('pr-cargando');
    }

    function aplicar() {
        tarjetas.forEach(function (c) {
            c.hidden = c.hasAttribute('data-agotado') || (filtro !== 'all' && c.getAttribute('data-cat') !== filtro);
        });
    }

    pills.addEventListener('click', function (e) {
        var b = e.target.closest('.pr-pill');
        if (!b) return;
        filtro = b.getAttribute('data-filtro');
        Array.prototype.forEach.call(pills.children, function (x) { x.classList.toggle('on', x === b); });
        aplicar();
    });

    orden.addEventListener('change', function () {
        var v = orden.value;
        var lista = tarjetas.slice().sort(function (a, b) {
            if (v === 'menor') return Number(a.getAttribute('data-precio')) - Number(b.getAttribute('data-precio'));
            if (v === 'mayor') return Number(b.getAttribute('data-precio')) - Number(a.getAttribute('data-precio'));
            return Number(a.getAttribute('data-orden')) - Number(b.getAttribute('data-orden'));
        });
        lista.forEach(function (c) { grid.appendChild(c); });
    });

    // Inventario (con tope de espera para no dejar la página vacía).
    // Al volver con "atrás" (2026-11-30) la cuadrícula NO espera: se arma al
    // instante con el inventario ya leído en esta visita, para que la foto del
    // producto que regresa (transición de vista) llegue a una tarjeta visible.
    var nav = (window.performance && performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {};
    var guardado = null;
    try { guardado = sessionStorage.getItem('est_stock_mapa'); } catch (e) { guardado = null; }
    // 2026-12-01: también en una visita normal si ya hay inventario de esta
    // visita (p. ej. "← Productos" desde un equipo): la cuadrícula ya no se
    // esconde hasta 1.2 s esperando, la foto que regresa encuentra su tarjeta.
    var rapido = !!guardado;
    var tope = null;
    if (nav.type === 'back_forward') {
        // Las fotos ya están en caché: que se pinten ya (no "lazy"/async), así
        // la foto que regresa encuentra su tarjeta con imagen.
        Array.prototype.forEach.call(grid.querySelectorAll('.pr-media img'), function (img) {
            img.loading = 'eager';
            img.decoding = 'sync';
        });
    }
    if (rapido) {
        try { armar(JSON.parse(guardado)); } catch (e) { rapido = false; }
    }
    if (!rapido) {
        raiz.classList.add('pr-cargando');
        tope = setTimeout(function () { armar(null); }, 1200);
    }
    fetch('/api/stock')
        .then(function (r) { return r.json(); })
        .then(function (d) {
            clearTimeout(tope);
            var mapa = {};
            (d.items || []).forEach(function (i) {
                if (i.sku) mapa[String(i.sku).trim().toLowerCase()] = i;
                if (i.name) mapa[String(i.name).trim().toLowerCase()] = i;
            });
            var txt = JSON.stringify(mapa);
            try { sessionStorage.setItem('est_stock_mapa', txt); } catch (e) { /* modo privado */ }
            if (rapido) {
                if (txt !== guardado) { conInventario = false; armar(mapa); }
                return;
            }
            armar(mapa);
        })
        .catch(function () { clearTimeout(tope); if (!rapido) armar(null); });
})();

/* ============================================================
   ElectronicST — Página de cada producto (assets/producto.css)
   - Fotos: se deslizan (teléfono) o se cambian con las miniaturas
     (computadora); puntitos en el teléfono.
   - "También te puede interesar": hasta 3 equipos disponibles sacados de
     /products (sin el actual, sin vendidos ni stock 0 en /api/stock). Sus
     fotos llevan view-transition-name: al tocarlas, la foto viaja a la
     página de ese equipo.
   - Teléfono: barra fija con precio + "Agregar al carrito" (toca el botón
     real #addToCart; se esconde cuando ese botón se ve o si está vendido).
   ============================================================ */
(function () {
    'use strict';
    var LANG = window.EST_LANG || document.documentElement.lang || 'es';
    var T = function (es, en) { return LANG === 'en' ? en : es; };
    var reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

    /* ---------- Fotos ---------- */
    var pista = document.getElementById('ppPista');
    if (pista) {
        var slides = Array.prototype.slice.call(pista.querySelectorAll('.pp-slide'));
        var minis = document.getElementById('ppMinis');
        var puntos = document.getElementById('ppPuntos');
        if (slides.length > 1) {
            minis.innerHTML = slides.map(function (s, i) {
                var img = s.querySelector('img');
                return '<button type="button" aria-label="' + T('Foto ', 'Photo ') + (i + 1) + '"><img src="' + esc(img.getAttribute('src')) + '" alt="" loading="lazy" decoding="async"></button>';
            }).join('');
            puntos.innerHTML = slides.map(function () { return '<i></i>'; }).join('');
        } else {
            minis.hidden = true;
            puntos.hidden = true;
        }
        var actual = -1;
        var marcar = function (i) {
            if (i === actual) return;
            actual = i;
            Array.prototype.forEach.call(minis.children, function (b, k) { b.classList.toggle('on', k === i); });
            Array.prototype.forEach.call(puntos.children, function (p, k) { p.classList.toggle('on', k === i); });
        };
        var ir = function (i) {
            i = Math.max(0, Math.min(slides.length - 1, i));
            pista.scrollTo({ left: i * pista.clientWidth, behavior: reducido ? 'auto' : 'smooth' });
            marcar(i);
        };
        minis.addEventListener('click', function (e) {
            var b = e.target.closest('button');
            if (b) ir(Array.prototype.indexOf.call(minis.children, b));
        });
        var pendiente = false;
        pista.addEventListener('scroll', function () {
            if (pendiente) return;
            pendiente = true;
            requestAnimationFrame(function () {
                pendiente = false;
                marcar(Math.round(pista.scrollLeft / (pista.clientWidth || 1)));
            });
        }, { passive: true });
        pista.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowRight') { e.preventDefault(); ir(actual + 1); }
            if (e.key === 'ArrowLeft') { e.preventDefault(); ir(actual - 1); }
        });
        marcar(0);
    }

    /* ---------- Otros equipos ---------- */
    var rel = document.getElementById('ppRel'), relFila = document.getElementById('ppRelFila');
    if (rel && relFila) {
        var aqui = location.pathname.replace(/\.html$/, '').replace(/\/+$/, '');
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
            var lista = Array.prototype.slice.call(doc.querySelectorAll('.pr-card')).filter(function (c) {
                var st = mapa[String(c.getAttribute('data-inv') || '').trim().toLowerCase()];
                return c.getAttribute('data-href') !== aqui && c.getAttribute('data-vendido') !== '1' && !(st && Number(st.stock) <= 0);
            }).sort(function (a, b) { return Number(a.getAttribute('data-orden')) - Number(b.getAttribute('data-orden')); }).slice(0, 3);
            if (!lista.length) return;
            relFila.innerHTML = lista.map(function (c) {
                var href = c.getAttribute('data-href');
                var slug = href.replace(/^\//, '');
                var specs = c.querySelector('.pr-specs');
                var nombre = LANG === 'en' ? (c.getAttribute('data-nombre-en') || c.getAttribute('data-nombre')) : c.getAttribute('data-nombre');
                var linea = specs ? (LANG === 'en' ? (specs.getAttribute('data-en') || specs.textContent) : specs.textContent) : '';
                return '<a class="pp-rc" href="' + esc(href) + '">' +
                    '<img src="' + esc(c.getAttribute('data-img')) + '" alt="" loading="lazy" decoding="async" style="view-transition-name: prod-' + esc(slug) + '; view-transition-class: producto">' +
                    '<b>' + esc(nombre) + '</b><span>' + esc(linea) + '</span><em>' + esc(c.getAttribute('data-precio-texto')) + '</em></a>';
            }).join('');
            rel.hidden = false;
        }).catch(function () { /* sin otros equipos */ });
    }

    /* ---------- Teléfono: barra fija de compra ---------- */
    var barra = document.getElementById('ppBarra');
    var barraBtn = document.getElementById('ppBarraBtn');
    var acc = document.querySelector('.pp-acc');
    if (barra && barraBtn && acc) {
        var pintar = function () {
            var b = document.getElementById('addToCart');
            var monto = document.getElementById('priceAmount');
            if (!b || b.disabled) { barra.hidden = true; document.body.classList.remove('pp-con-barra'); return; }
            barra.hidden = false;
            document.body.classList.add('pp-con-barra');
            document.getElementById('ppBarraPrecio').textContent = monto ? monto.textContent : '';
            document.getElementById('ppBarraNota').textContent = b.getAttribute('data-ship') === '0' ? T('Envío gratis', 'Free shipping') : T('+ envío', '+ shipping');
        };
        barraBtn.addEventListener('click', function () {
            var b = document.getElementById('addToCart');
            if (b && !b.disabled) b.click();
        });
        // stock-sync.js (vendido) y el selector de condición cambian el botón y el precio.
        if ('MutationObserver' in window) {
            var mo = new MutationObserver(pintar);
            mo.observe(acc, { subtree: true, childList: true, attributes: true, attributeFilter: ['disabled', 'id', 'data-price'] });
            var monto = document.getElementById('priceAmount');
            if (monto) mo.observe(monto, { childList: true, characterData: true, subtree: true });
        }
        if ('IntersectionObserver' in window) {
            new IntersectionObserver(function (es) {
                es.forEach(function (en) { barra.classList.toggle('fuera', en.isIntersecting); });
            }, { threshold: 0.3 }).observe(acc);
        }
        pintar();
    }

    /* ---------- "← Productos" = atrás de verdad (2026-12-01) ----------
       Si llegaste desde la lista de productos, el enlace hace un "atrás" del
       navegador: la lista vuelve tal como estaba (mismo lugar del scroll, sin
       volver a cargarse) y la foto regresa en reversa a su tarjeta. Antes
       abría la lista como página nueva, desde arriba ("se reinicia"). Si
       llegaste de otro lado (inicio, Google, un enlace), abre la lista normal. */
    var migas = document.querySelector('.pp-migas');
    if (migas) {
        migas.addEventListener('click', function (e) {
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            var limpia = function (p) { return p.replace(/\.html$/, '').replace(/\/+$/, '') || '/'; };
            var destino = limpia(new URL(migas.getAttribute('href'), location.href).pathname);
            var previa = null;
            try {
                var nav = window.navigation;
                if (nav && nav.currentEntry && typeof nav.entries === 'function') {
                    var lista = nav.entries(), i = nav.currentEntry.index;
                    if (i > 0 && lista[i - 1] && lista[i - 1].url) {
                        var u = new URL(lista[i - 1].url);
                        if (u.origin === location.origin) previa = limpia(u.pathname);
                    }
                } else if (document.referrer && history.length > 1) {
                    var r = new URL(document.referrer);
                    if (r.origin === location.origin) previa = limpia(r.pathname);
                }
            } catch (err) { previa = null; }
            if (previa === destino) { e.preventDefault(); history.back(); }
        });
    }
})();

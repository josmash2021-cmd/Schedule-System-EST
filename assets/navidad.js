/* ============================================================
   ElectronicST — Navidad (prefijo nv-, elegido por el dueño 2026-12-01:
   opción A "Nieve dorada" + opción C "Guía de regalos" + un arbolito en
   el nombre ElectronicST del menú; "todo debe aparecer con animación,
   fluida y super smooth").
   - Se prende SOLA del 1 de diciembre al 6 de enero (hora de Hoover) y se
     apaga sola el 7. Para probar fuera de fecha: ?navidad=1 (o =0 para
     apagar); se recuerda durante la visita.
   - Va en el <head> SIN defer: pone html.navidad antes de pintar, así el
     arbolito (CSS) ya está en el primer cuadro y no aparece de golpe. Entra
     animado solo en la primera página de la visita (html.nv-entra).
   - Portada: "✦ Temporada de regalos ✦" sobre el título y el aviso de la
     fecha límite bajo los botones (entran con las letras de la portada),
     nieve blanca y dorada que aparece con un fundido cuando terminan las
     letras (solo en la portada, se pausa fuera de pantalla).
   - Guía de regalos bajo la portada: equipos disponibles por presupuesto
     (de /products + /api/stock) y los 3 pasos para que llegue a tiempo;
     entra escalonada al verse. Cada tarjeta abre /products?hasta=… .
   - Fechas: hasta el 16 de dic. "pide antes del 16"; del 17 al 24 "recógelo
     en la tienda"; del 25 al 6 de ene. "Felices fiestas" sin fecha límite.
   - "Reducir movimiento": todo aparece quieto, sin nieve.
   ============================================================ */
(function () {
    'use strict';
    var html = document.documentElement;
    var LIMITE = 16;                                   // último día para pedir con envío (USPS Ground Advantage: 17 dic. 2026)
    var hoy = fechaHoover();
    var activo = null;
    try {
        var m = /[?&]navidad=(1|0)(?:&|$)/.exec(location.search);
        if (m) sessionStorage.setItem('est_nv_forzar', m[1]);
        var f = sessionStorage.getItem('est_nv_forzar');
        if (f === '1' || f === '0') activo = f === '1';
    } catch (e) { /* modo privado */ }
    if (activo === null) activo = hoy.mes === 12 || (hoy.mes === 1 && hoy.dia <= 6);
    if (!activo) return;
    html.classList.add('navidad');
    try {
        if (!sessionStorage.getItem('est_nv_arbol')) { html.classList.add('nv-entra'); sessionStorage.setItem('est_nv_arbol', '1'); }
    } catch (e) { html.classList.add('nv-entra'); }

    var reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Etapa de la temporada: 'envio' (hasta el 16), 'tienda' (17–24), 'fiestas' (25–6 ene).
    var etapa = (hoy.mes === 12 && hoy.dia <= LIMITE) || hoy.mes === 11 ? 'envio' : (hoy.mes === 12 && hoy.dia <= 24 ? 'tienda' : 'fiestas');

    function fechaHoover() {
        try {
            var p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', month: 'numeric', day: 'numeric' }).formatToParts(new Date());
            var r = {};
            p.forEach(function (x) { if (x.type === 'month') r.mes = Number(x.value); if (x.type === 'day') r.dia = Number(x.value); });
            if (r.mes && r.dia) return r;
        } catch (e) { /* navegador viejo */ }
        var d = new Date();
        return { mes: d.getMonth() + 1, dia: d.getDate() };
    }
    function T(es, en) { return (window.EST_LANG || 'en') === 'es' ? es : en; }
    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    var ESTRELLA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5c.5 5.2 2.3 8 7.5 10.5-5.2 2.5-7 5.3-7.5 10.5-.5-5.2-2.3-8-7.5-10.5C9.7 9.5 11.5 6.7 12 1.5z" fill="currentColor"/></svg>';
    var REGALO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';

    document.addEventListener('DOMContentLoaded', function () {
        var hero = document.querySelector('.hero');
        // Solo la portada (con "reducir movimiento" la portada quita su video,
        // pero el contenedor .hero-media siempre está).
        if (!hero || !hero.querySelector('.hero-media')) return;
        portada(hero);
        guia(hero);
    });

    /* ---------- Portada: ceja, aviso y nieve ---------- */
    function portada(hero) {
        var h1 = hero.querySelector('h1'), ctas = hero.querySelector('.hero-ctas');
        if (h1) {
            var ceja = etapa === 'fiestas' ? T('Felices fiestas', 'Happy holidays') : T('Temporada de regalos', 'Gift season');
            h1.insertAdjacentHTML('afterbegin', '<span class="nv-ceja" aria-hidden="true">' + ESTRELLA + esc(ceja) + ESTRELLA + '</span>');
        }
        if (ctas && etapa !== 'fiestas') {
            var aviso = etapa === 'envio'
                ? T('Pide antes del <b>' + LIMITE + ' de diciembre</b> y llega antes de Navidad.', 'Order by <b>December ' + LIMITE + '</b> and it arrives before Christmas.')
                : T('¿Lo necesitas para Navidad? <b>Recógelo en la tienda</b> en Hoover.', 'Need it by Christmas? <b>Pick it up at our store</b> in Hoover.');
            ctas.insertAdjacentHTML('beforeend', '<p class="nv-aviso">' + REGALO + '<span>' + aviso + '</span></p>');
        }
        if (!reducido) nieve(hero);
    }

    function nieve(hero) {
        var c = document.createElement('canvas');
        c.className = 'nv-nieve';
        c.setAttribute('aria-hidden', 'true');
        hero.appendChild(c);
        var ctx = c.getContext('2d');
        if (!ctx) return;
        var dpr = Math.min(2, window.devicePixelRatio || 1), W = 0, H = 0, copos = [];
        function medir() {
            W = hero.clientWidth; H = hero.clientHeight;
            c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
            c.style.width = W + 'px'; c.style.height = H + 'px';
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        function copo(arriba) {
            var grande = Math.random() < .12;
            return {
                x: Math.random() * W, y: arriba ? -12 : Math.random() * H,
                r: grande ? 3 + Math.random() * 3.5 : .7 + Math.random() * 1.7,
                v: grande ? .18 + Math.random() * .2 : .3 + Math.random() * .55,
                f: Math.random() * 6.28, a: grande ? .16 + Math.random() * .14 : .4 + Math.random() * .5,
                oro: Math.random() < .38, grande: grande
            };
        }
        medir();
        var N = W < 700 ? 45 : 95;
        for (var i = 0; i < N; i++) copos.push(copo(false));
        var cambio = null;
        window.addEventListener('resize', function () { clearTimeout(cambio); cambio = setTimeout(medir, 120); });

        var visible = true, corriendo = false, antes = 0;
        function paso(t) {
            if (!visible) { corriendo = false; return; }
            var dt = antes ? Math.min(50, t - antes) / 16.7 : 1;
            antes = t;
            ctx.clearRect(0, 0, W, H);
            for (var i = 0; i < copos.length; i++) {
                var p = copos[i];
                p.y += p.v * dt; p.f += .012 * dt; p.x += Math.sin(p.f) * .35 * dt;
                if (p.y > H + 12) copos[i] = p = copo(true);
                var baja = Math.max(0, Math.min(1, (H - p.y) / (H * .3)));   // se desvanece al llegar abajo
                ctx.globalAlpha = p.a * baja;
                ctx.fillStyle = p.oro ? '#e6c77f' : '#ffffff';
                ctx.shadowBlur = p.grande ? 10 : 0;
                ctx.shadowColor = p.oro ? '#c8a24b' : '#ffffff';
                ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill();
            }
            requestAnimationFrame(paso);
        }
        function arrancar() { if (!corriendo && visible) { corriendo = true; antes = 0; requestAnimationFrame(paso); } }
        if ('IntersectionObserver' in window) {
            new IntersectionObserver(function (e) { visible = e[0].isIntersecting; arrancar(); }).observe(hero);
        }
        // La nieve aparece con un fundido cuando terminan de entrar las letras.
        var mostrar = function () { arrancar(); requestAnimationFrame(function () { c.classList.add('on'); }); };
        if (!hero.classList.contains('hero-espera')) { setTimeout(mostrar, 400); return; }
        var listo = false;
        var mo = new MutationObserver(function () {
            if (listo || hero.classList.contains('hero-espera')) return;
            listo = true; mo.disconnect(); setTimeout(mostrar, 500);
        });
        mo.observe(hero, { attributes: true, attributeFilter: ['class'] });
        setTimeout(function () { if (!listo) { listo = true; mo.disconnect(); mostrar(); } }, 7000);
    }

    /* ---------- Guía de regalos ---------- */
    var RANGOS = [
        { chico: ['Hasta', 'Up to'], grande: '$300', min: -1, max: 300, q: 'hasta=300' },
        { chico: ['De $300 a', '$300 to'], grande: '$600', min: 300, max: 600, q: 'desde=300&hasta=600' },
        { chico: ['Más de', 'Over'], grande: '$600', min: 600, max: Infinity, q: 'desde=600' }
    ];
    function guia(hero) {
        var marquee = hero.nextElementSibling && hero.nextElementSibling.classList.contains('marquee') ? hero.nextElementSibling : hero;
        var sec = document.createElement('section');
        sec.className = 'nv-guia';
        sec.setAttribute('aria-labelledby', 'nvGuiaTitulo');
        var pasos = etapa === 'envio' ? '<ol class="nv-envio">' +
            '<li style="--i:0"><b>' + T('Pides antes del ' + LIMITE + ' de dic.', 'Order by Dec. ' + LIMITE) + '</b><span>' + T('En línea o en la tienda', 'Online or in store') + '</span></li>' +
            '<li style="--i:1"><b>' + T('Lo revisamos y lo enviamos', 'We check it and ship it') + '</b><span>' + T('Con número de rastreo', 'With a tracking number') + '</span></li>' +
            '<li style="--i:2"><b>' + T('Llega antes del 24', 'It arrives before the 24th') + '</b><span>' + T('Envío a todo EE. UU. o recógelo en Hoover', 'Shipping anywhere in the U.S. or pick it up in Hoover') + '</span></li>' +
            '</ol>' : '';
        sec.innerHTML = '<div class="container nv-guia-in">' +
            '<span class="eyebrow nv-a" style="--i:0">' + T('Guía de regalos', 'Gift guide') + '</span>' +
            '<h2 id="nvGuiaTitulo" class="nv-a" style="--i:1">' + T('Un regalo para cada presupuesto.', 'A gift for every budget.') + '</h2>' +
            '<p class="nv-guia-sub nv-a" style="--i:2">' + T('Equipos originales, revisados en nuestro taller y con garantía de 30 días.', 'Genuine devices, checked in our shop, with a 30-day warranty.') + '</p>' +
            '<div class="nv-tiles">' + RANGOS.map(function (r, i) {
                return '<a class="nv-tile nv-a" style="--i:' + (3 + i) + '" href="/products?' + r.q + '">' +
                    '<div class="nv-fotos"></div>' +
                    '<div class="nv-tile-txt"><small>' + T(r.chico[0], r.chico[1]) + '</small><b>' + r.grande + '</b><span class="nv-cuantos">&nbsp;</span></div></a>';
            }).join('') + '</div>' + pasos + '</div>';
        marquee.insertAdjacentElement('afterend', sec);

        // Entra escalonada cuando se ve.
        if (reducido || !('IntersectionObserver' in window)) sec.classList.add('nv-visto');
        else {
            var io = new IntersectionObserver(function (es) {
                if (!es[0].isIntersecting) return;
                io.disconnect();
                sec.classList.add('nv-visto');
            }, { threshold: .18 });
            io.observe(sec);
        }

        // Equipos disponibles por precio (mismo cruce de inventario que la lista).
        Promise.all([
            fetch('/products').then(function (r) { return r.ok ? r.text() : ''; }),
            fetch('/api/stock').then(function (r) { return r.json(); }).catch(function () { return {}; })
        ]).then(function (res) {
            var doc = new DOMParser().parseFromString(res[0], 'text/html');
            var stock = {};
            ((res[1] && res[1].items) || []).forEach(function (i) {
                if (i.sku) stock[String(i.sku).trim().toLowerCase()] = i;
                if (i.name) stock[String(i.name).trim().toLowerCase()] = i;
            });
            var lista = Array.prototype.slice.call(doc.querySelectorAll('.pr-card')).filter(function (c) {
                if (c.getAttribute('data-vendido') === '1') return false;
                var s = stock[String(c.getAttribute('data-inv') || '').trim().toLowerCase()];
                return !(s && Number(s.stock) <= 0);
            }).map(function (c) {
                return { precio: Number(c.getAttribute('data-precio')), img: c.getAttribute('data-img'), orden: Number(c.getAttribute('data-orden')) };
            }).sort(function (a, b) { return a.orden - b.orden; });
            if (!lista.length) throw new Error('sin equipos');
            var tiles = sec.querySelectorAll('.nv-tile');
            RANGOS.forEach(function (r, i) {
                var en = lista.filter(function (p) { return p.precio > r.min && p.precio <= r.max; });
                var tile = tiles[i];
                if (!en.length) { tile.remove(); return; }
                var fotos = tile.querySelector('.nv-fotos');
                fotos.className = 'nv-fotos n' + Math.min(3, en.length);
                fotos.innerHTML = en.slice(0, 3).map(function (p, j) {
                    return '<img src="' + esc(p.img) + '" alt="" loading="lazy" decoding="async" style="--j:' + j + '">';
                }).join('');
                Array.prototype.forEach.call(fotos.querySelectorAll('img'), function (img) {
                    var ok = function () { img.classList.add('ok'); };
                    if (img.complete) ok(); else { img.addEventListener('load', ok); img.addEventListener('error', ok); }
                });
                var cuantos = tile.querySelector('.nv-cuantos');
                cuantos.textContent = en.length + ' ' + (en.length === 1 ? T('equipo', 'item') : T('equipos', 'items')) + ' →';
                cuantos.classList.add('ok');
            });
            sec.querySelector('.nv-tiles').classList.add('n' + sec.querySelectorAll('.nv-tile').length);
        }).catch(function () {
            // Sin catálogo: se quitan las tarjetas (con fundido) y quedan título y pasos.
            var t = sec.querySelector('.nv-tiles');
            if (!t) return;
            t.classList.add('nv-sale');
            setTimeout(function () { t.remove(); }, 400);
        });
    }
})();

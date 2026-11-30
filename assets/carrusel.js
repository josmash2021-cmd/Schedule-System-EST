/* ============================================================
   ElectronicST — Carrusel de productos de la portada (#carrusel)
   - Inventario del panel (/api/stock): lo agotado se oculta y con
     stock 1 la etiqueta dice "Queda 1" (mismo cruce que stock-sync.js:
     data-inv = SKU del panel, o por nombre).
   - La tarjeta del centro resalta (--k = distancia al centro, 0..1).
   - Avanza sola cada 5 s mientras se ve; se detiene para siempre en
     cuanto el cliente lo toca, arrastra, usa flechas o puntos.
   - Flechas, puntos, deslizar con el dedo y arrastrar con el mouse.
   ============================================================ */
(function () {
    'use strict';
    var raiz = document.getElementById('carrusel');
    if (!raiz) return;
    var track = raiz.querySelector('.pc-track');
    var puntos = raiz.querySelector('.pc-puntos');
    var LANG = window.EST_LANG || document.documentElement.lang || 'es';
    var reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var INTERVALO = 5000;

    var items = [];
    var actual = 0;

    function visibles() {
        return Array.prototype.filter.call(track.children, function (li) { return !li.hidden; });
    }
    function nombre(li) {
        var el = li.querySelector('.pc-name');
        if (!el) return '';
        return LANG === 'en' ? (el.getAttribute('data-en') || el.textContent) : el.textContent;
    }

    /* ---------- Tarjeta activa + punto activo ---------- */
    // Teléfono: las tarjetas se centran (y la del centro resalta).
    // Computadora: empiezan en el borde izquierdo del contenido (CSS).
    function alInicio() {
        return items.length && getComputedStyle(items[0]).scrollSnapAlign.indexOf('start') !== -1;
    }
    function bordeInicio() { return parseFloat(getComputedStyle(track).paddingLeft) || 0; }
    function alFinal() { return track.scrollLeft >= track.scrollWidth - track.clientWidth - 2; }
    var pendiente = false;
    function actualizar() {
        if (!items.length) return;
        raiz.classList.toggle('pc-sin-scroll', track.scrollWidth <= track.clientWidth + 2);
        var inicio = alInicio();
        var ref = inicio ? track.scrollLeft + bordeInicio() : track.scrollLeft + track.clientWidth / 2;
        var mejor = 0, dmin = Infinity;
        items.forEach(function (li, i) {
            var pos = inicio ? li.offsetLeft : li.offsetLeft + li.offsetWidth / 2;
            var d = Math.abs(pos - ref);
            if (d < dmin) { dmin = d; mejor = i; }
            li.style.setProperty('--k', Math.min(1, d / (li.offsetWidth || 1)).toFixed(3));
        });
        // En la computadora el final no deja llegar la última al borde: se marca la última.
        if (inicio && alFinal() && track.scrollLeft > 0) mejor = items.length - 1;
        if (mejor !== actual || !puntos.querySelector('.activo')) {
            actual = mejor;
            Array.prototype.forEach.call(puntos.children, function (b, i) {
                b.classList.toggle('activo', i === actual);
                b.setAttribute('aria-current', i === actual ? 'true' : 'false');
            });
        }
    }
    track.addEventListener('scroll', function () {
        if (pendiente) return;
        pendiente = true;
        requestAnimationFrame(function () { pendiente = false; actualizar(); });
    }, { passive: true });
    window.addEventListener('resize', function () { ir(actual, true); });

    function ir(i, inmediato) {
        if (!items.length) return;
        var li = items[(i + items.length) % items.length];
        var left = alInicio() ? li.offsetLeft - bordeInicio() : li.offsetLeft + li.offsetWidth / 2 - track.clientWidth / 2;
        track.scrollTo({ left: left, behavior: (inmediato || reducido) ? 'auto' : 'smooth' });
    }

    // Una tarjeta adelante (1) o atrás (-1). En la computadora la fila no deja
    // llegar las últimas tarjetas al borde, así que se mueve por ancho de tarjeta
    // y al final vuelve al principio (y al revés).
    function paso(dir) {
        if (!items.length) return;
        if (!alInicio()) return ir(actual + dir);
        var max = track.scrollWidth - track.clientWidth;
        var ancho = items[0].offsetWidth + (parseFloat(getComputedStyle(track).columnGap) || 0);
        var destino;
        if (dir > 0) destino = alFinal() ? 0 : Math.min(max, track.scrollLeft + ancho);
        else destino = track.scrollLeft <= 2 ? max : Math.max(0, track.scrollLeft - ancho);
        track.scrollTo({ left: destino, behavior: reducido ? 'auto' : 'smooth' });
    }

    function armarPuntos() {
        items = visibles();
        puntos.innerHTML = '';
        items.forEach(function (li, i) {
            li.style.setProperty('--i', i);
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'pc-dot';
            b.setAttribute('aria-label', (LANG === 'en' ? 'Show ' : 'Ver ') + nombre(li));
            b.innerHTML = '<span></span>';
            b.addEventListener('click', function () { parar(); ir(i); });
            puntos.appendChild(b);
        });
        actual = -1;
        actualizar();
    }

    /* ---------- Avanza solo ---------- */
    var timer = null, detenido = reducido, enVista = false, encima = false;
    function programar() {
        clearTimeout(timer);
        raiz.classList.remove('pc-corriendo');
        if (detenido || !enVista || encima || document.hidden || items.length < 2 || raiz.classList.contains('pc-sin-scroll')) return;
        void puntos.offsetWidth;                // reinicia la barrita del punto
        raiz.classList.add('pc-corriendo');
        timer = setTimeout(function () { paso(1); setTimeout(programar, 700); }, INTERVALO);
    }
    function parar() { detenido = true; programar(); }

    raiz.querySelector('.pc-prev').addEventListener('click', function () { parar(); paso(-1); });
    raiz.querySelector('.pc-next').addEventListener('click', function () { parar(); paso(1); });
    track.addEventListener('touchstart', parar, { passive: true });
    track.addEventListener('wheel', function (e) { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) parar(); }, { passive: true });
    track.addEventListener('focusin', parar);
    track.addEventListener('mouseenter', function () { encima = true; programar(); });
    track.addEventListener('mouseleave', function () { encima = false; programar(); });
    document.addEventListener('visibilitychange', programar);

    /* ---------- Arrastrar con el mouse (computadora) ---------- */
    var arrastre = null;
    track.addEventListener('pointerdown', function (e) {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        parar();
        arrastre = { x: e.clientX, left: track.scrollLeft, movido: false, id: e.pointerId };
    });
    track.addEventListener('pointermove', function (e) {
        if (!arrastre) return;
        var dx = e.clientX - arrastre.x;
        if (!arrastre.movido && Math.abs(dx) > 5) {
            arrastre.movido = true;
            track.classList.add('pc-arrastrando');
            // La captura se pide solo al moverse: si no, un clic simple ya no
            // llegaría al enlace de la tarjeta.
            try { track.setPointerCapture(arrastre.id); } catch (err) { /* nada */ }
        }
        if (arrastre.movido) track.scrollLeft = arrastre.left - dx;
    });
    function soltar() {
        if (!arrastre) return;
        var movido = arrastre.movido;
        arrastre = null;
        if (!movido) return;
        track.classList.remove('pc-arrastrando');
        actualizar();
        ir(actual);
        // El clic que llega al soltar no debe abrir la tarjeta.
        track.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); }, { capture: true, once: true });
    }
    track.addEventListener('pointerup', soltar);
    track.addEventListener('pointercancel', soltar);
    track.addEventListener('dragstart', function (e) { e.preventDefault(); });

    /* ---------- Entrada y vista ---------- */
    if ('IntersectionObserver' in window) {
        if (!reducido) raiz.classList.add('pc-listo');
        var entro = false;
        new IntersectionObserver(function (es) {
            es.forEach(function (en) {
                enVista = en.isIntersecting;
                if (enVista && !entro) {
                    entro = true;
                    raiz.classList.add('pc-in');
                    // Al terminar la entrada se quita la animación para que el
                    // efecto al pasar el mouse vuelva a funcionar.
                    setTimeout(function () { raiz.classList.remove('pc-listo', 'pc-in'); }, 900 + items.length * 90);
                }
                programar();
            });
        }, { threshold: 0.35 }).observe(raiz);
    } else {
        enVista = true;
    }

    /* ---------- Inventario ---------- */
    var HOT = LANG === 'en' ? '1 Left' : 'Queda 1';
    armarPuntos();
    ir(0, true);
    fetch('/api/stock')
        .then(function (r) { return r.json(); })
        .then(function (d) {
            var mapa = {};
            (d.items || []).forEach(function (it) {
                if (it.sku) mapa[String(it.sku).trim().toLowerCase()] = it;
                if (it.name) mapa[String(it.name).trim().toLowerCase()] = it;
            });
            var lis = Array.prototype.slice.call(track.children);
            var quedan = lis.filter(function (li) {
                var it = mapa[String(li.getAttribute('data-inv') || '').trim().toLowerCase()];
                return !(it && Number(it.stock) <= 0);
            });
            if (!quedan.length) return;            // todo agotado: se deja como está
            lis.forEach(function (li) {
                var it = mapa[String(li.getAttribute('data-inv') || '').trim().toLowerCase()];
                if (!it) return;
                if (Number(it.stock) <= 0) { li.hidden = true; return; }
                if (Number(it.stock) === 1) {
                    var b = li.querySelector('.pc-badge');
                    if (b) { b.textContent = HOT; b.className = 'pc-badge pc-badge-hot'; b.removeAttribute('data-en'); }
                }
            });
            armarPuntos();
            ir(0, true);
            programar();
        })
        .catch(function () { /* sin conexión: se ven todos */ });
})();

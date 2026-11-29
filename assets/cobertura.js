/* ============================================================
   ElectronicST — "Visítanos" de la portada (#visitanos)
   - Mapbox GL (Standard, noche a color, 3D) se descarga solo cuando
     el cliente se acerca a la sección (cada carga cuenta en Mapbox).
   - Entrada UNA sola vez: la cámara baja desde arriba, cae el punto
     dorado con una onda, sube la luz y aparece la dirección arriba.
     Después: ondas cada 3 s, chispas, la luz respira y la cámara gira
     muy despacio. Todo se pausa si la sección no se ve (no se reinicia).
   - "Abierto ahora / Cerrado" con la hora de Hoover (America/Chicago).
   - "Cómo llegar": Apple Maps en iPhone/iPad, Google Maps en lo demás.
   - Reducir movimiento: vista final quieta, sin animación.
   ============================================================ */
(function () {
    'use strict';
    var raiz = document.getElementById('visitanos');
    if (!raiz) return;

    var ES = (window.EST_LANG || document.documentElement.lang || 'en') === 'es';
    var T = function (es, en) { return ES ? es : en; };
    var reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var TIENDA = [-86.7996, 33.3809];
    var DIRECCION = '3659 Lorna Rd Suite 157, Hoover, AL 35216';
    var TOKEN = 'pk.eyJ1Ijoicm95YWxwdXJwbGVjb3JwIiwiYSI6ImNtdGwxcXptNzBtMHkyeW9rZGVrc2p1MnkifQ.RJxI_ihU92XRkJA5UWXY9A';
    var MAPBOX = 'https://api.mapbox.com/mapbox-gl-js/v3.9.4/mapbox-gl';

    /* ---------- Abierto / cerrado (lun–sáb 10 a.m.–3 p.m., hora de Hoover) ---------- */
    function estado() {
        var el = document.getElementById('cbEstado');
        if (!el) return;
        var dia, h;
        try {
            var p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', weekday: 'short', hour: 'numeric', hour12: false }).formatToParts(new Date());
            p.forEach(function (x) { if (x.type === 'weekday') dia = x.value; if (x.type === 'hour') h = Number(x.value) % 24; });
        } catch (err) { return; }
        if (dia !== 'Sun' && h >= 10 && h < 15) {
            el.innerHTML = '<span class="cb-abierto">● ' + T('Abierto ahora', 'Open now') + '</span> · ' + T('cierra a las 3 p.m.', 'closes at 3 p.m.');
            return;
        }
        var cuando;
        if (dia === 'Sun' || (dia === 'Sat' && h >= 15)) cuando = T('el lunes', 'Monday');
        else if (h < 10) cuando = T('hoy', 'today');
        else cuando = T('mañana', 'tomorrow');
        el.innerHTML = '<span class="cb-cerrado">● ' + T('Cerrado', 'Closed') + '</span> · ' + T('abre ' + cuando + ' a las 10 a.m.', 'opens ' + cuando + ' at 10 a.m.');
    }
    estado();
    setInterval(estado, 60 * 1000);

    /* ---------- Cómo llegar ---------- */
    var ruta = document.getElementById('cbRuta');
    var esApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (ruta && esApple) ruta.href = 'https://maps.apple.com/?daddr=' + encodeURIComponent(DIRECCION);

    /* ---------- Entrada de la tarjeta ---------- */
    Array.prototype.forEach.call(raiz.querySelectorAll('.cb-a'), function (el, i) { el.style.setProperty('--i', i); });
    var hayIO = 'IntersectionObserver' in window;
    if (hayIO && !reducido) raiz.classList.add('cb-listo');

    /* ---------- Mapa ---------- */
    var tel = function () { return window.innerWidth <= 700; };
    var mapa = null, listo = false, visible = false, t = 0, ultimo = null, raf = null;
    var piezas = {};

    function cargarMapbox(hecho) {
        if (window.mapboxgl) return hecho();
        var css = document.createElement('link');
        css.rel = 'stylesheet'; css.href = MAPBOX + '.css';
        document.head.appendChild(css);
        var js = document.createElement('script');
        js.src = MAPBOX + '.js';
        js.onload = hecho;
        js.onerror = function () { raiz.classList.add('cb-sin-mapa'); };
        document.head.appendChild(js);
    }

    function el(html, cls) { var d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; }
    var cl = function (x) { return Math.max(0, Math.min(1, x)); };
    var suave = function (x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
    var sale = function (x) { return 1 - Math.pow(1 - x, 3); };
    var rebote = function (x) { var c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

    // Cámara: alta y derecha sobre Hoover → baja e inclina en 2.8 s → gira despacio.
    var BAJADA = 2800, Z0 = 13.2, P1 = 60, B0 = 30, B1 = -28, GIRO = 2.6; // grados por segundo
    function zFinal() { return tel() ? 15.4 : 16; }

    function margen() {
        if (tel()) return { top: 190, bottom: 60, left: 0, right: 0 };
        var tarjeta = raiz.querySelector('.cb-tarjeta').getBoundingClientRect();
        var caja = raiz.getBoundingClientRect();
        return { top: 40, bottom: 0, right: 0, left: Math.max(0, Math.min(caja.width * .6, tarjeta.right - caja.left + 20)) };
    }

    // Todo depende del tiempo t (ms) de animación ya corrida; no se reinicia.
    function pintar(t) {
        var k = suave(cl(t / BAJADA));
        var z1 = zFinal();
        var bearing = t < BAJADA ? B0 + (B1 - B0) * k : B1 + (t - BAJADA) / 1000 * GIRO;
        mapa.jumpTo({ center: TIENDA, zoom: Z0 + (z1 - Z0) * k, pitch: P1 * k, bearing: bearing });

        var pt = cl((t - 2000) / 520);
        piezas.punto.style.transform = 'scale(' + (pt > 0 ? rebote(pt) : 0) + ')';
        var ch = cl((t - 2120) / 900);
        piezas.choque.style.opacity = ch > 0 && ch < 1 ? 1 - ch : 0;
        piezas.choque.style.transform = 'scale(' + (.1 + 1.25 * sale(ch)) + ')';

        var lz = sale(cl((t - 2300) / 900));
        var resp = t > 3200 ? .82 + .18 * Math.sin((t - 3200) / 1400 * Math.PI) : 1;
        piezas.rayo.style.height = (lz * (tel() ? 110 : 160)) + 'px';
        piezas.rayo.style.opacity = lz;
        piezas.brillo.style.height = (lz * (tel() ? 130 : 185)) + 'px';
        piezas.brillo.style.opacity = lz * resp;

        var d = sale(cl((t - 3000) / 700));
        piezas.dir.style.opacity = d;
        piezas.dir.style.transform = 'translate(-50%,' + (1 - d) * 10 + 'px)';

        Array.prototype.forEach.call(piezas.anillos, function (r, i) {
            var tt = t - 2800 - i * 1000;
            if (tt < 0) { r.style.opacity = 0; return; }
            var f = (tt / 3000) % 1;
            r.style.opacity = (1 - f) * .95;
            r.style.transform = 'scale(' + (.12 + .88 * f) + ')';
        });
        Array.prototype.forEach.call(piezas.chispas, function (c, i) {
            var tt = t - 3200 - i * 440;
            if (tt < 0) { c.style.opacity = 0; return; }
            var f = (tt / 2200) % 1;
            c.style.opacity = Math.sin(f * Math.PI) * .95;
            c.style.transform = 'translate(' + Math.sin(f * 6 + i) * 4 + 'px,' + (-f * 150) + 'px)';
        });
    }

    function paso(ahora) {
        raf = null;
        if (!visible || !listo) { ultimo = null; return; }
        if (ultimo !== null) t += Math.min(100, ahora - ultimo);   // si la pestaña se durmió, no salta
        ultimo = ahora;
        pintar(t);
        raf = requestAnimationFrame(paso);
    }
    function arrancar() {
        if (!listo) return;
        if (reducido) { pintar(4200); return; }                    // vista final, quieta
        if (visible && raf === null) raf = requestAnimationFrame(paso);
    }

    function crearMapa() {
        try {
            mapboxgl.accessToken = TOKEN;
            mapa = new mapboxgl.Map({
                container: 'cbMapa', style: 'mapbox://styles/mapbox/standard',
                config: { basemap: { lightPreset: 'night', showPointOfInterestLabels: false, showTransitLabels: false } },
                center: TIENDA, zoom: Z0, pitch: 0, bearing: B0,
                interactive: false, attributionControl: true, fadeDuration: 0
            });
        } catch (err) { raiz.classList.add('cb-sin-mapa'); return; }
        mapa.on('error', function () { /* teselas que fallan: el mapa sigue */ });

        var ondas = el('<b></b><b></b><b></b><s></s>', 'cb-ondas');
        var faro = el('<span class="cb-brillo"></span><span class="cb-rayo"></span><i></i><i></i><i></i><i></i><i></i><span class="cb-punto"></span>' +
            '<span class="cb-dir"><b>3659 Lorna Rd, Suite 157</b><small>Hoover, AL 35216</small></span>', 'cb-faro');
        piezas = {
            anillos: ondas.querySelectorAll('b'), choque: ondas.querySelector('s'),
            brillo: faro.querySelector('.cb-brillo'), rayo: faro.querySelector('.cb-rayo'),
            punto: faro.querySelector('.cb-punto'), chispas: faro.querySelectorAll('i'), dir: faro.querySelector('.cb-dir')
        };

        mapa.on('style.load', function () {
            mapa.jumpTo({ padding: margen() });
            new mapboxgl.Marker({ element: ondas, pitchAlignment: 'map', rotationAlignment: 'map' }).setLngLat(TIENDA).addTo(mapa);
            new mapboxgl.Marker({ element: faro, anchor: 'bottom', offset: [0, 8] }).setLngLat(TIENDA).addTo(mapa);
            pintar(0);
        });
        mapa.once('idle', function () { listo = true; arrancar(); });
        window.addEventListener('resize', function () {
            if (!mapa) return;
            mapa.jumpTo({ padding: margen() });
            if (!raf && listo) pintar(reducido ? 4200 : t);
        });
    }

    if (!hayIO) {
        raiz.classList.add('cb-in');
        visible = true;
        cargarMapbox(crearMapa);
        return;
    }
    // Se descarga el mapa al acercarse (600 px antes de llegar).
    var cerca = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        cerca.disconnect();
        cargarMapbox(crearMapa);
    }, { rootMargin: '600px 0px' });
    cerca.observe(raiz);
    // La animación corre solo mientras la sección se ve.
    new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible) { raiz.classList.add('cb-in'); arrancar(); }
    }, { threshold: 0.35 }).observe(raiz);
})();

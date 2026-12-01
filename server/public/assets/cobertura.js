/* ============================================================
   ElectronicST — "Visítanos" de la portada (#visitanos)
   Mapa de Mapbox EN VIVO (nítido en cualquier pantalla) pero liviano
   (2026-11-29, tras "se traba", "se ve pixelado" y "quiero que gire"):
   - Estilo clásico dark-v11 con colores de noche (azul marino, parques
     verdes, agua azul, calles claras) y edificios 3D sencillos, en vez
     del estilo Standard (luces, sombras y modelos 3D: congelaba ~2.6 s
     al armarse y giraba a 19 cuadros/s). Medido con tarjeta de video
     Intel Iris Plus: armado ~0.25 s, girando la página va a ~58 cuadros/s.
   - El mapa se ARMA y APARECE (fundido) cuando el cliente llega a la
     sección, no antes; solo el archivo de Mapbox se baja un poco antes.
   - Entrada una vez: la cámara baja e inclina (3 s); cae el punto, sube
     la luz dorada y aparece la dirección (animaciones CSS). Después gira
     despacio (4°/s), redibujando el mapa a 30 por segundo. Fuera de
     pantalla se pausa; al volver sigue donde iba (no se reinicia).
   - Reducir movimiento: aparece en la vista final, quieta, sin giro.
   - "Abierto ahora / Cerrado" con la hora de Hoover (America/Chicago).
   - "Cómo llegar": Apple Maps en iPhone/iPad, Google Maps en lo demás.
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
    var cajaMapa = document.getElementById('cbMapa');
    var tel = function () { return window.innerWidth <= 700; };
    var mapa = null, jsListo = false, llego = false, visible = false, girando = false, rafGiro = null;
    var Z0 = 13.2, P1 = 60, B0 = 30, B1 = -28, BAJADA = 3000, GIRO = 4;   // grados por segundo
    var bearing = B1, velocidad = 0;
    function zFinal() { return tel() ? 15.4 : 16; }
    function margen() {
        if (tel()) return { top: 190, bottom: 60, left: 0, right: 0 };
        var tarjeta = raiz.querySelector('.cb-tarjeta').getBoundingClientRect();
        var caja = raiz.getBoundingClientRect();
        return { top: 40, bottom: 0, right: 0, left: Math.max(0, Math.min(caja.width * .6, tarjeta.right - caja.left + 20)) };
    }
    var suave = function (x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
    // Si el mapa no carga: una foto del mapa (solo se descarga en ese caso).
    function sinMapa() {
        if (raiz.classList.contains('cb-sin-mapa')) return;
        raiz.classList.add('cb-sin-mapa');
        var img = document.createElement('img');
        img.className = 'cb-final'; img.alt = ''; img.decoding = 'async';
        img.src = '/assets/img/visitanos/final-' + (tel() ? 'tel' : 'pc') + '.jpg';
        cajaMapa.parentNode.insertBefore(img, cajaMapa);
    }

    function cargarMapbox() {
        if (window.mapboxgl) { jsListo = true; return crear(); }
        var css = document.createElement('link');
        css.rel = 'stylesheet'; css.href = MAPBOX + '.css';
        document.head.appendChild(css);
        var js = document.createElement('script');
        js.src = MAPBOX + '.js'; js.async = true;
        js.onload = function () { jsListo = true; crear(); };
        js.onerror = sinMapa;
        document.head.appendChild(js);
    }

    // Colores de noche sobre el estilo oscuro clásico y sin nombres de negocios.
    function colorear() {
        mapa.getStyle().layers.forEach(function (l) {
            var id = l.id;
            try {
                if (/poi|transit|airport|ferry/.test(id) && l.type === 'symbol') { mapa.setLayoutProperty(id, 'visibility', 'none'); return; }
                if (l.type === 'background') mapa.setPaintProperty(id, 'background-color', '#1b2134');
                else if (l.type === 'fill' && /water/.test(id)) mapa.setPaintProperty(id, 'fill-color', '#173452');
                else if (l.type === 'fill' && /(landuse|national-park|landcover|park)/.test(id)) {
                    mapa.setPaintProperty(id, 'fill-color', ['match', ['get', 'class'], ['park', 'pitch', 'grass', 'wood', 'scrub', 'cemetery', 'golf_course', 'national_park', 'agriculture'], '#1f3d2d', '#1d2438']);
                    mapa.setPaintProperty(id, 'fill-opacity', 1);
                } else if (l.type === 'line' && /^(road|bridge|tunnel)/.test(id) && !/(case|casing|shield)/.test(id)) {
                    mapa.setPaintProperty(id, 'line-color', /(motorway|trunk)/.test(id) ? '#7f8bb8' : (/(primary|secondary)/.test(id) ? '#5d6892' : '#434d72'));
                } else if (l.type === 'line' && /(case|casing)/.test(id)) mapa.setPaintProperty(id, 'line-color', '#141927');
                else if (l.type === 'symbol' && l.layout && l.layout['text-field']) {
                    mapa.setPaintProperty(id, 'text-color', /road/.test(id) ? '#9aa3c4' : '#c9cfe4');
                    mapa.setPaintProperty(id, 'text-halo-color', '#141927');
                }
            } catch (err) { /* capa sin esa propiedad */ }
        });
        var etiqueta = (mapa.getStyle().layers.filter(function (l) { return l.type === 'symbol'; })[0] || {}).id;
        try {
            mapa.addLayer({ id: 'cb-edificios', type: 'fill-extrusion', source: 'composite', 'source-layer': 'building', minzoom: 14,
                paint: { 'fill-extrusion-color': '#2c3453', 'fill-extrusion-height': ['coalesce', ['get', 'height'], 6], 'fill-extrusion-base': ['coalesce', ['get', 'min_height'], 0], 'fill-extrusion-opacity': .92 } }, etiqueta);
        } catch (err) { /* sin edificios: el mapa sigue */ }
    }

    // Se arma solo cuando el cliente llegó y el archivo de Mapbox ya está.
    function crear() {
        if (mapa || !llego || !jsListo) return;
        var final = reducido;
        try {
            mapboxgl.accessToken = TOKEN;
            mapa = new mapboxgl.Map({
                container: cajaMapa, style: 'mapbox://styles/mapbox/dark-v11',
                center: TIENDA, zoom: final ? zFinal() : Z0, pitch: final ? P1 : 0, bearing: final ? B1 : B0,
                interactive: false, attributionControl: true, fadeDuration: 0
            });
        } catch (err) { return sinMapa(); }
        mapa.on('error', function () { /* teselas que fallan: el mapa sigue */ });

        var ondas = document.createElement('div');
        ondas.className = 'cb-ondas';
        ondas.innerHTML = '<b></b><b></b><b></b><s></s>';
        var faro = document.createElement('div');
        faro.className = 'cb-faro';
        faro.innerHTML = '<span class="cb-brillo"></span><span class="cb-rayo"></span><i></i><i></i><i></i><i></i><i></i><span class="cb-punto"></span>' +
            '<span class="cb-dir"><b>3659 Lorna Rd, Suite 157</b><small>Hoover, AL 35216</small></span>';

        mapa.on('style.load', function () {
            colorear();
            mapa.jumpTo({ padding: margen() });
            new mapboxgl.Marker({ element: ondas, pitchAlignment: 'map', rotationAlignment: 'map' }).setLngLat(TIENDA).addTo(mapa);
            new mapboxgl.Marker({ element: faro, anchor: 'bottom', offset: [0, 8] }).setLngLat(TIENDA).addTo(mapa);
        });
        mapa.once('idle', function () {
            raiz.classList.add('cb-mapa-listo');          // aparece con un fundido
            if (final) { raiz.classList.add('cb-quieto'); return; }
            raiz.classList.add('cb-anim');
            bajar();
        });
        // OJO (2026-11-30, "en el teléfono al seguir el scroll se detiene la
        // cámara"): al hacer scroll en el teléfono la barra del navegador se
        // esconde/aparece y eso dispara 'resize' SOLO de alto. Antes eso hacía
        // jumpTo(), que para en seco la bajada de la cámara (quedaba lejos y
        // casi plana). Ahora solo cuenta un cambio de ANCHO (girar el teléfono,
        // ventana de PC) y nunca interrumpe la bajada: espera a que termine.
        var cambio = null, anchoAntes = window.innerWidth;
        window.addEventListener('resize', function () {
            if (window.innerWidth === anchoAntes) return;
            anchoAntes = window.innerWidth;
            clearTimeout(cambio);
            cambio = setTimeout(function () {
                if (!mapa) return;
                if (bajando) { margenPendiente = true; return; }
                mapa.jumpTo({ padding: margen() });
            }, 150);
        });
    }

    // La cámara en el punto x (0 a 1) de la bajada. Zoom e inclinación siguen
    // la curva suave y se asientan; el giro empieza quieto y termina girando a
    // la velocidad del giro lento, en el mismo sentido, así la cámara nunca se
    // detiene ni da la vuelta al acomodarse (dueño, 2026-12-01: "cuando se está
    // acomodando la cámara se pone un segundo lento": antes la bajada frenaba
    // hasta parar y el giro arrancaba de cero hacia el otro lado).
    function enLaBajada(x) {
        var e = suave(x);
        var k = GIRO * BAJADA / 1000 / (B0 - B1);           // pendiente final del giro
        var g = -2 * x * x * x + 3 * x * x + k * (x * x * x - x * x);
        return { center: TIENDA, zoom: Z0 + (zFinal() - Z0) * e, pitch: P1 * e, bearing: B0 + (B1 - B0) * g };
    }

    // Bajada de la cámara cuadro por cuadro (nadie la puede parar a medias:
    // un cambio de tamaño espera a que termine, ver 'resize'). Al llegar sigue
    // el giro lento sin pausa.
    var bajando = false, margenPendiente = false;
    function bajar() {
        bajando = true;
        var inicio = null;
        requestAnimationFrame(function paso(ts) {
            if (inicio === null) inicio = ts;
            var x = Math.min(1, (ts - inicio) / BAJADA);
            mapa.jumpTo(enLaBajada(x));
            if (x < 1) { requestAnimationFrame(paso); return; }
            bajando = false;
            if (margenPendiente) { margenPendiente = false; mapa.jumpTo({ padding: margen() }); }
            bearing = mapa.getBearing();
            velocidad = GIRO;                                // ya viene girando: sin arrancar de cero
            girando = true;
            arrancarGiro();
        });
    }

    // Giro lento (en el sentido de la bajada): redibuja el mapa a 30 por
    // segundo. Al volver de estar fuera de pantalla sigue donde iba.
    function arrancarGiro() {
        if (!girando || !visible || rafGiro !== null) return;
        var ultimo = null, ultimoDibujo = 0;
        rafGiro = requestAnimationFrame(function paso(ts) {
            if (!visible) { rafGiro = null; return; }
            if (ultimo !== null) {
                var dt = Math.min(100, ts - ultimo);
                velocidad = Math.min(GIRO, velocidad + GIRO * dt / 1500);
                bearing -= velocidad * dt / 1000;
            }
            ultimo = ts;
            if (ts - ultimoDibujo >= 31) { ultimoDibujo = ts; mapa.setBearing(bearing); }
            rafGiro = requestAnimationFrame(paso);
        });
    }

    if (!hayIO) { raiz.classList.add('cb-in'); llego = true; visible = true; cargarMapbox(); return; }
    // El archivo de Mapbox se baja un poco antes (en un rato libre) para no hacer esperar.
    var cerca = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        cerca.disconnect();
        var bajar = function () { cargarMapbox(); };
        if ('requestIdleCallback' in window) requestIdleCallback(bajar, { timeout: 2000 }); else setTimeout(bajar, 300);
    }, { rootMargin: '1200px 0px' });
    cerca.observe(raiz);
    // El mapa se arma y aparece cuando el cliente llega (60 % del mapa a la vista).
    var llegada = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        llegada.disconnect();
        llego = true;
        crear();
    }, { threshold: 0.6 });
    llegada.observe(cajaMapa);
    // Tarjeta al verse; giro y animaciones se pausan fuera de pantalla.
    new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        raiz.classList.toggle('cb-fuera', !visible);
        if (visible) { raiz.classList.add('cb-in'); arrancarGiro(); }
    }, { threshold: 0.15 }).observe(raiz);
})();

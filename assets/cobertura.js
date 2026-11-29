/* ============================================================
   ElectronicST — "Visítanos" de la portada (#visitanos)
   RENDIMIENTO (2026-11-29): el dueño reportó que la página se trababa.
   El mapa 3D en vivo de Mapbox congelaba la página 5–6 s al cargar y
   la tenía al 100 % de CPU mientras giraba. Como el mapa es solo
   decorativo (no se toca), ahora es un VIDEO grabado del mismo mapa
   (Mapbox Standard, noche a color) con la animación incluida:
     1) visitanos-entrada-*.mp4 (5 s, una sola vez): la cámara baja,
        cae el punto dorado, sube la luz y aparece la dirección.
     2) visitanos-bucle-*.mp4 (6 s, en bucle sin salto): ondas,
        chispas y la luz que respira; su primer cuadro = el último de 1.
   El video lo decodifica la tarjeta de video: 60 cuadros por segundo
   sin trabajo del procesador. Variantes "pc" (1920×720) y "tel"
   (780×760, mapa de 380 px de alto en ≤700 px).
   - Se descarga al acercarse (800 px antes).
   - Fuera de pantalla se pausa; al volver sigue donde iba (no reinicia).
   - Ahorro de datos, reducir movimiento o autoplay bloqueado (iPhone
     en modo de bajo consumo): se queda la imagen final quieta.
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
    var ahorro = !!(navigator.connection && navigator.connection.saveData);
    var DIRECCION = '3659 Lorna Rd Suite 157, Hoover, AL 35216';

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

    /* ---------- Video del mapa ---------- */
    var entrada = raiz.querySelector('.cb-entrada');
    var bucle = raiz.querySelector('.cb-bucle');
    var usarVideo = !!(entrada && bucle && hayIO && !reducido && !ahorro && entrada.canPlayType && entrada.canPlayType('video/mp4'));
    var cargado = false, visible = false, fase = 'espera';     // espera → entrada → bucle
    var tamano = function () { return window.matchMedia('(max-width: 700px)').matches ? 'tel' : 'pc'; };

    function sinVideo() {
        fase = 'quieto';
        raiz.classList.remove('cb-video');
        try { entrada.pause(); bucle.pause(); } catch (err) { /* nada */ }
    }
    function cargar() {
        if (cargado) return;
        cargado = true;
        var t = tamano();
        entrada.poster = '/assets/img/visitanos/inicio-' + t + '.jpg';
        entrada.src = '/assets/video/visitanos-entrada-' + t + '.mp4';
        bucle.src = '/assets/video/visitanos-bucle-' + t + '.mp4';
        entrada.preload = 'auto';
        bucle.preload = 'auto';
        entrada.addEventListener('loadeddata', function () { raiz.classList.add('cb-video-listo'); });
        entrada.addEventListener('error', sinVideo);
        bucle.addEventListener('error', sinVideo);
        entrada.load(); bucle.load();
    }
    function reproducir(v) {
        var pr = v.play();
        if (pr && pr.catch) pr.catch(function () { if (v.paused) sinVideo(); });   // autoplay bloqueado
    }
    function seguir() {
        if (!usarVideo || !cargado || !visible) return;
        if (fase === 'espera') { fase = 'entrada'; reproducir(entrada); }
        else if (fase === 'entrada') reproducir(entrada);
        else if (fase === 'bucle') reproducir(bucle);
    }
    if (usarVideo) {
        raiz.classList.add('cb-video');
        // Al terminar la entrada, el bucle (cuyo primer cuadro es el último de la
        // entrada) aparece encima en cuanto empieza a moverse: no se nota el cambio.
        entrada.addEventListener('ended', function () {
            fase = 'bucle';
            bucle.currentTime = 0;
            reproducir(bucle);
        });
        bucle.addEventListener('playing', function () { if (fase === 'bucle') raiz.classList.add('cb-en-bucle'); });
    }

    if (!hayIO) { raiz.classList.add('cb-in'); return; }
    // Se descarga al acercarse.
    var cerca = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        cerca.disconnect();
        if (usarVideo) { cargar(); seguir(); }
    }, { rootMargin: '800px 0px' });
    cerca.observe(raiz);
    // Corre solo mientras se ve; fuera de pantalla se pausa y luego sigue.
    new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible) { raiz.classList.add('cb-in'); seguir(); }
        else if (usarVideo) { entrada.pause(); bucle.pause(); }
    }, { threshold: 0.35 }).observe(raiz);
})();

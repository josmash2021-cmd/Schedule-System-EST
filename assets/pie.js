/* ============================================================
   ElectronicST — Footer de todas las páginas (assets/pie.css)
   - "● Abierto ahora" / "● Cerrado" en vivo con la hora de Hoover
     (America/Chicago): lun–sáb 10 a.m.–3 p.m., mismo horario que
     "Visítanos" (assets/cobertura.js).
   - El año del © sale solo.
   - La dirección abre Apple Maps en iPhone/iPad y Google Maps en lo demás.
   - Entrada animada la primera vez que el footer aparece en pantalla.
   ============================================================ */
(function () {
    'use strict';
    var pie = document.querySelector('footer.pie');
    if (!pie) return;
    var EN = (window.EST_LANG || document.documentElement.lang || 'es') === 'en';
    var T = function (es, en) { return EN ? en : es; };

    /* ---------- Abierto / cerrado ---------- */
    var estado = pie.querySelector('.pie-estado');
    function horaHoover() {
        var dia = '', h = 0, anio = '';
        var p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', weekday: 'short', hour: 'numeric', hour12: false, year: 'numeric' }).formatToParts(new Date());
        p.forEach(function (x) {
            if (x.type === 'weekday') dia = x.value;
            if (x.type === 'hour') h = Number(x.value) % 24;
            if (x.type === 'year') anio = x.value;
        });
        return { dia: dia, h: h, anio: anio };
    }
    function pintar() {
        var t;
        try { t = horaHoover(); } catch (err) { return; }
        if (estado) {
            var abierto = t.dia !== 'Sun' && t.h >= 10 && t.h < 15;
            estado.innerHTML = ' · <span class="' + (abierto ? 'pie-ab' : 'pie-ce') + '">● ' +
                (abierto ? T('Abierto ahora', 'Open now') : T('Cerrado', 'Closed')) + '</span>';
            estado.hidden = false;
        }
        var a = pie.querySelector('.pie-anio');
        if (a && t.anio) a.textContent = t.anio;
    }
    pintar();
    setInterval(pintar, 60 * 1000);

    /* ---------- Cómo llegar: Apple Maps en iOS ---------- */
    var dir = pie.querySelector('.pie-dir');
    var esIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (dir && esIOS) dir.href = 'https://maps.apple.com/?q=' + encodeURIComponent('3659 Lorna Rd Suite 157, Hoover, AL 35216');

    /* ---------- Entrada ---------- */
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    pie.classList.add('pie-anim');
    var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
            if (!e.isIntersecting) return;
            pie.classList.add('pie-visto');
            io.disconnect();
        });
    }, { threshold: 0.12 });
    io.observe(pie);
})();

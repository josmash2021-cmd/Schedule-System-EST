/* ============================================================
   ElectronicST — Chat inteligente 24/7 (botón flotante)
   El botón circular abre un chat con la IA de la tienda (Ángela / Alex):
   responde precios del catálogo, reparaciones, horario y dirección, y
   agenda citas reales. Habla en el idioma del cliente.
   Servidor: /api/chat (server/web-chat/router.js) — POST /mensaje deja el
   turno "pensando" y GET /respuesta (long-poll) trae la respuesta.
   La conversación se guarda en localStorage (24 h): sigue al cambiar de
   página y retoma una respuesta que estaba en camino.
   Abajo siempre quedan WhatsApp y Llamar para hablar con una persona.
   Sin dependencias; estilos autocontenidos (lo cargan páginas sin
   site-v3.css: privacy, terms, book-appointment).
   ============================================================ */
(function () {
    'use strict';
    if (document.querySelector('.chat-widget')) return;

    var ORO = '#c8a24b';
    var css = '' +
    '.chat-widget{position:fixed;right:22px;bottom:22px;z-index:120;font-family:inherit}' +
    '.chat-widget *{box-sizing:border-box}' +
    '.chat-fab{font:inherit;position:relative;width:58px;height:58px;border-radius:50%;cursor:pointer;background:#fff;border:1px solid rgba(255,255,255,.9);color:#0a0a0c;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;box-shadow:0 14px 34px rgba(0,0,0,.55);transition:transform .25s,box-shadow .25s}' +
    '.chat-fab:hover{transform:translateY(-3px);box-shadow:0 20px 44px rgba(0,0,0,.65)}' +
    '.chat-fab svg{width:22px;height:22px}' +
    '.chat-fab-247{font-size:8.5px;font-weight:800;letter-spacing:.1em}' +
    '.chat-fab-dot{position:absolute;top:2px;right:2px;width:12px;height:12px;border-radius:50%;background:#22c55e;border:2px solid #fff;animation:chatDotPulse 1.8s ease-out infinite}' +
    '.chat-fab-nuevo{position:absolute;top:-4px;left:-4px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:' + ORO + ';color:#0a0a0c;font-size:11px;font-weight:800;line-height:20px;text-align:center;box-shadow:0 4px 10px rgba(0,0,0,.4)}' +
    '@keyframes chatDotPulse{0%{box-shadow:0 0 0 0 rgba(34,197,94,.55)}70%{box-shadow:0 0 0 9px rgba(34,197,94,0)}100%{box-shadow:0 0 0 0 rgba(34,197,94,0)}}' +
    /* Saludo (opción 4 del dueño): globito blanco arriba del botón, una vez por visita */
    '.chat-saludo{position:absolute;right:0;bottom:72px;width:240px;max-width:calc(100vw - 32px);background:#fff;color:#111113;border-radius:18px 18px 5px 18px;box-shadow:0 14px 34px rgba(0,0,0,.5);transform-origin:100% 100%;animation:chatSaludo .5s cubic-bezier(.34,1.56,.64,1)}' +
    '.chat-saludo[hidden]{display:none}' +
    '.chat-saludo-txt{display:block;width:100%;background:none;border:0;margin:0;padding:12px 36px 12px 14px;font:inherit;font-size:14.5px;line-height:1.4;color:inherit;text-align:left;cursor:pointer;border-radius:inherit}' +
    '.chat-saludo-x{position:absolute;top:4px;right:4px;width:30px;height:30px;border:0;background:none;color:#8a8a92;font:inherit;font-size:19px;line-height:1;cursor:pointer;border-radius:50%;padding:0}' +
    '.chat-saludo-x:hover{color:#111113;background:#f0f0f2}' +
    '.chat-saludo.saliendo{animation:chatSaludoSale .25s ease-in forwards}' +
    '@keyframes chatSaludo{from{opacity:0;transform:scale(.6) translateY(10px)}to{opacity:1;transform:none}}' +
    '@keyframes chatSaludoSale{to{opacity:0;transform:scale(.85) translateY(6px)}}' +

    '.chat-panel{position:absolute;right:0;bottom:72px;width:380px;max-width:calc(100vw - 44px);height:min(600px,calc(100vh - 120px));display:flex;flex-direction:column;background:var(--panel,#17181d);border:1px solid var(--line,rgba(255,255,255,.1));border-radius:22px;overflow:hidden;box-shadow:0 30px 70px rgba(0,0,0,.6);transform-origin:bottom right;animation:chatPanelIn .34s cubic-bezier(.22,1.2,.36,1);color:var(--text,#f2f3f5)}' +
    '.chat-panel[hidden]{display:none}' +
    '@keyframes chatPanelIn{from{opacity:0;transform:translateY(14px) scale(.92)}to{opacity:1;transform:none}}' +
    '.chat-panel.closing{animation:chatPanelOut .22s cubic-bezier(.5,0,.75,0) forwards}' +
    '@keyframes chatPanelOut{from{opacity:1;transform:none}to{opacity:0;transform:translateY(12px) scale(.94)}}' +

    '.chat-head{flex:none;display:flex;align-items:center;gap:11px;padding:14px 12px 13px 16px;border-bottom:1px solid var(--line,rgba(255,255,255,.1))}' +
    '.chat-avatar{flex:none;width:38px;height:38px;border-radius:50%;background:#0a0a0c;border:1px solid rgba(200,162,75,.55);display:flex;align-items:center;justify-content:center;color:' + ORO + '}' +
    '.chat-avatar svg{width:19px;height:19px}' +
    '.chat-title{flex:1;min-width:0}' +
    '.chat-title strong{display:block;font-size:15px;line-height:1.2}' +
    '.chat-title span{display:flex;align-items:center;gap:6px;color:var(--muted,#9aa0a8);font-size:12px;margin-top:3px}' +
    '.chat-online{width:8px;height:8px;border-radius:50%;background:#22c55e;display:inline-block;flex:none}' +
    '.chat-icono{flex:none;width:34px;height:34px;display:flex;align-items:center;justify-content:center;background:none;border:none;color:var(--muted,#9aa0a8);cursor:pointer;border-radius:10px;padding:0}' +
    '.chat-icono:hover{color:#fff;background:rgba(255,255,255,.08)}' +
    '.chat-icono svg{width:18px;height:18px}' +

    '.chat-cuerpo{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:16px 14px 8px;display:flex;flex-direction:column;gap:14px;scrollbar-width:thin}' +
    '.chat-burbuja{max-width:86%;padding:10px 13px;font-size:14px;line-height:1.5;overflow-wrap:anywhere;white-space:normal;animation:chatBurbuja .5s cubic-bezier(.22,1,.36,1)}' +
    '@keyframes chatBurbuja{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}' +
    /* Diseño 3 (decisión del dueño, 2026-11-29): lo de Ángela va suelto, sin
       burbuja, con el logo de la tienda al lado; solo el cliente lleva burbuja. */
    '.chat-bot{align-self:flex-start;position:relative;max-width:100%;padding:2px 0 0 38px;background:none;border:0}' +
    '.chat-bot::before,.chat-escribiendo::before{content:"";position:absolute;left:0;top:0;width:28px;height:28px;border-radius:50%;background:#000 url(/assets/img/chat-avatar.jpg) center/cover no-repeat;box-shadow:0 0 0 1px rgba(200,162,75,.55)}' +
    '.chat-yo{align-self:flex-end;background:#26262b;color:var(--text,#f2f3f5);border-radius:20px;padding:9px 15px}' +
    '.chat-err{align-self:flex-start;color:var(--muted,#9aa0a8);background:transparent;border:1px dashed rgba(255,255,255,.18);border-radius:14px;font-size:13px}' +
    '.chat-burbuja a{color:' + ORO + ';text-decoration:underline;text-underline-offset:2px}' +
    '.chat-yo a{color:inherit}' +
    '.chat-burbuja b{font-weight:700}' +
    '.chat-con-fotos{width:min(100%,328px)}' +
    '.chat-fotos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:9px}' +
    '.chat-fotos:first-child{margin-top:0}' +
    '.chat-fotos a{display:block;aspect-ratio:1;border-radius:12px;overflow:hidden;background:#fff;border:1px solid var(--line,rgba(255,255,255,.1))}' +
    '.chat-fotos img{width:100%;height:100%;object-fit:cover;display:block}' +
    '.chat-escribiendo{align-self:flex-start;position:relative;display:flex;gap:4px;min-height:28px;padding:11px 0 0 38px}' +
    '.chat-escribiendo i{width:7px;height:7px;border-radius:50%;background:' + ORO + ';animation:chatPunto 1.2s infinite ease-in-out}' +
    '.chat-escribiendo i:nth-child(2){animation-delay:.15s}.chat-escribiendo i:nth-child(3){animation-delay:.3s}' +
    '@keyframes chatPunto{0%,60%,100%{opacity:.35;transform:none}30%{opacity:1;transform:translateY(-3px)}}' +

    '.chat-sugerencias{display:flex;flex-wrap:wrap;gap:7px;margin-top:4px}' +
    '.chat-sug{border:1px solid rgba(200,162,75,.45);background:transparent;color:var(--text,#f2f3f5);border-radius:999px;padding:7px 12px;font:inherit;font-size:13px;cursor:pointer;text-align:left;transition:background .2s,border-color .2s}' +
    '.chat-sug:hover{background:rgba(200,162,75,.12);border-color:' + ORO + '}' +

    '.chat-escribir{flex:none;display:flex;align-items:flex-end;gap:8px;padding:10px 12px 8px;border-top:1px solid var(--line,rgba(255,255,255,.1))}' +
    '.chat-texto{flex:1;min-width:0;resize:none;max-height:120px;min-height:42px;padding:10px 14px;border-radius:21px;border:1px solid var(--line,rgba(255,255,255,.14));background:rgba(255,255,255,.05);color:var(--text,#f2f3f5);font:inherit;font-size:14.5px;line-height:1.4;outline:none}' +
    '.chat-texto:focus{border-color:rgba(200,162,75,.7)}' +
    '.chat-texto::placeholder{color:var(--muted,#9aa0a8)}' +
    '.chat-enviar{flex:none;width:42px;height:42px;border-radius:50%;border:none;background:#fff;color:#0a0a0c;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:transform .2s,opacity .2s}' +
    '.chat-enviar:hover{transform:translateY(-1px)}' +
    '.chat-enviar:disabled{opacity:.35;cursor:default;transform:none}' +
    '.chat-enviar svg{width:18px;height:18px}' +
    '.chat-pie{flex:none;padding:2px 14px 12px;font-size:11.5px;color:var(--muted,#9aa0a8);text-align:center;line-height:1.5}' +
    '.chat-pie a{color:var(--text,#f2f3f5);text-decoration:none;font-weight:600;white-space:nowrap}' +
    '.chat-pie a:hover{color:' + ORO + '}' +

    '@media (max-width:720px){' +
        '.chat-widget{right:16px;bottom:16px}.chat-fab{width:54px;height:54px}.chat-saludo{bottom:66px}' +
        '.chat-panel{position:fixed;left:8px;right:8px;top:max(8px,env(safe-area-inset-top));bottom:max(8px,env(safe-area-inset-bottom));width:auto;max-width:none;height:auto;border-radius:20px;transform-origin:bottom center}' +
        '.chat-widget.chat-abierto .chat-fab{display:none}' +
        '.chat-texto{font-size:16px}' +   /* 16px: iOS no hace zoom al escribir */
    '}' +
    '@media (prefers-reduced-motion:reduce){.chat-fab-dot,.chat-panel,.chat-burbuja,.chat-escribiendo i,.chat-saludo{animation:none}}';
    var style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);

    var PHONE = '12055737840';        // línea de atención (SMS/llamadas)
    var WA_PHONE = '18018017359';     // WhatsApp Business con el bot Angela
    var LANG = window.EST_LANG || 'es';
    function T(es, en) { return LANG === 'en' ? en : es; }
    var SITIO = /^https?:\/\/(www\.)?electronicservicetechnology\.com/i;

    // Saludo para el mensaje prellenado de WhatsApp (hora local del cliente)
    var h = new Date().getHours();
    var saludo = LANG === 'en'
        ? (h < 12 ? 'good morning' : (h < 19 ? 'good afternoon' : 'good evening'))
        : (h < 12 ? 'buenos días' : (h < 19 ? 'buenas tardes' : 'buenas noches'));
    var mensajeWa = encodeURIComponent(T('Hola, ' + saludo + ', me gustaría hablar con un agente!',
                                         'Hello, ' + saludo + ', I would like to speak with an agent!'));

    // Sugerencias rápidas (en una página de producto, primero "¿sigue disponible?")
    var NO_PRODUCTO = /^\/(index(\.html)?|products|cart|success|track|book-appointment|terms|privacy|reviews)?(\.html)?\/?$/;
    var esProducto = !NO_PRODUCTO.test(location.pathname);
    var SUGERENCIAS = (esProducto ? [T('¿Este equipo sigue disponible?', 'Is this one still available?')] : []).concat([
        T('Quiero reparar mi equipo', 'I need a repair'),
        T('¿Qué equipos tienen?', 'What devices do you have?'),
        T('Quiero agendar una cita', 'I want to book an appointment'),
        T('¿Dónde están y a qué hora abren?', 'Where are you and when are you open?')
    ]);

    var ICO_CHAT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>';
    // Botón flotante: audífonos con micrófono = "soporte" (decisión del dueño, 2026-11-29)
    var ICO_SOPORTE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><path d="M5.6 13.5H7.5v6H5.6A1.6 1.6 0 0 1 4 17.9v-2.8a1.6 1.6 0 0 1 1.6-1.6z"/><path d="M18.4 13.5h-1.9v6h1.9a1.6 1.6 0 0 0 1.6-1.6v-2.8a1.6 1.6 0 0 0-1.6-1.6z"/><path d="M20 18.5v.5a3 3 0 0 1-3 3h-3.2"/></svg>';

    var wrap = document.createElement('div');
    wrap.className = 'chat-widget';
    wrap.innerHTML =
        '<button type="button" class="chat-fab" aria-label="' + T('Abrir chat 24/7', 'Open 24/7 chat') + '" aria-expanded="false">' +
            ICO_SOPORTE +
            '<span class="chat-fab-247">24/7</span>' +
            '<span class="chat-fab-dot" aria-hidden="true"></span>' +
        '</button>' +
        '<div class="chat-saludo" hidden>' +
            '<button type="button" class="chat-saludo-txt">' + T('¡Hola! 👋 ¿Buscas un equipo o una reparación?', 'Hi! 👋 Looking for a device or a repair?') + '</button>' +
            '<button type="button" class="chat-saludo-x" aria-label="' + T('Cerrar saludo', 'Close greeting') + '">×</button>' +
        '</div>' +
        '<div class="chat-panel" role="dialog" aria-label="' + T('Chat de ElectronicST', 'ElectronicST chat') + '" hidden>' +
            '<div class="chat-head">' +
                '<span class="chat-avatar" aria-hidden="true">' + ICO_CHAT + '</span>' +
                '<div class="chat-title">' +
                    '<strong>ElectronicST</strong>' +
                    '<span><i class="chat-online" aria-hidden="true"></i>' + T('En línea · responde al instante', 'Online · replies instantly') + '</span>' +
                '</div>' +
                '<button type="button" class="chat-icono chat-nuevo" aria-label="' + T('Empezar de nuevo', 'Start over') + '" title="' + T('Empezar de nuevo', 'Start over') + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg></button>' +
                '<button type="button" class="chat-icono chat-cerrar" aria-label="' + T('Cerrar chat', 'Close chat') + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
            '</div>' +
            '<div class="chat-cuerpo" aria-live="polite"></div>' +
            '<form class="chat-escribir">' +
                '<textarea class="chat-texto" rows="1" maxlength="600" aria-label="' + T('Escribe tu mensaje', 'Type your message') + '" placeholder="' + T('Escribe tu mensaje…', 'Type your message…') + '"></textarea>' +
                '<button type="submit" class="chat-enviar" aria-label="' + T('Enviar', 'Send') + '" disabled><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></button>' +
            '</form>' +
            '<div class="chat-pie">' + T('Asistente con IA, puede equivocarse. ¿Prefieres una persona? ', 'AI assistant, it can make mistakes. Prefer a person? ') +
                '<a href="https://wa.me/' + WA_PHONE + '?text=' + mensajeWa + '" target="_blank" rel="noopener">WhatsApp</a> · ' +
                '<a href="tel:+' + PHONE + '">' + T('Llamar', 'Call') + '</a>' +
            '</div>' +
        '</div>';
    document.body.appendChild(wrap);

    var fab = wrap.querySelector('.chat-fab');
    var panel = wrap.querySelector('.chat-panel');
    var cuerpo = wrap.querySelector('.chat-cuerpo');
    var form = wrap.querySelector('.chat-escribir');
    var campo = wrap.querySelector('.chat-texto');
    var enviarBtn = wrap.querySelector('.chat-enviar');
    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var tactil = window.matchMedia('(hover: none)').matches;

    /* ---------- Estado guardado (24 h, sigue entre páginas) ---------- */
    var CLAVE = 'est_chat_v1';
    var DIA = 24 * 60 * 60 * 1000;
    function nuevaSesion() {
        var a = new Uint8Array(12);
        (window.crypto || window.msCrypto).getRandomValues(a);
        return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    }
    function cargar() {
        try {
            var e = JSON.parse(localStorage.getItem(CLAVE) || 'null');
            if (e && e.sesion && Date.now() - (e.ts || 0) < DIA) return e;
        } catch (err) { /* sin localStorage o dato roto: se empieza de cero */ }
        return { sesion: nuevaSesion(), msgs: [], pend: null, ts: Date.now(), nuevos: 0 };
    }
    var estado = cargar();
    function guardar() {
        estado.ts = Date.now();
        estado.msgs = estado.msgs.slice(-60);
        try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch (err) { /* modo privado */ }
    }

    /* ---------- Pintar mensajes ---------- */
    function esc(t) {
        return String(t).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
    }
    // Enlaces: los del sitio se abren aquí mismo (ruta relativa); los demás en
    // pestaña nueva. *texto* = negritas. Todo se escapa ANTES.
    function formato(texto) {
        var html = esc(texto).replace(/(https?:\/\/[^\s<]+)/g, function (url) {
            var cola = '';
            var m = url.match(/[.,;:!?)»”]+$/);
            if (m) { cola = m[0]; url = url.slice(0, -cola.length); }
            if (SITIO.test(url)) {
                var ruta = url.replace(SITIO, '') || '/';
                // Texto corto (la ruta): el dominio completo no cabe en la burbuja
                var corto = ruta === '/' ? 'electronicservicetechnology.com' : ruta.replace(/\/$/, '');
                return '<a href="' + ruta + '">' + corto + '</a>' + cola;
            }
            return '<a href="' + url + '" target="_blank" rel="noopener nofollow">' + url + '</a>' + cola;
        });
        return html.replace(/\*([^*\n]{1,80})\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
    }
    function urlFoto(u) { return SITIO.test(u) ? (u.replace(SITIO, '') || '/') : u; }
    function bajar() { cuerpo.scrollTop = cuerpo.scrollHeight; }

    // Un mensaje = UNA burbuja (decisión del dueño); las fotos van dentro.
    function pintarMensaje(m) {
        var fotos = m.f && m.f.length ? m.f : null;
        if (!m.t && !fotos) return;
        var b = document.createElement('div');
        b.className = 'chat-burbuja ' + (m.de === 'yo' ? 'chat-yo' : m.de === 'err' ? 'chat-err' : 'chat-bot') +
            (fotos ? ' chat-con-fotos' : '');
        var html = m.t ? formato(m.t) : '';
        if (fotos) {
            html += '<div class="chat-fotos">' + fotos.map(function (f) {
                var u = esc(urlFoto(f.url));
                return '<a href="' + u + '" target="_blank" rel="noopener"><img src="' + u + '" alt="' + esc(f.caption || '') + '" loading="lazy"></a>';
            }).join('') + '</div>';
        }
        b.innerHTML = html;
        cuerpo.appendChild(b);
    }

    function pintarTodo() {
        cuerpo.innerHTML = '';
        escribiendo = null;
        var hola = document.createElement('div');
        hola.className = 'chat-burbuja chat-bot';
        hola.innerHTML = esc(T('¡Hola! 👋 ¿En qué te ayudamos? Pregunta por precios, reparaciones o agenda tu cita aquí mismo.',
                               'Hi! 👋 How can we help? Ask about prices, repairs, or book your appointment right here.'));
        cuerpo.appendChild(hola);
        if (!estado.msgs.length) {
            var s = document.createElement('div');
            s.className = 'chat-sugerencias';
            s.innerHTML = SUGERENCIAS.map(function (t) {
                return '<button type="button" class="chat-sug">' + esc(t) + '</button>';
            }).join('');
            cuerpo.appendChild(s);
        }
        estado.msgs.forEach(pintarMensaje);
        if (estado.pend) mostrarEscribiendo(true);
        bajar();
    }

    var escribiendo = null;
    function mostrarEscribiendo(si) {
        if (si && !escribiendo) {
            escribiendo = document.createElement('div');
            escribiendo.className = 'chat-escribiendo';
            escribiendo.setAttribute('aria-label', T('Escribiendo…', 'Typing…'));
            escribiendo.innerHTML = '<i></i><i></i><i></i>';
            cuerpo.appendChild(escribiendo);
            bajar();
        } else if (!si && escribiendo) {
            escribiendo.remove();
            escribiendo = null;
        }
        actualizarBoton();
    }

    function actualizarBoton() {
        enviarBtn.disabled = !campo.value.trim() || !!estado.pend;
    }

    function agregar(m) {
        estado.msgs.push(m);
        guardar();
        var sug = cuerpo.querySelector('.chat-sugerencias');
        if (sug) sug.remove();
        if (escribiendo) { escribiendo.remove(); escribiendo = null; }
        pintarMensaje(m);
        if (estado.pend) mostrarEscribiendo(true);
        bajar();
    }

    /* ---------- Avisos de mensaje nuevo con el chat cerrado ---------- */
    function pintarNuevos() {
        var b = fab.querySelector('.chat-fab-nuevo');
        if (estado.nuevos > 0 && panel.hidden) {
            if (!b) {
                b = document.createElement('span');
                b.className = 'chat-fab-nuevo';
                b.setAttribute('aria-hidden', 'true');
                fab.appendChild(b);
            }
            b.textContent = estado.nuevos;
        } else if (b) {
            b.remove();
        }
    }

    /* ---------- Conversación con el servidor ---------- */
    function api(ruta, opciones) {
        return fetch('/api/chat/' + ruta, opciones).then(function (r) {
            return r.json().catch(function () { return {}; }).then(function (d) { d._status = r.status; return d; });
        });
    }

    // Cada espera lleva su número: si el cliente empieza de nuevo, la espera
    // vieja se descarta sola.
    var rondaActual = 0;
    function esperarRespuesta(turno) {
        var mia = ++rondaActual;
        var inicio = Date.now();
        var sesion = estado.sesion;
        function falla(texto) {
            estado.pend = null;
            mostrarEscribiendo(false);
            agregar({ de: 'err', t: texto });
        }
        (function ronda() {
            api('respuesta?sesion=' + sesion + '&turno=' + turno).then(function (d) {
                if (mia !== rondaActual || estado.pend !== turno) return;
                if (d.estado === 'pensando' && Date.now() - inicio < 3 * 60 * 1000) return ronda();
                if (d.estado === 'listo' || d.estado === 'error') {
                    estado.pend = null;
                    entregar(d.burbujas || [], d.fotos || [], d.estado === 'error');
                } else {
                    falla(T('Se perdió la respuesta. ¿Me escribes de nuevo?', 'The reply got lost. Could you send that again?'));
                }
            }).catch(function () {
                if (mia !== rondaActual) return;
                if (Date.now() - inicio < 3 * 60 * 1000) return setTimeout(ronda, 2500);
                falla(T('Sin conexión. Revisa tu internet e inténtalo de nuevo.', 'No connection. Check your internet and try again.'));
            });
        })();
    }

    // Cada respuesta sale en UNA sola burbuja (texto + fotos). El servidor ya
    // la manda unida; si llegaran varias partes, se juntan aquí también.
    function entregar(burbujas, fotos, esError) {
        var m = { de: esError ? 'err' : 'bot', t: burbujas.join('\n\n') };
        if (fotos.length) m.f = fotos;
        if (panel.hidden) estado.nuevos = (estado.nuevos || 0) + 1;
        agregar(m);
        pintarNuevos();
    }

    function enviar(texto) {
        texto = String(texto || '').trim();
        if (!texto || estado.pend) return;
        campo.value = '';
        ajustarAlto();
        agregar({ de: 'yo', t: texto });
        mostrarEscribiendo(true);
        api('mensaje', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sesion: estado.sesion, texto: texto, idioma: LANG, pagina: location.pathname })
        }).then(function (d) {
            if ((d._status === 202 || d._status === 409) && d.turno) {
                estado.pend = d.turno;
                guardar();
                esperarRespuesta(d.turno);
            } else {
                mostrarEscribiendo(false);
                agregar({ de: 'err', t: d.error || T('No pude enviar tu mensaje. Inténtalo de nuevo.', 'I couldn’t send your message. Please try again.') });
            }
        }).catch(function () {
            mostrarEscribiendo(false);
            agregar({ de: 'err', t: T('Sin conexión. Revisa tu internet e inténtalo de nuevo.', 'No connection. Check your internet and try again.') });
        });
    }

    function reiniciar() {
        var vieja = estado.sesion;
        api('reiniciar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sesion: vieja })
        }).catch(function () { /* da igual: la sesión nueva empieza limpia */ });
        estado = { sesion: nuevaSesion(), msgs: [], pend: null, ts: Date.now(), nuevos: 0 };
        rondaActual++;
        escribiendo = null;
        guardar();
        pintarTodo();
        actualizarBoton();
        if (!tactil) campo.focus();
    }

    /* ---------- Caja de texto ---------- */
    function ajustarAlto() {
        campo.style.height = 'auto';
        campo.style.height = Math.min(120, campo.scrollHeight + 2) + 'px';
        actualizarBoton();
    }
    campo.addEventListener('input', ajustarAlto);
    campo.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
            e.preventDefault();
            enviar(campo.value);
        }
    });
    form.addEventListener('submit', function (e) {
        e.preventDefault();
        enviar(campo.value);
    });
    cuerpo.addEventListener('click', function (e) {
        var s = e.target.closest('.chat-sug');
        if (s) enviar(s.textContent);
    });
    wrap.querySelector('.chat-nuevo').addEventListener('click', reiniciar);

    /* ---------- Saludo arriba del botón (una vez por visita) ---------- */
    // Sale a los 4 s si el cliente no ha abierto el chat ni tiene conversación;
    // se va solo a los 12 s. "Visita" = sessionStorage (la pestaña abierta).
    var saludo = wrap.querySelector('.chat-saludo');
    var SALUDO_CLAVE = 'est_chat_saludo';
    var saludoTimer = null;
    function saludoVisto() {
        try { return sessionStorage.getItem(SALUDO_CLAVE) === '1'; } catch (err) { return true; }
    }
    function ocultarSaludo(yaMismo) {
        clearTimeout(saludoTimer);
        if (saludo.hidden) return;
        if (yaMismo || reducedMotion) { saludo.hidden = true; return; }
        saludo.classList.add('saliendo');
        saludo.addEventListener('animationend', function fin() {
            saludo.removeEventListener('animationend', fin);
            saludo.classList.remove('saliendo');
            saludo.hidden = true;
        });
    }
    if (!saludoVisto() && !estado.msgs.length) {
        setTimeout(function () {
            if (!panel.hidden || saludoVisto() || estado.msgs.length) return;
            try { sessionStorage.setItem(SALUDO_CLAVE, '1'); } catch (err) { /* sin storage */ }
            saludo.hidden = false;
            saludoTimer = setTimeout(function () { ocultarSaludo(false); }, 12000);
        }, 4000);
    }
    saludo.querySelector('.chat-saludo-txt').addEventListener('click', function (e) {
        e.stopPropagation();
        setOpen(true);
    });
    saludo.querySelector('.chat-saludo-x').addEventListener('click', function (e) {
        e.stopPropagation();
        ocultarSaludo(false);
    });

    /* ---------- Abrir / cerrar ---------- */
    function setOpen(open) {
        if (open) {
            ocultarSaludo(true);
            panel.classList.remove('closing');
            panel.hidden = false;
            wrap.classList.add('chat-abierto');
            fab.setAttribute('aria-expanded', 'true');
            estado.nuevos = 0;
            guardar();
            pintarNuevos();
            bajar();
            if (!tactil) campo.focus();
        } else if (!panel.hidden) {
            fab.setAttribute('aria-expanded', 'false');
            var fin = function () {
                panel.classList.remove('closing');
                panel.hidden = true;
                wrap.classList.remove('chat-abierto');
            };
            if (reducedMotion) return fin();
            panel.classList.add('closing');
            panel.addEventListener('animationend', function done() {
                panel.removeEventListener('animationend', done);
                fin();
            });
        }
    }

    fab.addEventListener('click', function (e) {
        e.stopPropagation();
        setOpen(panel.hidden);
    });
    wrap.querySelector('.chat-cerrar').addEventListener('click', function () { setOpen(false); });
    document.addEventListener('click', function (e) {
        // isConnected: una sugerencia tocada se quita del chat al instante; sin
        // esto el clic contaba como "fuera" y cerraba el panel.
        if (e.target.isConnected && !wrap.contains(e.target)) setOpen(false);
    });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') setOpen(false);
    });

    pintarTodo();
    pintarNuevos();
    // Una respuesta que venía en camino cuando el cliente cambió de página
    if (estado.pend) esperarRespuesta(estado.pend);
})();

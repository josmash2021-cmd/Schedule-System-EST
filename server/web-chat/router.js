// Chat inteligente de la página (el botón 24/7, assets/chat.js).
//
// Usa el MISMO cerebro que Instagram (server/ig-bot/src/ai.js) con el canal
// 'web': misma IA, mismas herramientas (disponibilidad y citas reales, fotos,
// aviso al supervisor) y el catálogo de la página (./catalogoWeb.js).
//
// Las respuestas pueden tardar (la IA + herramientas), y entre el navegador y
// Railway está el proxy de Vercel. Por eso no se espera la respuesta en el
// mismo request: POST /mensaje deja el turno "pensando" y devuelve su número;
// GET /respuesta espera hasta 15 s (long-poll) y el navegador repite hasta que
// el turno queda listo. Si el cliente cambia de página a media respuesta, la
// página nueva retoma el mismo turno.
//
// Montado en server/index.js como /api/chat.
import express from 'express';
import { createRequire } from 'node:module';
import { responder, iaDisponible, cerrarSesion } from '../ig-bot/src/ai.js';
import { encolar } from '../ig-bot/src/cola.js';
import { configurarStock } from './catalogoWeb.js';

const require = createRequire(import.meta.url);
const { createLimiter, getClientIp } = require('../lib/rateLimit.js');

const SESION_OK = /^[a-z0-9]{16,48}$/;
const MAX_TEXTO = 600;
const ESPERA_MS = 15000;          // long-poll de GET /respuesta
const MAX_PENSANDO = 8;           // turnos web a la vez (no ahogar a Instagram/WhatsApp)
const MAX_PENSANDO_IP = 2;        // y por IP: una sola persona no acapara los lugares

// Límites contra abuso (cada mensaje cuesta una llamada a la IA).
// "IP real": la que manda Vercel; "proxy": la que ve Railway (no falsificable,
// pero detrás de Vercel la comparten varios clientes → techo alto).
const limIpHora = createLimiter({ windowMs: 60 * 60 * 1000, max: 30 });
const limIpDia = createLimiter({ windowMs: 24 * 60 * 60 * 1000, max: 120 });
const limProxyHora = createLimiter({ windowMs: 60 * 60 * 1000, max: 400 });
const limSesionDia = createLimiter({ windowMs: 24 * 60 * 60 * 1000, max: 80 });
const limGlobalDia = createLimiter({ windowMs: 24 * 60 * 60 * 1000, max: 2000 });

// sesion -> { turno, estado: 'pensando'|'listo'|'error', burbujas, fotos, t }
const turnos = new Map();
setInterval(() => {
  const limite = Date.now() - 30 * 60 * 1000;
  for (const [s, t] of turnos) if (t.t < limite && t.estado !== 'pensando') turnos.delete(s);
}, 5 * 60 * 1000).unref();

function ipReal(req) {
  const v = String(req.headers['x-vercel-forwarded-for'] || req.headers['x-real-ip'] || '')
    .split(',')[0].trim();
  return v || getClientIp(req);
}

const T = (idioma, es, en) => (idioma === 'en' ? en : es);

function fallbackSinIA(idioma) {
  return [
    T(idioma, 'Ahorita no puedo responder por aquí 😕', 'I can’t answer here right now 😕'),
    T(idioma, 'Escríbenos por WhatsApp o llámanos con los botones de abajo y te atendemos enseguida.',
      'Message us on WhatsApp or give us a call with the buttons below and we’ll help you right away.')
  ];
}

function fallbackError(idioma) {
  return [T(idioma,
    'Uy, se me complicó responder ahorita. ¿Me escribes de nuevo en un momento? Si es urgente, toca WhatsApp o Llamar aquí abajo.',
    'Sorry, I had trouble answering just now. Could you send that again in a moment? If it’s urgent, tap WhatsApp or Call below.')];
}

// En la página cada respuesta va en UNA sola burbuja (decisión del dueño): si
// la IA igual parte el texto con ||| (la convención de Instagram/WhatsApp),
// las partes se juntan con un salto de línea. Si repite la nota de la página,
// se quita.
function aBurbujas(texto) {
  const unida = String(texto || '')
    .replace(/^\s*\[P[áa]gina:[^\]]*\]\s*/i, '')
    .split('|||')
    .map((s) => s.trim())
    .filter(Boolean)
    .join('\n\n');
  return unida ? [unida] : [];
}

function pensandoAhora(ip) {
  let n = 0;
  for (const t of turnos.values()) if (t.estado === 'pensando' && (!ip || t.ip === ip)) n++;
  return n;
}

export function crearRouter({ pool } = {}) {
  configurarStock(pool);
  const router = express.Router();

  router.post('/mensaje', (req, res) => {
    const sesion = String(req.body?.sesion || '').toLowerCase();
    const texto = String(req.body?.texto || '').trim().slice(0, MAX_TEXTO);
    const idioma = req.body?.idioma === 'en' ? 'en' : 'es';
    const pagina = String(req.body?.pagina || '/').replace(/[^\w\-/.]/g, '').slice(0, 120) || '/';
    if (!SESION_OK.test(sesion) || !texto) {
      return res.status(400).json({ error: 'Mensaje inválido.' });
    }

    const actual = turnos.get(sesion);
    if (actual?.estado === 'pensando') {
      return res.status(409).json({ estado: 'pensando', turno: actual.turno });
    }

    // Límites: se revisan todos antes de contar ninguno.
    const ip = ipReal(req);
    const proxy = getClientIp(req);
    const checks = [
      [limIpHora, ip], [limIpDia, ip], [limProxyHora, proxy],
      [limSesionDia, sesion], [limGlobalDia, 'global']
    ];
    if (checks.some(([lim, k]) => lim.tooMany(k).limited)) {
      return res.status(429).json({
        error: T(idioma,
          'Has enviado muchos mensajes seguidos. Para seguir, escríbenos por WhatsApp o llámanos.',
          'You’ve sent a lot of messages in a row. To keep going, message us on WhatsApp or call us.')
      });
    }
    if (pensandoAhora() >= MAX_PENSANDO || pensandoAhora(ip) >= MAX_PENSANDO_IP) {
      return res.status(503).json({
        error: T(idioma,
          'Estamos atendiendo a varios clientes a la vez. Intenta de nuevo en unos segundos.',
          'We’re helping several customers at once. Please try again in a few seconds.')
      });
    }
    checks.forEach(([lim, k]) => lim.fail(k));

    const turno = (actual?.turno || 0) + 1;
    const estado = { turno, estado: 'pensando', burbujas: [], fotos: [], t: Date.now(), ip };
    turnos.set(sesion, estado);

    if (!iaDisponible()) {
      Object.assign(estado, { estado: 'listo', burbujas: fallbackSinIA(idioma), t: Date.now() });
      return res.status(202).json({ turno });
    }

    const jid = `web:${sesion}`;
    const fotos = [];
    const contexto = {
      telefono: '',
      jid,
      sock: null,
      canalTipo: 'web',
      claveAlerta: `webip:${ip}`,
      // Las fotos que pida la IA (enviar_fotos) se devuelven con la respuesta.
      canal: {
        sinPausa: true,
        enviarImagen: async (_jid, url, caption) => { fotos.push({ url, caption: caption || '' }); }
      }
    };
    const nota = `[Página: ${pagina} · idioma de la página: ${idioma === 'en' ? 'inglés' : 'español'}]`;

    encolar(jid, async () => {
      try {
        const respuesta = await responder(jid, `${nota} ${texto}`, contexto);
        const burbujas = aBurbujas(respuesta);
        Object.assign(estado, {
          estado: 'listo',
          burbujas: burbujas.length ? burbujas : fallbackError(idioma),
          fotos: fotos.slice(0, 6),
          t: Date.now()
        });
      } catch (err) {
        console.error(`[web-chat] Error respondiendo ${sesion.slice(0, 6)}…: ${err.message}`);
        Object.assign(estado, { estado: 'error', burbujas: fallbackError(idioma), fotos: [], t: Date.now() });
      }
    });

    res.status(202).json({ turno });
  });

  // Long-poll: devuelve en cuanto el turno queda listo, o "pensando" a los 15 s.
  router.get('/respuesta', (req, res) => {
    const sesion = String(req.query.sesion || '').toLowerCase();
    const turno = Number(req.query.turno);
    if (!SESION_OK.test(sesion) || !Number.isInteger(turno)) {
      return res.status(400).json({ error: 'Consulta inválida.' });
    }
    res.set('Cache-Control', 'no-store');
    const inicio = Date.now();
    let cerrado = false;
    req.on('close', () => { cerrado = true; });

    const revisar = () => {
      if (cerrado) return;
      const t = turnos.get(sesion);
      if (!t || t.turno !== turno) return res.json({ estado: 'perdido' });
      if (t.estado !== 'pensando') {
        return res.json({ estado: t.estado, burbujas: t.burbujas, fotos: t.fotos });
      }
      if (Date.now() - inicio >= ESPERA_MS) return res.json({ estado: 'pensando' });
      setTimeout(revisar, 300);
    };
    revisar();
  });

  // "Nueva conversación": la IA olvida el contexto de esta sesión.
  router.post('/reiniciar', (req, res) => {
    const sesion = String(req.body?.sesion || '').toLowerCase();
    if (!SESION_OK.test(sesion)) return res.status(400).json({ error: 'Sesión inválida.' });
    if (turnos.get(sesion)?.estado !== 'pensando') turnos.delete(sesion);
    cerrarSesion(`web:${sesion}`);
    res.json({ ok: true });
  });

  return router;
}

export default crearRouter;

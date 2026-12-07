// Asistente del panel (la burbuja, admin-app/src/components/asistente/).
// Montado en /x/s/asistente, solo para el dueño (admin).
//
// Entre el navegador y Railway está el proxy de Vercel: una respuesta de la IA
// con varias herramientas puede tardar más de lo que aguanta. Por eso, como el
// chat de la página, POST /mensaje deja el turno pensando y GET /respuesta
// espera hasta 15 s (long-poll); el panel repite hasta que está listo.
//   POST /mensaje   { texto, pagina }           → { turno }
//   GET  /respuesta ?turno=                     → { listo, texto, propuesta, ir, tour }
//   POST /hacer     { propuesta, indices? }     → { resultados: [{ ok, texto|error, mostrar }] }
//   POST /reiniciar                             → { ok }
//   GET  /estado                                → { listo }
const express = require('express');
const crypto = require('crypto');
const { verifyToken, loadUser, requireRole } = require('../middleware/auth');
const { createLimiter, getClientIp } = require('../lib/rateLimit');
const audit = require('../models/audit');
const { pensar, ia } = require('./cerebro');
const { ejecutar } = require('./acciones');

const router = express.Router();
router.use(verifyToken, loadUser, requireRole('admin'));

const limDia = createLimiter({ windowMs: 24 * 60 * 60 * 1000, max: 400 });
const MAX_TEXTO = 1500;
const MAX_HISTORIAL = 24;     // mensajes (user/assistant) que recuerda
const VIDA_CHARLA = 8 * 60 * 60 * 1000;
const VIDA_PROPUESTA = 60 * 60 * 1000;
const ESPERA_MS = 15000;

const charlas = new Map();    // userId → { mensajes, t }
const turnos = new Map();     // turno → { userId, estado, res, esperan: [], t }
const propuestas = new Map(); // id → { userId, acciones, hechas: Set, t }

function limpiar() {
  const ahora = Date.now();
  for (const [k, c] of charlas) if (ahora - c.t > VIDA_CHARLA) charlas.delete(k);
  for (const [k, t] of turnos) if (ahora - t.t > 10 * 60 * 1000) turnos.delete(k);
  for (const [k, p] of propuestas) if (ahora - p.t > VIDA_PROPUESTA) propuestas.delete(k);
}
setInterval(limpiar, 10 * 60 * 1000).unref();

const ctxDe = (req) => ({ auth: req.headers.authorization, ip: getClientIp(req) });
function charlaDe(userId) {
  let c = charlas.get(userId);
  if (!c) { c = { mensajes: [], t: Date.now() }; charlas.set(userId, c); }
  c.t = Date.now();
  return c;
}
function recordar(c, rol, texto) {
  c.mensajes.push(typeof texto === 'object' ? texto : { role: rol, content: texto });
  if (c.mensajes.length > MAX_HISTORIAL) {
    c.mensajes = c.mensajes.slice(-MAX_HISTORIAL);
    while (c.mensajes.length && c.mensajes[0].role !== 'user') c.mensajes.shift();
  }
}

router.get('/estado', (_req, res) => res.json({ listo: !!ia() }));

router.post('/mensaje', async (req, res) => {
  const texto = String((req.body && req.body.texto) || '').trim().slice(0, MAX_TEXTO);
  const pagina = String((req.body && req.body.pagina) || '/').slice(0, 200);
  if (!texto) return res.status(400).json({ error: 'Escribe tu pregunta.' });
  if (limDia.tooMany(`asis:${req.user.id}`).limited) return res.status(429).json({ error: 'Por hoy ya fueron muchas preguntas. Mañana seguimos.' });
  limDia.fail(`asis:${req.user.id}`);
  for (const t of turnos.values()) {
    if (t.userId === req.user.id && t.estado === 'pensando') return res.status(429).json({ error: 'Espera a que termine la respuesta anterior.' });
  }
  const turno = crypto.randomBytes(9).toString('hex');
  const t = { userId: req.user.id, estado: 'pensando', res: null, esperan: [], t: Date.now() };
  turnos.set(turno, t);
  res.json({ turno });

  const c = charlaDe(req.user.id);
  const historial = c.mensajes.slice();
  const ctx = ctxDe(req);
  try {
    const r = await pensar({ ctx, historial, texto, pagina });
    let propuesta = null;
    if (r.acciones.length) {
      const id = crypto.randomBytes(9).toString('hex');
      propuestas.set(id, { userId: req.user.id, acciones: r.acciones, hechas: new Set(), t: Date.now() });
      propuesta = {
        id, empezar: !!r.empezar,
        acciones: r.acciones.map((a) => ({ tipo: a.tipo, resumen: a.resumen, peligro: !!a.peligro, ensenar: a.ensenar || null })),
      };
    }
    recordar(c, 'user', texto);
    recordar(c, 'assistant', r.memoria || r.texto);
    // Lo que preparó queda en la memoria como nota del panel (no como algo que él dijo:
    // si no, aprende a escribir la nota en vez de preparar la acción).
    if (propuesta) recordar(c, 'system', `Nota del panel: en ese turno preparaste ${propuesta.acciones.map((a) => `"${a.resumen}"`).join(', ')}${propuesta.empezar ? ' y el panel lo empezó a hacer al momento.' : '; el dueño todavía no ha tocado "Hazlo por mí".'}`);
    if (process.env.ASISTENTE_LOG) console.log('[asistente]', JSON.stringify({ texto, ir: r.ir, tour: r.tour, acciones: r.acciones.map((a) => a.tipo), empezar: r.empezar }));
    t.res = { listo: true, texto: r.texto, propuesta, ir: r.ir || null, tour: r.tour ? { empezar: !!r.empezar } : null };
    t.estado = 'listo';
  } catch (e) {
    console.error('[asistente] turno falló:', e.message);
    t.res = { listo: true, error: 'No pude pensar eso ahora. Intenta otra vez en un momento.' };
    t.estado = 'error';
  }
  for (const f of t.esperan.splice(0)) f();
});

router.get('/respuesta', async (req, res) => {
  const t = turnos.get(String(req.query.turno || ''));
  if (!t || t.userId !== req.user.id) return res.status(404).json({ error: 'Esa respuesta ya no está.' });
  if (t.estado === 'pensando') {
    await new Promise((ok) => {
      const id = setTimeout(ok, ESPERA_MS);
      t.esperan.push(() => { clearTimeout(id); ok(); });
    });
  }
  if (t.estado === 'pensando') return res.json({ listo: false });
  res.json(t.res);
});

router.post('/hacer', async (req, res) => {
  const p = propuestas.get(String((req.body && req.body.propuesta) || ''));
  if (!p || p.userId !== req.user.id) return res.status(404).json({ error: 'Eso ya no está; pídemelo otra vez.' });
  const todas = p.acciones.map((_, i) => i);
  const indices = Array.isArray(req.body.indices) ? req.body.indices.filter((i) => Number.isInteger(i) && p.acciones[i]) : todas;
  const ctx = ctxDe(req);
  const resultados = [];
  for (const i of indices) {
    const acc = p.acciones[i];
    if (p.hechas.has(i)) { resultados.push({ i, ok: true, texto: 'Ya estaba hecho', mostrar: null }); continue; }
    try {
      const r = await ejecutar(ctx, acc);
      p.hechas.add(i);
      resultados.push({ i, ok: true, texto: r.texto, mostrar: r.mostrar || null });
      audit.logAction(req.user.id, 'asistente.' + acc.tipo, { ip: getClientIp(req), metadata: { resumen: acc.resumen } });
    } catch (e) {
      resultados.push({ i, ok: false, error: e.message || 'No se pudo.' });
    }
  }
  // El asistente se entera de cómo salió (para la próxima pregunta).
  const c = charlaDe(req.user.id);
  recordar(c, 'system', `Nota del panel: el dueño tocó "Hazlo por mí". ${resultados.map((r) => (r.ok ? `Hecho: ${r.texto}.` : `Falló: ${r.error}.`)).join(' ')}`);
  res.json({ resultados });
});

router.post('/reiniciar', (req, res) => {
  charlas.delete(req.user.id);
  res.json({ ok: true });
});

module.exports = router;

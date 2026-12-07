/* Página "En vivo" del panel (como el "Live View" de Shopify).

   POST /api/vivo   (público) — el pulso de assets/vivo.js. Llega con
                    sendBeacon como text/plain (sin preflight). Responde 204
                    siempre: la página nunca espera ni ve errores.
   GET  /x/s/vivo   (panel, solo admin) — quién está ahora, de dónde, qué
                    hace, y los números del día (models/vivo.js).

   La ubicación (estado, ciudad aproximada y su punto) la pone la función de
   Vercel api/vivo.js, que sí recibe los x-vercel-ip-* (el rewrite de
   vercel.json no los pasa a Railway) y los manda como x-est-*. La IP solo
   se usa para los límites de abuso y no se guarda. Si VIVO_CLAVE está en
   Railway y en Vercel, la IP que manda la función se usa tal cual; sin la
   clave, se combina con la de quien la manda (y hay un tope general). Una
   ubicación falsa no hace daño (solo se muestra en el panel). */
const express = require('express');
const vivo = require('../models/vivo');
const { createLimiter, getClientIp } = require('../lib/rateLimit');
const { verifyToken, loadUser, requireRole } = require('../middleware/auth');
const { estadoUS } = require('../lib/estadosUS');

const ROBOT = /bot|crawl|spider|slurp|facebookexternalhit|meta-externalagent|headless|lighthouse|pagespeed|preview|python|curl|wget|axios|node-fetch|go-http|java\/|monitor|uptime/i;

// Límites por IP: pulsos por minuto y sesiones nuevas por hora (un abuso no
// llena la base ni infla los números).
const pulsos = createLimiter({ windowMs: 60_000, max: 90 });
const sesiones = createLimiter({ windowMs: 3_600_000, max: 40 });
const sesionesTodas = createLimiter({ windowMs: 60_000, max: 150 });   // tope general por minuto
const vistas = new Map(); // sid → ya visto (para contar sesiones nuevas por IP)
setInterval(() => vistas.clear(), 3_600_000).unref();

const corta = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);
const ID = /^[a-z0-9]{8,40}$/i;

// ¿Viene de nuestra función de Vercel? (misma clave en los dos lados)
function deConfianza(req) {
  const clave = process.env.VIVO_CLAVE;
  const dada = String(req.headers['x-est-clave'] || '');
  if (!clave || dada.length !== clave.length) return false;
  let d = 0;
  for (let i = 0; i < clave.length; i += 1) d |= clave.charCodeAt(i) ^ dada.charCodeAt(i);
  return d === 0;
}

// La ubicación viene de la función de Vercel (x-est-*) si la trae.
function geo(req) {
  const confia = !!req.headers['x-est-pais'];
  const h = req.headers;
  const dec = (v) => { try { return v ? decodeURIComponent(String(v)) : null; } catch (_) { return String(v); } };
  // De la función de Vercel (x-est-*) o, si algún día llega directo por
  // Vercel, de sus propios encabezados.
  const de = (k) => (confia ? h[`x-est-${k}`] : h[{ pais: 'x-vercel-ip-country', region: 'x-vercel-ip-country-region', ciudad: 'x-vercel-ip-city', lat: 'x-vercel-ip-latitude', lon: 'x-vercel-ip-longitude' }[k]]);
  const pais = corta(de('pais'), 4);
  const region = corta(dec(de('region')), 12);
  const n = (v) => (v == null || String(v).trim() === '' ? NaN : Number(v));
  let lat = n(de('lat'));
  let lon = n(de('lon'));
  if (!pais) return { pais: null, region: null, ciudad: null, lat: null, lon: null };
  // Sin punto: el centro de su estado (así igual sale en el globo).
  const est = estadoUS(pais, region);
  if ((!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) && est) { lat = est.lat; lon = est.lon; }
  return {
    pais,
    region,
    ciudad: corta(dec(de('ciudad')), 80),
    lat: Number.isFinite(lat) ? lat : null,
    lon: Number.isFinite(lon) ? lon : null,
  };
}

function aparatoDe(ua) {
  if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua)) return 'tablet';
  if (/Mobi|iPhone|iPod|Android/i.test(ua)) return 'movil';
  return 'pc';
}
function sistemaDe(ua) {
  if (/iPhone|iPod/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Android/i.test(ua)) return 'Android';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/CrOS/i.test(ua)) return 'Chromebook';
  if (/Linux/i.test(ua)) return 'Linux';
  return null;
}

// De dónde llegó: utm_source, el sitio anterior o el navegador de la app
// (Instagram y Facebook abren los links en su propio navegador).
function fuenteDe(utm, ref, ua) {
  const s = `${utm || ''} ${ref || ''}`.toLowerCase();
  if (/instagram|\big\b/.test(s) || /Instagram/.test(ua)) return 'Instagram';
  if (/facebook|fb\.|\bfb\b|messenger/.test(s) || /FBAN|FBAV|FB_IAB/.test(ua)) return 'Facebook';
  if (/whatsapp|wa\.me/.test(s)) return 'WhatsApp';
  if (/google/.test(s)) return 'Google';
  if (/bing/.test(s)) return 'Bing';
  if (/tiktok/.test(s)) return 'TikTok';
  if (/youtube|youtu\.be/.test(s)) return 'YouTube';
  if (/yahoo|duckduckgo|ecosia/.test(s)) return 'Otros buscadores';
  if (/mail|outlook|gmail/.test(s)) return 'Correo';
  if (ref && !/electronicservicetechnology\.com/.test(ref)) return 'Otros sitios';
  return 'Directo';
}

const publico = express.Router();
publico.post('/', express.text({ type: '*/*', limit: '4kb' }), async (req, res) => {
  res.status(204).end();
  try {
    const ua = String(req.headers['user-agent'] || '');
    if (!ua || ROBOT.test(ua)) return;
    let b = req.body;
    if (typeof b === 'string') { try { b = JSON.parse(b); } catch (_) { return; } }
    if (!b || typeof b !== 'object') return;
    const sid = String(b.s || ''); const vid = String(b.v || '');
    const tipo = ['ver', 'sigo', 'pago', 'compra', 'salir'].includes(b.k) ? b.k : null;
    if (!ID.test(sid) || !ID.test(vid) || !tipo) return;

    // Por la función de Vercel, la IP real de la visita viene aparte (si no,
    // todas compartirían la de Vercel y los límites las frenarían juntas).
    const ipFn = corta(req.headers['x-est-ip'], 64);
    const ip = ipFn && deConfianza(req) ? ipFn
      : ipFn && !process.env.VIVO_CLAVE ? `${getClientIp(req)}|${ipFn}` : getClientIp(req);
    if (pulsos.tooMany(ip).limited) return;
    pulsos.fail(ip);
    if (!vistas.has(sid)) {
      if (sesiones.tooMany(ip).limited || sesionesTodas.tooMany('todas').limited) return;
      sesiones.fail(ip); sesionesTodas.fail('todas');
      vistas.set(sid, 1);
    }

    const path = corta(b.p, 200);
    await vivo.registrar({
      sid, vid, tipo, nuevo: b.n === 1 || b.n === true,
      path: path && path.startsWith('/') ? path.split(/[?#]/)[0] : null,
      titulo: corta(b.t, 120),
      fuente: tipo === 'ver' ? fuenteDe(corta(b.u, 60), corta(b.r, 120), ua) : null,
      aparato: aparatoDe(ua),
      sistema: sistemaDe(ua),
      carritoN: Math.max(0, Math.min(99, parseInt(b.cn, 10) || 0)),
      carritoTotal: Math.max(0, Math.min(99999, Number(b.ct) || 0)),
      compraTotal: Math.max(0, Math.min(99999, Number(b.m) || 0)),
      geo: geo(req),
    });
  } catch (err) {
    console.error('vivo pulso error:', err.message);
  }
});

const panel = express.Router();
panel.use(verifyToken, loadUser, requireRole('admin'));
panel.get('/', async (_req, res) => {
  try {
    res.json(await vivo.resumen());
  } catch (err) {
    console.error('vivo resumen error:', err.message);
    res.status(500).json({ error: 'No se pudieron leer las visitas.' });
  }
});

// Limpieza de lo viejo: al arrancar (con margen) y cada 12 h.
const limpiar = () => vivo.purgar().catch((e) => console.error('vivo purgar error:', e.message));
setTimeout(limpiar, 60_000).unref();
setInterval(limpiar, 12 * 3_600_000).unref();

module.exports = { publico, panel };

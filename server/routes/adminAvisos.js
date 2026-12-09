// Avisos de venta del panel (como Shopify). Solo el dueño (admin).
//   GET  /x/s/avisos?desde=…        → { ahora, ventas: [...] } ventas nuevas desde ese momento
//   GET  /x/s/avisos/push/clave     → { clave } llave pública VAPID para suscribir el aparato
//   GET  /x/s/avisos/push/aparatos  → { aparatos } los aparatos de este usuario con avisos
//   POST /x/s/avisos/push/suscribir { suscripcion, aparato }
//   POST /x/s/avisos/push/quitar    { endpoint }
//   POST /x/s/avisos/push/probar    → manda un aviso de prueba a sus aparatos
// "desde" es el `ahora` que devolvió la llamada anterior (reloj de la base),
// así no hay líos de zonas horarias entre el teléfono y el servidor.
const express = require('express');
const { pool } = require('../db');
const { verifyToken, loadUser, requireRole } = require('../middleware/auth');
const avisos = require('../lib/avisos');

const router = express.Router();
router.use(verifyToken, loadUser, requireRole('admin'));

const FECHA = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(\.\d+)?$/;

router.get('/', async (req, res) => {
  try {
    const ahora = (await pool.query("SELECT to_char(LOCALTIMESTAMP, 'YYYY-MM-DD\"T\"HH24:MI:SS.US') AS t")).rows[0].t;
    const desde = String(req.query.desde || '');
    if (!FECHA.test(desde)) return res.json({ ahora, ventas: [] });
    // Pedidos de la página y de FB que llegaron después; ventas de mostrador
    // (y de facturas) hechas por OTRA persona del equipo (las tuyas ya las viste).
    const [o, s] = await Promise.all([
      pool.query(
        `SELECT id, total, items, customer_name, origen, stripe_session_id, created_at
         FROM online_orders WHERE created_at > $1::timestamp ORDER BY created_at LIMIT 10`, [desde]),
      pool.query(
        `SELECT s.id, s.total, s.payment_method, s.created_at, u.username,
                (SELECT string_agg(si.name, ', ' ORDER BY si.id) FROM sale_items si WHERE si.sale_id = s.id) AS nombres
         FROM sales s LEFT JOIN users u ON u.id = s.created_by
         WHERE s.created_at > $1::timestamp AND s.created_by IS DISTINCT FROM $2
         ORDER BY s.created_at LIMIT 10`, [desde, req.user.id]),
    ]);
    const ventas = [
      ...o.rows.map((r) => ({
        id: 'o' + r.id, titulo: `Orden nueva #${avisos.numeroOrden(r.id)}`,
        monto: Number(r.total) || 0, que: avisos.queVendio(r.items), quien: r.customer_name || null,
        canal: r.origen === 'fb_marketplace' ? 'FB Marketplace' : String(r.stripe_session_id || '').startsWith('pp_') ? 'PayPal' : 'Página web',
        ruta: '/ordenes', cuando: r.created_at,
      })),
      ...s.rows.map((r) => ({
        id: 'v' + r.id, titulo: 'Venta nueva en el mostrador', monto: Number(r.total) || 0, que: r.nombres || 'Venta', quien: null,
        canal: r.username ? `Mostrador · ${r.username}` : 'Mostrador', ruta: '/ventas', cuando: r.created_at,
      })),
    ].sort((a, b) => (a.cuando < b.cuando ? -1 : 1));
    res.json({ ahora, ventas });
  } catch (e) {
    console.error('[avisos] GET:', e.message);
    res.status(500).json({ error: 'No se pudieron leer los avisos.' });
  }
});

router.get('/push/clave', async (_req, res) => {
  try { res.json({ clave: await avisos.clavePublica() }); } catch (e) { res.status(500).json({ error: 'No hay llave de avisos.' }); }
});

router.get('/push/aparatos', async (req, res) => {
  try { res.json({ aparatos: await avisos.aparatos(req.user.id) }); } catch (e) { res.status(500).json({ error: 'Error al leer los aparatos.' }); }
});

router.post('/push/suscribir', async (req, res) => {
  const s = req.body && req.body.suscripcion;
  const okUrl = s && typeof s.endpoint === 'string' && /^https:\/\//.test(s.endpoint) && s.endpoint.length < 1000;
  if (!okUrl || !s.keys || !s.keys.p256dh || !s.keys.auth) return res.status(400).json({ error: 'Suscripción inválida.' });
  try {
    await avisos.suscribir(req.user.id, s, String((req.body && req.body.aparato) || '').slice(0, 80));
    res.json({ ok: true });
  } catch (e) {
    console.error('[avisos] suscribir:', e.message);
    res.status(500).json({ error: 'No se pudo activar en este aparato.' });
  }
});

router.post('/push/quitar', async (req, res) => {
  try { await avisos.quitar(req.user.id, String((req.body && req.body.endpoint) || '')); res.json({ ok: true }); } catch (e) { res.status(500).json({ error: 'No se pudo quitar.' }); }
});

router.post('/push/probar', async (req, res) => {
  try {
    const r = await avisos.enviar({
      tipo: 'venta', id: 'prueba-' + Date.now(), prueba: true,
      titulo: 'Orden nueva #1001', texto: '$950.96 · iPhone 15 Pro · Aviso de prueba',
      monto: 950.96, linea: 'iPhone 15 Pro · Aviso de prueba', ruta: '/ordenes',
    }, { userId: req.user.id });
    res.json(r);
  } catch (e) {
    console.error('[avisos] probar:', e.message);
    res.status(500).json({ error: 'No se pudo mandar la prueba.' });
  }
});

module.exports = router;

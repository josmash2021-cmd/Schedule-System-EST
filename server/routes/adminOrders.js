/* Órdenes online (compras web por Stripe): /x/s/orders
   Solo lectura y solo admin: se crean solas desde el webhook de checkout y
   los reembolsos/anulaciones se gestionan en el dashboard de Stripe.
   El GET además SINCRONIZA con Stripe antes de responder (auto-importa los
   pagos que falten, p. ej. compras anteriores al webhook), así el panel
   siempre está al día sin intervención del usuario. */
const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('node:crypto');
const multer = require('multer');
const orders = require('../models/orders');
const invoices = require('../models/invoices');
const { buildInvoicePdf } = require('../lib/invoicePdf');
const { buildEvidenciaPdf } = require('../lib/evidenciaPdf');
const proteccion = require('../lib/proteccion');
const metaCapi = require('../lib/metaCapi');
const tracking = require('../lib/tracking');
const email = require('../lib/email');
const { verifyToken, loadUser, requireRole } = require('../middleware/auth');
const { STRIPE_SECRET_KEY, ORDERS_DIR } = require('../config');

// Fotos del equipo antes de enviarlo (protección contra reclamos): volumen de
// Railway, nombre UUID no adivinable (mismo patrón que las de reparaciones).
fs.mkdirSync(ORDERS_DIR, { recursive: true });
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const MAX_FOTOS = 12;
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, ORDERS_DIR),
    filename: (_req, file, cb) => cb(null, crypto.randomUUID() + (EXT[file.mimetype] || '.jpg')),
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 6 },
  fileFilter: (_req, file, cb) => {
    if (EXT[file.mimetype]) cb(null, true);
    else cb(new Error('Solo se permiten fotos JPG, PNG o WEBP.'));
  },
});
const borrarArchivos = (files) => (files || []).forEach((f) => fs.unlink(f.path, () => {}));

const router = express.Router();
router.use(verifyToken, loadUser);

// A lo sumo una sincronización por minuto: abrir Ventas y Dashboard a la vez
// (o recargar seguido) no debe martillar la API de Stripe.
let lastSync = 0;
const SYNC_EVERY_MS = 60 * 1000;

async function syncFromStripe() {
  if (!STRIPE_SECRET_KEY) return;
  if (Date.now() - lastSync < SYNC_EVERY_MS) return;
  lastSync = Date.now();

  const stripe = require('stripe')(STRIPE_SECRET_KEY);
  const { getItem, enrichLineItems } = require('../catalog');
  // Últimas 100 sesiones de checkout: cubre el historial de una tienda
  // pequeña y las compras hechas antes de que existiera el webhook.
  const list = await stripe.checkout.sessions.list({ limit: 100 });
  const existing = new Set(await orders.listSessionIds());
  for (const s of list.data || []) {
    if (s.status !== 'complete' || s.payment_status !== 'paid') continue;
    if (existing.has(s.id)) continue; // ya guardada: no gastar otra llamada
    // Solo importar sesiones de ESTA tienda: nuestro checkout siempre deja
    // metadata.items con ids del catálogo. La misma cuenta de Stripe se usó
    // para otro servicio (AI AETHEL) y esas sesiones NO deben entrar.
    let metaItems = [];
    try { metaItems = JSON.parse((s.metadata && s.metadata.items) || '[]'); } catch (_) { metaItems = []; }
    if (!metaItems.length || !metaItems.some((m) => getItem(String(m && m.id || '')))) continue;
    let items = [];
    try {
      const li = await stripe.checkout.sessions.listLineItems(s.id, { limit: 100 });
      // Precio sin impuesto + línea "Impuestos" aparte (lib/impuestos.js).
      items = require('../lib/impuestos').lineasDeStripe(li.data, s.locale);
      items = enrichLineItems(items, metaItems, s.locale);
    } catch (_) { /* si falla, se guarda sin detalle de líneas */ }
    // Dirección de envío SIN el nombre (va aparte en customer_name).
    let address = null;
    const sd = s.shipping_details;
    if (sd && sd.address) {
      const a = sd.address;
      address = [a.line1, a.line2, [a.city, a.state, a.postal_code].filter(Boolean).join(', ')].filter(Boolean).join(' | ');
    }
    const cd = s.customer_details || {};
    const saved = await orders.createFromStripe({
      sessionId: s.id,
      customerName: sd && sd.name ? sd.name : cd.name,
      email: cd.email,
      phone: cd.phone,
      address,
      items,
      total: (s.amount_total || 0) / 100,
      currency: s.currency,
      createdAt: s.created ? new Date(s.created * 1000) : null, // fecha real del pago
    });
    // Correos de pedido nuevo (dueño + confirmación al cliente) también para
    // órdenes recuperadas por sync — el webhook pudo no haber llegado.
    if (saved) {
      // Protección contra reclamos: términos, 3D Secure y revisión de la tarjeta.
      try { await proteccion.guardarStripe(saved.id, s.id); } catch (e) { console.error('protección del pago:', e.message); }
      email.sendNewOrderEmails(saved).catch((e) => console.error('Order emails failed:', e.message));
      // Meta: si el webhook no llegó, la compra se avisa aquí (mismo eventID;
      // Meta no la cuenta doble). Solo pagos de la última semana.
      if (s.created && Date.now() - s.created * 1000 < 6 * 24 * 3600 * 1000) {
        metaCapi.compra({
          eventId: 'compra-' + s.id,
          valor: (s.amount_total || 0) / 100,
          moneda: s.currency,
          ids: metaItems.map((m) => m && m.id),
          numItems: metaItems.reduce((n, m) => n + (Number(m && m.qty) || 1), 0),
          cuando: s.created * 1000,
          nav: metaCapi.deMetadata(s.metadata),
        });
      }
      // Inventario: descontar stock y guardar el costo real (igual que el
      // webhook; solo si la orden se insertó ahora). metaItems ya viene
      // parseado del filtro de arriba.
      try {
        const costo = await orders.applySaleToInventory(metaItems);
        if (costo > 0) await orders.setCosto(saved.id, costo);
      } catch (e) {
        console.error('No se pudo aplicar la venta al inventario:', e.message);
      }
    }
  }
  // Órdenes de antes de la protección: se completan de a pocas.
  try { await proteccion.completarPendientes(); } catch (e) { console.error('protección pendientes:', e.message); }
}

router.get('/', requireRole('admin'), async (_req, res) => {
  try {
    // La sincronización es best-effort: si Stripe falla, el panel igual
    // muestra lo que ya hay guardado en la base.
    try {
      await syncFromStripe();
    } catch (e) {
      console.error('orders sync error:', e.message);
    }
    res.json({ orders: await orders.listAll() });
  } catch (err) {
    console.error('orders list error:', err.message);
    res.status(500).json({ error: 'Error al listar las órdenes online.' });
  }
});

// POST / — crear orden manual de envío (FB Marketplace). El total se calcula
// server-side a partir de las líneas (nunca se confía en el cliente).
router.post('/', requireRole('admin'), async (req, res) => {
  const b = req.body || {};
  const customerName = String(b.customer_name || '').trim();
  const address = String(b.address || '').trim();
  if (!customerName) return res.status(400).json({ error: 'Falta el nombre del cliente.' });
  if (!address) return res.status(400).json({ error: 'Falta la dirección de envío.' });

  const raw = Array.isArray(b.items) ? b.items : [];
  if (!raw.length) return res.status(400).json({ error: 'Agrega al menos un artículo.' });
  if (raw.length > 50) return res.status(400).json({ error: 'Demasiados artículos en una orden.' });

  const items = [];
  let total = 0;
  for (const it of raw) {
    const name = String(it && it.name || '').trim();
    const qty = Number(it && it.qty);
    const price = Number(it && it.price);
    if (!name) return res.status(400).json({ error: 'Cada artículo necesita descripción.' });
    if (!Number.isInteger(qty) || qty < 1 || qty > 999) return res.status(400).json({ error: 'Cantidad inválida (1–999).' });
    if (!Number.isFinite(price) || price < 0) return res.status(400).json({ error: 'Precio inválido.' });
    items.push({ name, qty, price });
    total += qty * price;
  }
  total = Math.round(total * 100) / 100;

  // Costo de la mercancía (lo que pagó el dueño por lo vendido): lo escribe
  // él en el formulario; sin él, la ganancia de la orden saldría inflada.
  const costo = b.costo === undefined || b.costo === null || b.costo === '' ? 0 : Number(b.costo);
  if (!Number.isFinite(costo) || costo < 0) return res.status(400).json({ error: 'Costo inválido.' });

  try {
    const order = await orders.createManual({
      customer_name: customerName,
      email: String(b.email || '').trim() || null,
      phone: String(b.phone || '').trim() || null,
      address,
      items,
      total,
      costo,
    });
    // Correo de confirmación al cliente con su link de seguimiento (si dio
    // correo); si no, el dueño puede reenviar el link por WhatsApp.
    if (order.email) {
      email.sendNewOrderEmails(order).catch((e) => console.error('Order emails failed:', e.message));
    }
    res.status(201).json({ order });
  } catch (err) {
    console.error('orders create error:', err.message);
    res.status(500).json({ error: 'Error al crear la orden.' });
  }
});

// PATCH /:id — dos usos:
//  a) { tracking_number, carrier } → guarda el tracking y pasa a 'enviado'
//     (si hay AFTERSHIP_API_KEY también lo registra para seguimiento automático).
//  b) { ship_status: 'entregado' } → marca manual (fallback sin API de
//     tracking); al marcar entregado también sale el correo de entrega.
router.patch('/:id', requireRole('admin'), async (req, res) => {
  if (!/^\d+$/.test(String(req.params.id))) return res.status(400).json({ error: 'Orden inválida.' });
  const id = Number(req.params.id);
  const b = req.body || {};

  try {
    // c) { serie } y/o { con_firma } → protección contra reclamos.
    if (b.serie !== undefined || b.con_firma !== undefined) {
      const cambios = {};
      if (b.serie !== undefined) {
        const serie = String(b.serie || '').trim().replace(/\s+/g, ' ').slice(0, 64);
        cambios.serie = serie || null;
      }
      if (b.con_firma !== undefined) cambios.con_firma = Boolean(b.con_firma);
      const order = await orders.updateProteccionManual(id, cambios);
      if (!order) return res.status(404).json({ error: 'Orden no encontrada.' });
      return res.json({ order });
    }

    if (b.ship_status !== undefined) {
      if (!orders.SHIP_STATUSES.includes(b.ship_status)) {
        return res.status(400).json({ error: 'Estado de envío inválido.' });
      }
      const order = await orders.updateShipStatus(id, b.ship_status);
      if (!order) return res.status(404).json({ error: 'Orden no encontrada.' });
      // Marcado manual de entrega: el mismo correo que manda applyUpdate
      // cuando la paquetería reporta Delivered (una sola vez, con flag; si
      // falla el envío no se marca y se reintenta en el próximo guardado).
      if (b.ship_status === 'entregado' && !order.email_delivered) {
        email.sendDeliveredEmail(order)
          .then((ok) => { if (ok) return orders.markEmailSent(id, 'email_delivered'); })
          .catch((e) => console.error('Delivered email failed:', e.message));
      }
      return res.json({ order });
    }

    const trackingNumber = String(b.tracking_number || '').trim();
    const carrier = String(b.carrier || '').trim().toLowerCase();
    if (!trackingNumber) return res.status(400).json({ error: 'Falta el número de tracking.' });
    if (trackingNumber.length > 64) return res.status(400).json({ error: 'Número de tracking demasiado largo.' });

    const trackingId = await tracking.register(trackingNumber, carrier); // null si no hay API key
    let order = await orders.updateTracking(id, {
      tracking_number: trackingNumber,
      carrier: carrier || null,
      tracking_id: trackingId,
    });
    if (!order) return res.status(404).json({ error: 'Orden no encontrada.' });
    // Pagos con PayPal: se le manda el rastreo (lo exige su protección al
    // vendedor). Si PayPal falla, el tracking igual queda guardado.
    if (proteccion.esPaypal(order)) order = await proteccion.subirRastreoPayPal(order);
    // Correo "tu pedido va en camino" al cliente, una sola vez (el flag se
    // marca solo si el correo realmente salió; si falla el envío no se marca
    // y se reintenta en el próximo guardado de tracking).
    if (!order.email_shipped) {
      email.sendTrackingEmail(order)
        .then((ok) => { if (ok) return orders.markEmailSent(id, 'email_shipped'); })
        .catch((e) => console.error('Tracking email failed:', e.message));
    }
    res.json({ order, tracking_activo: Boolean(trackingId) });
  } catch (err) {
    console.error('orders patch error:', err.message);
    res.status(500).json({ error: 'Error al actualizar la orden.' });
  }
});

// POST /:id/send-invoice — envía al cliente su factura por correo con el PDF
// del Bill of Sale adjunto (mismo diseño que el del panel). La factura ya
// existe (se crea sola al registrar la orden); si falta, se crea al vuelo.
router.post('/:id/send-invoice', requireRole('admin'), async (req, res) => {
  if (!/^\d+$/.test(String(req.params.id))) return res.status(400).json({ error: 'Orden inválida.' });
  const id = Number(req.params.id);
  try {
    const order = await orders.findById(id);
    if (!order) return res.status(404).json({ error: 'Orden no encontrada.' });
    if (!order.email) return res.status(400).json({ error: 'La orden no tiene correo del cliente.' });

    const invoice = await invoices.findByOrderId(id) || await invoices.createFromOrder(order);
    const pdf = await buildInvoicePdf(invoice);
    const ok = await email.sendInvoiceEmail(order, invoice, pdf);
    if (!ok) {
      return res.status(502).json({ error: 'No se pudo enviar el correo (revisa GMAIL_USER/GMAIL_APP_PASSWORD en Railway).' });
    }
    res.json({ ok: true, invoice_number: invoice.invoice_number });
  } catch (err) {
    console.error('send-invoice error:', err.message);
    res.status(500).json({ error: 'Error al enviar la factura.' });
  }
});

// ---------- Protección contra reclamos: fotos y paquete de evidencia ----------

// POST /:id/fotos — hasta 6 fotos por vez (campo "fotos"), máx. 12 por orden.
router.post('/:id/fotos', requireRole('admin'), (req, res) => {
  upload.array('fotos', 6)(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.message || 'No se pudieron subir las fotos.' });
    const files = req.files || [];
    if (!files.length) return res.status(400).json({ error: 'No se recibió ninguna foto.' });
    if (!/^\d+$/.test(String(req.params.id))) { borrarArchivos(files); return res.status(400).json({ error: 'Orden inválida.' }); }
    const id = Number(req.params.id);
    try {
      const actual = await orders.findById(id);
      if (!actual) { borrarArchivos(files); return res.status(404).json({ error: 'Orden no encontrada.' }); }
      const ya = Array.isArray(actual.fotos) ? actual.fotos.length : 0;
      if (ya + files.length > MAX_FOTOS) {
        borrarArchivos(files);
        return res.status(400).json({ error: `Máximo ${MAX_FOTOS} fotos por pedido (ya tiene ${ya}).` });
      }
      const order = await orders.addFotos(id, files.map((f) => f.filename));
      res.status(201).json({ order });
    } catch (e) {
      borrarArchivos(files);
      console.error('order fotos error:', e.message);
      res.status(500).json({ error: 'No se pudieron guardar las fotos.' });
    }
  });
});

// DELETE /:id/fotos/:file — quitar una foto (p. ej. salió movida).
router.delete('/:id/fotos/:file', requireRole('admin'), async (req, res) => {
  if (!/^\d+$/.test(String(req.params.id))) return res.status(400).json({ error: 'Orden inválida.' });
  const file = path.basename(String(req.params.file || ''));
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(file)) return res.status(400).json({ error: 'Foto inválida.' });
  try {
    const order = await orders.removeFoto(Number(req.params.id), file);
    if (!order) return res.status(404).json({ error: 'Orden no encontrada.' });
    fs.unlink(path.join(ORDERS_DIR, file), () => {});
    res.json({ order });
  } catch (e) {
    console.error('order foto delete error:', e.message);
    res.status(500).json({ error: 'No se pudo quitar la foto.' });
  }
});

// GET /:id/evidencia.pdf — "Paquete de evidencia" (en inglés: lo lee el
// banco) para subirlo a Stripe o PayPal si hay un reclamo. Relee el pago de
// Stripe para que salga lo más reciente.
router.get('/:id/evidencia.pdf', requireRole('admin'), async (req, res) => {
  if (!/^\d+$/.test(String(req.params.id))) return res.status(400).json({ error: 'Orden inválida.' });
  const id = Number(req.params.id);
  try {
    let order = await orders.findById(id);
    if (!order) return res.status(404).json({ error: 'Orden no encontrada.' });
    if (/^cs_/.test(String(order.stripe_session_id || ''))) {
      try { order = (await proteccion.guardarStripe(id, order.stripe_session_id)) || order; } catch (e) { console.error('evidencia: Stripe', e.message); }
    }
    let invoice = null;
    try { invoice = await invoices.findByOrderId(id); } catch (_) { /* sin factura */ }
    let dropoff = null;
    try {
      const settings = require('../models/settings');
      const d = await settings.getDropoffs();
      dropoff = (d && order.carrier && d[String(order.carrier).toLowerCase()]) || null;
    } catch (_) { /* sin ajustes */ }
    const pdf = await buildEvidenciaPdf(order, { invoice, dropoff, fotosDir: ORDERS_DIR });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Evidence-order-${id}.pdf"`);
    res.send(pdf);
  } catch (e) {
    console.error('evidencia pdf error:', e.message);
    res.status(500).json({ error: 'No se pudo armar el paquete de evidencia.' });
  }
});

module.exports = router;

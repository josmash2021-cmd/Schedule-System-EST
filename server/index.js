const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { PORT, CORS_ORIGIN, ADMIN_PATH, REPAIRS_DIR, INVENTORY_DIR, ORDERS_DIR } = require('./config');
const { initDb } = require('./db');
const slotsRouter = require('./routes/slots');
const appointmentsRouter = require('./routes/appointments');
const stockRouter = require('./routes/publicStock');
const metaFeedRouter = require('./routes/metaFeed');
const paypalRouter = require('./routes/paypal');
const trackRouter = require('./routes/track');
const authRouter = require('./routes/auth');
const { router: checkoutRouter, webhookHandler } = require('./routes/checkout');
const adminAuthRouter = require('./routes/adminAuth');
const adminUsersRouter = require('./routes/adminUsers');
const adminTimeRouter = require('./routes/adminTime');
const adminTasksRouter = require('./routes/adminTasks');
const adminMonitorRouter = require('./routes/adminMonitor');
const adminRepairsRouter = require('./routes/adminRepairs');
const adminInventoryRouter = require('./routes/adminInventory');
const adminAppointmentsRouter = require('./routes/adminAppointments');
const adminSalesRouter = require('./routes/adminSales');
const adminExpensesRouter = require('./routes/adminExpenses');
const adminOrdersRouter = require('./routes/adminOrders');
const orders = require('./models/orders');
const repairs = require('./models/repairs');
const tracking = require('./lib/tracking');
const adminInvoicesRouter = require('./routes/adminInvoices');
const adminCustomersRouter = require('./routes/adminCustomers');
const adminDemoDataRouter = require('./routes/adminDemoData'); // limpieza de datos demo
const adminSettingsRouter = require('./routes/adminSettings'); // ajustes del negocio (oficinas de paquetería)
const vivoRouters = require('./routes/vivo'); // página "En vivo": visitas de la página ahora mismo

const app = express();

app.use(cors({ origin: CORS_ORIGIN }));

// El webhook de Stripe verifica la firma sobre el body CRUDO, por eso
// se registra con express.raw ANTES del parser JSON global.
app.post('/api/checkout/webhook', express.raw({ type: 'application/json' }), webhookHandler);

app.use(express.json({
  // Guardar el body crudo SOLO del webhook de Instagram: la verificación de
  // firma X-Hub-Signature-256 (HMAC-SHA256) necesita los bytes exactos.
  verify: (req, _res, buf) => {
    if (req.originalUrl?.startsWith('/api/instagram/webhook')) req.rawBody = buf;
  }
}));

// Webhook de Instagram del bot Angel (server/ig-bot/igWebhook.js, módulo ESM).
// Va DESPUÉS del express.json() global y nunca debe tumbar el servidor.
import('./ig-bot/igWebhook.js')
  .then((m) => app.use(m.default || m.router))
  .catch((err) => console.error('[ig] No se pudo montar el webhook de Instagram:', err.message));

// Chat inteligente de la página (botón 24/7, assets/chat.js): mismo cerebro
// que Instagram con el canal 'web' (server/web-chat/, módulo ESM). Nunca debe
// tumbar el servidor.
import('./web-chat/router.js')
  .then((m) => app.use('/api/chat', m.crearRouter({ pool: require('./db').pool })))
  .catch((err) => console.error('[web-chat] No se pudo montar el chat de la página:', err.message));

// Servir frontend estático desde server/public/
app.use(express.static(path.join(__dirname, 'public')));

// Rutas explícitas para cada página HTML (clean URLs en inglés)
const htmlRoutes = {
  '/': 'index.html',
  '/products': 'products.html',
  '/macbook-air-13': 'macbook-air-13.html',
  // MACBOOKS_NUEVAS_INICIO
  '/macbook-air-2019': 'macbook-air-2019.html',
  '/macbook-air-2020': 'macbook-air-2020.html',
  '/macbook-air-2022': 'macbook-air-2022.html',
  '/macbook-air-2023': 'macbook-air-2023.html',
  '/macbook-air-2024': 'macbook-air-2024.html',
  '/macbook-air-2025': 'macbook-air-2025.html',
  '/macbook-air-2026': 'macbook-air-2026.html',
  '/macbook-pro-14-touch-2026': 'macbook-pro-14-touch-2026.html',
  '/macbook-pro-16-touch-2026': 'macbook-pro-16-touch-2026.html',
  '/macbook-pro-2022': 'macbook-pro-2022.html',
  '/macbook-pro-2023': 'macbook-pro-2023.html',
  '/macbook-pro-2024': 'macbook-pro-2024.html',
  '/macbook-pro-2025': 'macbook-pro-2025.html',
  '/macbook-pro-2026': 'macbook-pro-2026.html',
  // MACBOOKS_NUEVAS_FIN
  '/macbook-pro-2020': 'macbook-pro-2020.html',
  '/macbook-pro-2019': 'macbook-pro-2019.html',
  '/macbook-neo-2026': 'macbook-neo-2026.html',
  '/ipad-air-1': 'ipad-air-1.html',
  // IPADS_NUEVAS_INICIO
  '/ipad-7-2019': 'ipad-7-2019.html',
  '/ipad-8-2020': 'ipad-8-2020.html',
  '/ipad-9-2021': 'ipad-9-2021.html',
  '/ipad-air-4-2020': 'ipad-air-4-2020.html',
  '/ipad-air-5-2022': 'ipad-air-5-2022.html',
  '/ipad-air-m2-2024': 'ipad-air-m2-2024.html',
  '/ipad-air-m3-2025': 'ipad-air-m3-2025.html',
  '/ipad-air-m4-2026': 'ipad-air-m4-2026.html',
  '/ipad-pro-m1-2021': 'ipad-pro-m1-2021.html',
  '/ipad-pro-m2-2022': 'ipad-pro-m2-2022.html',
  '/ipad-pro-m4-2024': 'ipad-pro-m4-2024.html',
  '/ipad-pro-m5-2025': 'ipad-pro-m5-2025.html',
  // IPADS_NUEVAS_FIN
  '/ipad-10-2022': 'ipad-10-2022.html',
  '/ipad-2025-a16': 'ipad-2025-a16.html',
  '/hp-15-i5-13': 'hp-15-i5-13.html',
  '/hp-15-pentium': 'hp-15-pentium.html',
  '/victus-gaming': 'victus-gaming.html',
  '/alienware-16-aurora': 'alienware-16-aurora.html',
  '/iphone-15-pro': 'iphone-15-pro.html',
  '/airpods-max-pink': 'airpods-max-pink.html',
  '/cart': 'cart.html',
  '/success': 'success.html',
  '/track': 'track.html',
  '/book-appointment': 'book-appointment.html',
  '/terms': 'terms.html',
  '/repair-terms': 'repair-terms.html',
  '/privacy': 'privacy.html',
  '/reviews': 'reviews.html',
};

for (const [route, file] of Object.entries(htmlRoutes)) {
  app.get(route, (_req, res) => {
    res.sendFile(path.join(__dirname, 'public', file));
  });
}

// Redirecciones permanentes de las rutas antiguas en español
const legacyRedirects = {
  '/productos': '/products',
  '/carrito': '/cart',
  '/solicitud-servicio': '/book-appointment',
  '/terminos': '/terms',
  '/politicas': '/privacy',
};

for (const [oldPath, newPath] of Object.entries(legacyRedirects)) {
  app.get(oldPath, (_req, res) => res.redirect(301, newPath));
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

// Vinculación del bot de WhatsApp: muestra el QR actual como imagen real
// (el de los logs es difícil de escanear y caduca en segundos). La página
// se auto-recarga cada 15s hasta que el bot queda conectado.
// SEGURIDAD: este QR vincula el WhatsApp del negocio — quien lo escanee se
// vuelve el bot. Las dos rutas exigen ?key=QR_ADMIN_KEY (env) en producción.
let waBot = null;

const crypto = require('node:crypto');

function qrAutorizado(req) {
  const esperada = process.env.QR_ADMIN_KEY || '';
  if (!esperada) {
    // Sin clave configurada: solo se permite en desarrollo.
    return process.env.NODE_ENV !== 'production';
  }
  const a = Buffer.from(String(req.query.key || ''));
  const b = Buffer.from(esperada);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

app.get('/bot-qr', (req, res) => {
  if (!qrAutorizado(req)) return res.status(403).send('No autorizado.');
  const qr = waBot?.obtenerQR?.() || null;
  const keyParam = process.env.QR_ADMIN_KEY ? `?key=${encodeURIComponent(String(req.query.key || ''))}` : '';
  res.type('html').send(`<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Vincular WhatsApp — Bot</title>
<style>body{font-family:sans-serif;text-align:center;padding:2rem;background:#111;color:#eee}
img{background:#fff;padding:16px;border-radius:12px;max-width:90vw}</style></head>
<body>
${qr
    ? `<h2>Escanea este QR con WhatsApp</h2><p>Dispositivos vinculados → Vincular dispositivo (se actualiza solo cada 15s)</p><img src="/bot-qr.png${keyParam}" alt="QR de vinculación">`
    : '<h2>✅ Bot conectado (o sin QR pendiente)</h2><p>Si el bot está esperando vinculación, el QR aparecerá aquí en unos segundos.</p>'}
<script>setTimeout(() => location.reload(), 15000)</script>
</body></html>`);
});

app.get('/bot-qr.png', async (req, res) => {
  if (!qrAutorizado(req)) return res.status(403).json({ error: 'No autorizado.' });
  const qr = waBot?.obtenerQR?.() || null;
  if (!qr) return res.status(404).json({ error: 'No hay QR pendiente (bot conectado o aún no generado).' });
  try {
    const QRCode = require('qrcode');
    const png = await QRCode.toBuffer(qr, { scale: 10, margin: 2 });
    res.type('png').send(png);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.use('/api/slots', slotsRouter);
app.use('/api/appointments', appointmentsRouter);
app.use('/api/stock', stockRouter);
// Feed de productos para el catálogo de Meta (Facebook/Instagram).
app.use('/api/meta', metaFeedRouter);
// Pagos con PayPal / PayPal Credit (alternativa al checkout de Stripe).
app.use('/api/paypal', paypalRouter);
// Seguimiento público de pedidos (link secreto que recibe el cliente).
app.use('/api/track', trackRouter);
app.use('/api/auth', authRouter);
app.use('/api/checkout', checkoutRouter);
// Pulso de las visitas (assets/vivo.js) para la página "En vivo" del panel.
app.use('/api/vivo', vivoRouters.publico);

// ===== Panel de back-office (rutas ofuscadas bajo /x/*) =====
// Assets compilados del panel (JS/CSS). Sin índice de directorio.
const ADMIN_DIST = path.join(__dirname, 'admin-dist');
app.use('/x/static', express.static(ADMIN_DIST, { index: false }));

app.use('/x/s/auth', adminAuthRouter);
app.use('/x/s/users', adminUsersRouter);
app.use('/x/s/time', adminTimeRouter);
app.use('/x/s/tasks', adminTasksRouter);
app.use('/x/s/live', adminMonitorRouter);
// Fotos de reparaciones e inventario (nombres UUID no adivinables). Deben ir
// ANTES de los routers para que no capturen /:id las rutas estáticas.
app.use('/x/s/repairs/photo', express.static(REPAIRS_DIR, { index: false, fallthrough: true, maxAge: '7d' }));
app.use('/x/s/repairs', adminRepairsRouter);
app.use('/x/s/inventory/photos', express.static(INVENTORY_DIR, { index: false, fallthrough: true, maxAge: '7d' }));
app.use('/x/s/inventory', adminInventoryRouter);
// Citas desde el panel: crear/listar lo pueden hacer admin y trabajadores.
app.use('/x/s/appointments', adminAppointmentsRouter);
// Ventas directas: registrar (admin + trabajadores), listar/anular (admin).
app.use('/x/s/sales', adminSalesRouter);
app.use('/x/s/expenses', adminExpensesRouter);
// Órdenes online (Stripe): solo lectura, solo admin. Las fotos del equipo
// antes de enviarlo (protección contra reclamos) van ANTES del router.
app.use('/x/s/orders/photo', express.static(ORDERS_DIR, { index: false, fallthrough: true, maxAge: '7d' }));
app.use('/x/s/orders', adminOrdersRouter);
app.use('/x/s/invoices', adminInvoicesRouter);
// Clientes: base de datos de compradores agregada desde las facturas.
app.use('/x/s/customers', adminCustomersRouter);
app.use('/x/s/demo-data', adminDemoDataRouter); // solo consulta/borra los datos demo
app.use('/x/s/settings', adminSettingsRouter);
app.use('/x/s/vivo', vivoRouters.panel);
app.use('/x/s/asistente', require('./asistente'));
app.use('/x/s/avisos', require('./routes/adminAvisos')); // avisos de venta "¡Cha-ching!" (server/lib/avisos.js) // la burbuja del panel (admin-app/src/components/asistente)

// Entrada del panel tras el slug secreto. Slug incorrecto → next() → 404 por
// defecto, idéntico a cualquier ruta desconocida (sin pistas). El bundle es
// solo obscuridad; la seguridad real es el login (cuentas con hash + roles).
function slugOk(slug) {
  if (!ADMIN_PATH) return false;
  const a = Buffer.from(String(slug || ''));
  const b = Buffer.from(String(ADMIN_PATH));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
// Service worker de los avisos de venta (admin-app/public/sw-avisos.js). Va en
// /x/ para que cubra el panel (/x/<slug>) y pueda pasarle el aviso si está a
// la vista; no guarda nada en caché (no intercepta pedidos).
app.get('/x/sw-avisos.js', (req, res) => {
  const f = path.join(ADMIN_DIST, 'sw-avisos.js');
  if (!fs.existsSync(f)) return res.status(404).end();
  res.set({ 'Service-Worker-Allowed': '/x/', 'Cache-Control': 'no-cache', 'Content-Type': 'text/javascript; charset=utf-8' });
  return res.sendFile(f);
});

// Manifiesto para instalar el panel como app (en iPhone los avisos push solo
// llegan a una app agregada a la pantalla de inicio). Lleva el slug en
// start_url, por eso no es un archivo público.
app.get('/x/:slug/app.webmanifest', (req, res, next) => {
  if (!slugOk(req.params.slug)) return next();
  res.set({ 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-cache' });
  res.type('application/manifest+json').send(JSON.stringify({
    name: 'ElectronicST · Panel',
    short_name: 'ElectronicST',
    start_url: `/x/${req.params.slug}`,
    scope: '/x/',
    display: 'standalone',
    background_color: '#0a0a0a',
    theme_color: '#0a0a0a',
    icons: [
      { src: '/x/static/img/app-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/x/static/img/app-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }));
});

app.get('/x/:slug', (req, res, next) => {
  if (!slugOk(req.params.slug)) return next();
  res.set('X-Robots-Tag', 'noindex, nofollow');
  const indexFile = path.join(ADMIN_DIST, 'index.html');
  if (!fs.existsSync(indexFile)) {
    return res.status(503).type('text/plain').send('Panel no disponible (build pendiente).');
  }
  return res.sendFile(indexFile);
});

// Audios de bienvenida por voz (wa-bot/src/voz.js los cachea en
// DATA_DIR/voz). Instagram los necesita por URL pública para adjuntarlos.
app.use('/voz', express.static(path.join(process.env.DATA_DIR || path.join(__dirname, 'wa-bot', 'data'), 'voz')));

app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Error interno del servidor.' });
});

async function start() {
  await initDb();
  // Costo real de órdenes web viejas (contabilidad; no toca stock).
  orders.backfillCosts()
    .then((n) => { if (n) console.log(`[orders] Costo calculado para ${n} órdenes viejas.`); })
    .catch((e) => console.error('[orders] backfill de costos falló:', e.message));
  app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });

  // Job de rastreo de envíos: cada 15 min revisa las órdenes con tracking
  // activo Y los repuestos de reparaciones en camino al taller. Con proveedor
  // configurado (AfterShip/USPS) es el RESPALDO de su
  // webhook; sin proveedor, aplica la regla del dueño: 24 h después de cargar
  // el tracking (shipped_at), se marca 'InTransit' sola — de ahí en
  // adelante (OutForDelivery/Delivered en órdenes) el dueño lo actualiza a mano.
  // Un fallo no tumba el server.
  const AUTO_TRANSIT_MS = 24 * 60 * 60 * 1000;
  const checkDeliveries = async () => {
    try {
      const inTransit = await orders.listInTransit();
      for (const o of inTransit) {
        if (tracking.enabled()) {
          // Con AfterShip, órdenes viejas sin tracking_id (guardadas antes de
          // configurar la key) se auto-registran aquí para empezar a sincronizar.
          if (!o.tracking_id && process.env.AFTERSHIP_API_KEY) {
            const tid = await tracking.register(o.tracking_number, o.carrier);
            if (tid) {
              const upd = await orders.updateTracking(o.id, {
                tracking_number: o.tracking_number, carrier: o.carrier, tracking_id: tid,
              });
              if (upd) o.tracking_id = upd.tracking_id;
            }
          }
          const s = await tracking.getStatus(o.tracking_id || o.tracking_number);
          if (s && s.tag) {
            await tracking.applyUpdate(o, s);
            continue;
          }
        }
        // Sin dato del proveedor: 24 h tras 'enviado' → 'InTransit' (una vez;
        // applyUpdate manda el correo de tránsito y avisa por SSE).
        if (!o.ship_tag && o.shipped_at &&
            Date.now() - new Date(o.shipped_at).getTime() >= AUTO_TRANSIT_MS) {
          await tracking.applyUpdate(o, { tag: 'InTransit' });
          console.log(`[tracking] Orden #${o.id} marcada 'InTransit' por regla de 24 h.`);
        }
      }
      // Repuestos de reparaciones en camino al taller: mismo sistema
      // (applyRepairUpdate guarda tag/fecha, avisa por SSE y, al llegar la
      // pieza — tag Delivered —, manda el correo "the part has arrived").
      const parts = await repairs.listPartsInTransit();
      for (const t of parts) {
        if (tracking.enabled()) {
          // Tickets viejos sin tracking_id (guardados antes de esta función o
          // sin key al guardarlos) se auto-registran aquí con AfterShip.
          if (!t.tracking_id && process.env.AFTERSHIP_API_KEY) {
            const tid = await tracking.register(t.tracking_number, t.carrier);
            if (tid) {
              await repairs.setTrackingId(t.id, tid);
              t.tracking_id = tid;
            }
          }
          const s = await tracking.getStatus(t.tracking_id || t.tracking_number);
          if (s && s.tag) {
            await tracking.applyRepairUpdate(t, s);
            continue;
          }
        }
        // Sin dato del proveedor: 24 h tras cargar el tracking → 'InTransit'.
        if (!t.ship_tag && t.shipped_at &&
            Date.now() - new Date(t.shipped_at).getTime() >= AUTO_TRANSIT_MS) {
          await tracking.applyRepairUpdate(t, { tag: 'InTransit' });
          console.log(`[tracking] Repuesto de reparación #${t.id} 'InTransit' por regla de 24 h.`);
        }
      }
    } catch (e) {
      console.error('[tracking] Error revisando entregas:', e.message);
    }
  };
  setInterval(checkDeliveries, 15 * 60 * 1000).unref();
  setTimeout(checkDeliveries, 60 * 1000).unref(); // primera pasada al minuto

  // Bot de WhatsApp (Angel, server/wa-bot/): APAGADO. El dueño (2026-12-07):
  // "no habrá WhatsApp, solo mensaje de texto al (385) 461-2042". Solo arranca
  // si alguien pone WHATSAPP_BOT=on a propósito. Un fallo del bot no tumba la web.
  if (process.env.WHATSAPP_BOT === 'on') {
    import('./wa-bot/index.js')
      .then((m) => { waBot = m; m.iniciarBotSeguro(); })
      .catch((err) => console.error('[bot] No se pudo iniciar:', err.message));
  }
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

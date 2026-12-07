/* API de conversiones de Meta (2026-12-05, el dueño dio el token).
   El servidor le avisa a Meta de cada COMPRA de la página (tarjeta y PayPal)
   y, desde 2026-12-06, también de cada vez que alguien EMPIEZA A PAGAR
   (InitiateCheckout: Meta pedía "cobertura" de ese evento en Diagnóstico),
   aunque el navegador del cliente bloquee el píxel o cierre la pestaña antes
   de ver "pago completado". Meta junta este aviso con el del píxel
   (assets/pixel.js → success.html) porque los dos llevan el mismo eventID:
   'compra-<id del pago>' (sesión de Stripe o orden de PayPal). Para "empezó
   a pagar" el id lo crea el carrito (cart.js → 'ini-…') y lo manda tanto al
   píxel como al servidor (campo `ini` del pedido).
   Mismos datos que el píxel y NADA más (política de privacidad): las cookies
   del píxel (_fbp/_fbc), la IP y el navegador del cliente al empezar a pagar,
   el monto y los productos. Nunca nombre, correo, teléfono ni dirección.
   Si el cliente apagó el píxel (botón de la política o Global Privacy
   Control), tampoco se manda desde aquí.
   Variables: META_CAPI_TOKEN (sin ella no hace nada), META_PIXEL_ID,
   META_GRAPH_VERSION, META_TEST_EVENT_CODE (solo para "Probar eventos"). */
const PIXEL_ID = process.env.META_PIXEL_ID || '601034095793091';
const VERSION = process.env.META_GRAPH_VERSION || 'v24.0';
const SITIO = 'https://electronicservicetechnology.com';

const token = () => process.env.META_CAPI_TOKEN || '';
const activo = () => Boolean(token());

function cookie(req, nombre) {
  const c = String((req && req.headers && req.headers.cookie) || '');
  const m = c.match(new RegExp('(?:^|;\\s*)' + nombre + '=([^;]+)'));
  return m ? decodeURIComponent(m[1]) : null;
}

// IP del cliente: Vercel la pone primero en x-forwarded-for (detrás vienen
// los proxys). Solo sirve para que Meta reconozca la visita.
function ipCliente(req) {
  const h = (req && req.headers) || {};
  const xff = String(h['x-vercel-forwarded-for'] || h['x-forwarded-for'] || h['x-real-ip'] || '')
    .split(',').map((s) => s.trim()).filter(Boolean);
  const ip = xff[0] || (req && req.socket && req.socket.remoteAddress) || '';
  return /^[0-9a-f.:]{3,45}$/i.test(ip) ? ip : null;
}

// Lo del navegador al empezar a pagar (la petición viene del cliente).
function datosNavegador(req) {
  const h = (req && req.headers) || {};
  const no = h['sec-gpc'] === '1' || Boolean(req && req.body && req.body.nopx);
  if (no) return { no: true };
  const fbp = cookie(req, '_fbp');
  const fbc = cookie(req, '_fbc');
  return {
    fbp: fbp && /^fb\.\d\.\d+\.\d+$/.test(fbp) ? fbp : null,
    fbc: fbc && /^fb\.\d\.\d+\.[\w-]{1,400}$/.test(fbc) ? fbc : null,
    ip: ipCliente(req),
    ua: String(h['user-agent'] || '').slice(0, 450) || null,
  };
}

// Para la metadata de la sesión de Stripe (valores de máx. 500 caracteres):
// el webhook la lee después, cuando el pago ya se hizo.
function aMetadata(nav) {
  if (!nav || nav.no) return { px_no: '1' };
  const m = {};
  if (nav.fbp) m.px_fbp = nav.fbp;
  if (nav.fbc) m.px_fbc = nav.fbc.slice(0, 480);
  if (nav.ip) m.px_ip = nav.ip;
  if (nav.ua) m.px_ua = nav.ua;
  return m;
}
function deMetadata(md) {
  const x = md || {};
  if (x.px_no === '1') return { no: true };
  return { fbp: x.px_fbp || null, fbc: x.px_fbc || null, ip: x.px_ip || null, ua: x.px_ua || null };
}

// Id de "empezó a pagar" que manda el carrito (si no es válido, no se usa).
function idInicio(req) {
  const v = String((req && req.body && req.body.ini) || '');
  return /^ini-[a-z0-9]{8,40}$/i.test(v) ? v : null;
}

// Un evento a Meta. c = { eventId, valor, moneda, ids, numItems, cuando (ms), nav }
// Devuelve true si Meta lo recibió. Nunca lanza: un pago no depende de esto.
async function enviar(nombre, pagina, que, c) {
  try {
    const nav = c && c.nav;
    if (!activo() || !nav || nav.no) return false;
    if (!nav.ua && !nav.fbp) return false; // sin nada para reconocer la visita
    const ahora = Math.floor(Date.now() / 1000);
    let t = Math.floor((Number(c.cuando) || Date.now()) / 1000);
    if (t > ahora || ahora - t > 6 * 24 * 3600) t = ahora; // Meta acepta hasta 7 días atrás
    const user_data = {};
    if (nav.ip) user_data.client_ip_address = nav.ip;
    if (nav.ua) user_data.client_user_agent = nav.ua;
    if (nav.fbp) user_data.fbp = nav.fbp;
    if (nav.fbc) user_data.fbc = nav.fbc;
    const evento = {
      event_name: nombre,
      event_time: t,
      event_id: c.eventId,
      action_source: 'website',
      event_source_url: SITIO + pagina,
      user_data,
      custom_data: {
        currency: String(c.moneda || 'usd').toUpperCase(),
        value: Math.round((Number(c.valor) || 0) * 100) / 100,
        content_ids: (c.ids || []).map(String).filter(Boolean),
        content_type: 'product',
        num_items: Number(c.numItems) || undefined,
      },
    };
    const body = new URLSearchParams({ data: JSON.stringify([evento]), access_token: token() });
    if (process.env.META_TEST_EVENT_CODE) body.set('test_event_code', process.env.META_TEST_EVENT_CODE);
    const r = await fetch(`https://graph.facebook.com/${VERSION}/${PIXEL_ID}/events`, { method: 'POST', body });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      console.error(`[meta] la API de conversiones rechazó ${que}`, c.eventId + ':', JSON.stringify(d).slice(0, 300));
      return false;
    }
    console.log(`[meta] ${que} enviada a Meta:`, c.eventId, '(' + (d.events_received || 0) + ' evento)');
    return true;
  } catch (e) {
    console.error(`[meta] no se pudo mandar ${que}:`, e.message);
    return false;
  }
}

const compra = (c) => enviar('Purchase', '/success', 'la compra', c);
const inicioPago = (c) => enviar('InitiateCheckout', '/cart', 'el inicio de pago', c);

module.exports = { activo, datosNavegador, aMetadata, deMetadata, compra, inicioPago, idInicio, PIXEL_ID };

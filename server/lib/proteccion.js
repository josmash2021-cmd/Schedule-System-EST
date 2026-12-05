/* Protección contra reclamos y contracargos (2026-12-05).
   - leerStripe(sessionId): lo que el pago con tarjeta deja como prueba —
     términos aceptados en la casilla de Stripe Checkout, 3D Secure (el banco
     confirmó al cliente), revisión del código de seguridad y del código
     postal, y el riesgo que calculó Stripe Radar.
   - guardarStripe(orderId, sessionId): lo lee y lo guarda en
     online_orders.proteccion (webhook, sync del panel y paquete de evidencia).
   - subirRastreoPayPal(order): manda el número de rastreo a PayPal al
     guardarlo; PayPal lo exige para la protección al vendedor.
   Nada de esto bloquea una venta: si falla, se registra en el log y sigue. */
const orders = require('../models/orders');
const { STRIPE_SECRET_KEY } = require('../config');
const paypalApi = require('./paypalApi');

let stripeCli = null;
function stripe() {
  if (!STRIPE_SECRET_KEY) return null;
  if (!stripeCli) stripeCli = require('stripe')(STRIPE_SECRET_KEY);
  return stripeCli;
}

const MARCAS = {
  visa: 'Visa', mastercard: 'Mastercard', amex: 'American Express', discover: 'Discover',
  diners: 'Diners Club', jcb: 'JCB', unionpay: 'UnionPay',
};
const CHECK = (v) => (v === 'pass' ? 'ok' : v === 'fail' ? 'fallo' : null);
const RIESGO = { normal: 'normal', elevated: 'elevado', highest: 'alto' };
// 3D Secure: 'authenticated' = el banco confirmó al cliente; 'attempt_acknowledged'
// = se intentó y el banco no lo ofrece (la responsabilidad igual pasa al banco).
const TRES_DS = { authenticated: 'verificado', attempt_acknowledged: 'intentado', failed: 'fallo' };

async function leerStripe(sessionId) {
  const st = stripe();
  if (!st || !/^cs_/.test(String(sessionId || ''))) return null;
  const s = await st.checkout.sessions.retrieve(sessionId, { expand: ['payment_intent.latest_charge'] });
  const pi = s.payment_intent && typeof s.payment_intent === 'object' ? s.payment_intent : null;
  const ch = pi && pi.latest_charge && typeof pi.latest_charge === 'object' ? pi.latest_charge : null;
  const pmd = (ch && ch.payment_method_details) || {};
  const card = pmd.card || null;
  const tds = card && card.three_d_secure;
  const pagadoAt = ch && ch.created ? new Date(ch.created * 1000).toISOString() : null;
  return {
    revisado_at: new Date().toISOString(),
    metodo: pmd.type || null, // card, link, klarna, affirm, cashapp…
    pagado_at: pagadoAt,
    terminos_at: s.consent && s.consent.terms_of_service === 'accepted'
      ? (pagadoAt || new Date(s.created * 1000).toISOString()) : null,
    tres_ds: tds ? (TRES_DS[tds.result] || null) : null,
    tres_ds_resultado: tds ? tds.result || null : null,
    tres_ds_flujo: tds ? tds.authentication_flow || null : null, // challenge | frictionless
    wallet: card && card.wallet ? card.wallet.type || null : null, // apple_pay, google_pay…
    tarjeta: card ? `${MARCAS[card.brand] || card.brand || 'Card'} •••• ${card.last4 || '····'}` : null,
    pais_tarjeta: card ? card.country || null : null,
    cvc: card ? CHECK(card.checks && card.checks.cvc_check) : null,
    postal: card ? CHECK(card.checks && card.checks.address_postal_code_check) : null,
    riesgo: ch && ch.outcome ? (RIESGO[ch.outcome.risk_level] || null) : null,
    cargo_id: ch ? ch.id : null,
  };
}

async function guardarStripe(orderId, sessionId) {
  const datos = await leerStripe(sessionId);
  if (!datos) return null;
  return orders.mergeProteccion(orderId, datos);
}

// Órdenes viejas de Stripe sin estos datos: se completan de a pocas cada vez
// que el panel sincroniza (máx. 10 por vuelta, para no martillar a Stripe).
async function completarPendientes() {
  if (!stripe()) return;
  const lista = await orders.listStripeSinProteccion(10);
  for (const o of lista) {
    try {
      await guardarStripe(o.id, o.stripe_session_id);
    } catch (e) {
      // Sesión de otra cuenta o borrada: se marca revisada para no reintentar.
      await orders.mergeProteccion(o.id, { revisado_at: new Date().toISOString(), error: String(e.message || e).slice(0, 160) })
        .catch(() => {});
    }
  }
}

// ---------- PayPal: mandar el rastreo ----------

const CARRIER_PP = { usps: 'USPS', ups: 'UPS', fedex: 'FEDEX', dhl: 'DHL' };
const esPaypal = (o) => String((o && o.stripe_session_id) || '').startsWith('pp_');

async function capturaPayPal(token, ppId) {
  const r = await fetch(`${paypalApi.API_BASE}/v2/checkout/orders/${ppId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('PayPal GET order HTTP ' + r.status);
  const pu = (d.purchase_units || [])[0] || {};
  return (pu.payments && pu.payments.captures && pu.payments.captures[0]) || null;
}

// Devuelve la orden actualizada (o la misma si no aplica o falló).
async function subirRastreoPayPal(order) {
  if (!order || !esPaypal(order) || !order.tracking_number || !paypalApi.configured()) return order;
  const pp = (order.proteccion && order.proteccion.paypal) || {};
  if (pp.rastreo_numero === order.tracking_number) return order; // ya se mandó este número
  const ppId = order.stripe_session_id.slice(3);
  try {
    const token = await paypalApi.getAccessToken();
    let captureId = pp.capture_id;
    const extra = {};
    if (!captureId) {
      // Pedido de antes de guardar el capture_id: se lee de PayPal.
      const cap = await capturaPayPal(token, ppId);
      captureId = cap && cap.id;
      if (cap && cap.seller_protection) extra.proteccion = cap.seller_protection.status || null;
    }
    if (!captureId) throw new Error('PayPal no devolvió el id del cobro.');
    const carrier = CARRIER_PP[String(order.carrier || '').toLowerCase()] || 'OTHER';
    const body = {
      capture_id: captureId,
      tracking_number: order.tracking_number,
      carrier,
      notify_payer: false, // el cliente ya recibe nuestro correo con el rastreo
      ...(carrier === 'OTHER' ? { carrier_name_other: String(order.carrier || 'Other').slice(0, 60) } : {}),
    };
    const r = await fetch(`${paypalApi.API_BASE}/v2/checkout/orders/${ppId}/track`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!r.ok) {
      const t = await r.text().catch(() => '');
      throw new Error('PayPal track HTTP ' + r.status + ' ' + t.slice(0, 200));
    }
    return (await orders.mergeProteccion(order.id, {
      ...extra, capture_id: captureId, rastreo_at: new Date().toISOString(),
      rastreo_numero: order.tracking_number, rastreo_error: null,
    }, 'paypal')) || order;
  } catch (e) {
    console.error('[paypal] no se pudo mandar el rastreo de la orden', order.id + ':', e.message);
    try {
      return (await orders.mergeProteccion(order.id, { rastreo_error: String(e.message).slice(0, 200) }, 'paypal')) || order;
    } catch (_) {
      return order;
    }
  }
}

module.exports = { leerStripe, guardarStripe, completarPendientes, subirRastreoPayPal, esPaypal };

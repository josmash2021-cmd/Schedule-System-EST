const twilio = require('twilio');
const {
  TWILIO_ACCOUNT_SID,
  TWILIO_AUTH_TOKEN,
  TWILIO_SMS_FROM,
  OWNER_PHONE,
  CALLMEBOT_API_KEY,
} = require('./config');

const STORE_ADDRESS = '3659 Lorna Rd Suite 157, Hoover, AL 35216';
const STORE_PHONE = '(205) 573-7840';

const twilioClient = TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN
  ? twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
  : null;

function toE164(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  if (digits.length > 0) return `+${digits}`;
  return null;
}

async function sendSMS(to, body) {
  if (!twilioClient || !TWILIO_SMS_FROM) {
    console.log('Twilio SMS not configured. Skipping SMS.');
    return;
  }
  const toNumber = toE164(to);
  if (!toNumber) {
    console.log('Invalid phone number for SMS:', to);
    return;
  }

  try {
    const message = await twilioClient.messages.create({
      from: TWILIO_SMS_FROM,
      to: toNumber,
      body,
    });
    console.log('SMS sent. SID:', message.sid);
  } catch (err) {
    console.error('Failed to send SMS:', err.message);
  }
}

async function sendOwnerSMSNotification(cita) {
  if (!OWNER_PHONE) return;

  const text = [
    'Nueva cita registrada',
    '',
    `Cliente: ${cita.nombre || '-'}`,
    `Telefono: ${cita.telefono || '-'}`,
    `Fecha: ${cita.fecha || '-'}`,
    `Hora: ${cita.hora || '-'}`,
    `Servicio: ${cita.servicio || '-'}`,
    cita.correo ? `Correo: ${cita.correo}` : '',
    '',
    `ElectronicST - ${STORE_ADDRESS}`,
  ].join('\n');

  await sendSMS(OWNER_PHONE, text);
}

async function sendClientSMSConfirmation(cita) {
  if (!cita.telefono) return;

  const text = [
    `Hola ${cita.nombre || 'Cliente'},`,
    '',
    'Tu cita con ElectronicST ha sido registrada.',
    '',
    `Fecha: ${cita.fecha || '-'}`,
    `Hora: ${cita.hora ? formatHora(cita.hora) : '-'}`,
    `Servicio: ${cita.servicio || '-'}`,
    '',
    `Direccion: ${STORE_ADDRESS}`,
    `Tienda: ${STORE_PHONE}`,
    '',
    'Un agente te contactara pronto para confirmar tu cita.',
    '',
    'Responde STOP para cancelar mensajes. Responde HELP para ayuda.',
    'Msg & data rates may apply.',
  ].join('\n');

  await sendSMS(cita.telefono, text);
}

function formatHora(hhmm) {
  if (!hhmm) return '-';
  let [h, m] = String(hhmm).split(':').map(Number);
  const ampm = h >= 12 ? 'p.m.' : 'a.m.';
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, '0')} ${ampm}`;
}

// WhatsApp al dueño vía CallMeBot (canal activo mientras el SMS espera A2P)
async function sendOwnerWhatsAppNotification(cita) {
  if (!OWNER_PHONE || !CALLMEBOT_API_KEY) return;

  const text = [
    '*Nueva cita registrada*',
    '',
    `Cliente: ${cita.nombre || '-'}`,
    `Telefono: ${cita.telefono || '-'}`,
    `Fecha: ${cita.fecha || '-'}`,
    `Hora: ${cita.hora || '-'}`,
    `Servicio: ${cita.servicio || '-'}`,
    cita.correo ? `Correo: ${cita.correo}` : '',
    '',
    `ElectronicST - ${STORE_ADDRESS}`,
  ].join('\n');

  try {
    const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(OWNER_PHONE)}&text=${encodeURIComponent(text)}&apikey=${encodeURIComponent(CALLMEBOT_API_KEY)}`;
    // Sin timeout, un cuelgue de CallMeBot deja la promesa pendiente para
    // siempre acumulando handles con cada cita.
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    console.log('WhatsApp al dueño encolado (CallMeBot).');
  } catch (err) {
    console.error('Failed to send WhatsApp:', err.message);
  }
}

// Notificación al dueño cuando se completa un pago por Stripe.
// order: { total, currency, email, address, items: [{ name, cond, qty, price }], reference }
async function sendOwnerOrderNotification(order) {
  const money = (n) => `$${Number(n || 0).toFixed(2)}`;
  const lines = (order.items || []).map(
    (i) => `- ${i.qty}x ${i.name}${i.cond ? ` (${i.cond})` : ''} — ${money(i.price)}`
  );

  const smsText = [
    'Nueva compra pagada',
    '',
    ...lines,
    '',
    `Total: ${money(order.total)} ${String(order.currency || 'usd').toUpperCase()}`,
    order.email ? `Cliente: ${order.email}` : '',
    order.address ? `Envío: ${order.address}` : '',
    order.reference ? `Ref: ${order.reference}` : '',
    order.aviso ? `AVISO: ${order.aviso}` : '',
    '',
    `ElectronicST - ${STORE_ADDRESS}`,
  ]
    .filter((l) => l !== undefined)
    .join('\n');

  const waText = [
    '*Nueva compra pagada*',
    '',
    ...lines,
    '',
    `Total: ${money(order.total)} ${String(order.currency || 'usd').toUpperCase()}`,
    order.email ? `Cliente: ${order.email}` : '',
    order.address ? `Envío: ${order.address}` : '',
    order.reference ? `Ref: ${order.reference}` : '',
    order.aviso ? `AVISO: ${order.aviso}` : '',
    '',
    `ElectronicST - ${STORE_ADDRESS}`,
  ]
    .filter((l) => l !== undefined)
    .join('\n');

  const tasks = [];
  if (OWNER_PHONE) tasks.push(sendSMS(OWNER_PHONE, smsText));
  if (OWNER_PHONE && CALLMEBOT_API_KEY) {
    tasks.push(
      (async () => {
        try {
          const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(OWNER_PHONE)}&text=${encodeURIComponent(waText)}&apikey=${encodeURIComponent(CALLMEBOT_API_KEY)}`;
          const res = await fetch(url);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          console.log('WhatsApp de compra encolado (CallMeBot).');
        } catch (err) {
          console.error('Failed to send WhatsApp order notification:', err.message);
        }
      })()
    );
  }
  await Promise.allSettled(tasks);
}

module.exports = { sendOwnerSMSNotification, sendClientSMSConfirmation, sendOwnerWhatsAppNotification, sendOwnerOrderNotification };

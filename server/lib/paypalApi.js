/* Conexión con la API REST de PayPal (v2), compartida por el checkout
   (routes/paypal.js) y la protección contra reclamos (lib/proteccion.js:
   mandar el rastreo a PayPal). Sin dependencias: fetch + OAuth2. */
const { PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_ENV } = require('../config');

const API_BASE = PAYPAL_ENV === 'sandbox'
  ? 'https://api-m.sandbox.paypal.com'
  : 'https://api-m.paypal.com';

const configured = () => Boolean(PAYPAL_CLIENT_ID && PAYPAL_CLIENT_SECRET);

async function getAccessToken() {
  const res = await fetch(`${API_BASE}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${PAYPAL_CLIENT_ID}:${PAYPAL_CLIENT_SECRET}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  if (!res.ok) throw new Error('PayPal OAuth HTTP ' + res.status);
  const data = await res.json();
  return data.access_token;
}

module.exports = { API_BASE, configured, getAccessToken };

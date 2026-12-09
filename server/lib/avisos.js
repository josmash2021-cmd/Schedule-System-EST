// Avisos de venta al dueño, como los de Shopify ("¡Cha-ching! Nueva venta").
// Dueño 2026-12-07: "el panel debe avisar con una notificación como Shopify
// cuando llegó una venta, y con sonido de dinero".
//
// Dos caminos:
// 1) Con el panel abierto: el panel pregunta cada 20 s (GET /x/s/avisos) y
//    muestra su aviso con el sonido de caja registradora (admin-app/src/avisos/).
// 2) Con el panel cerrado: notificación push del sistema (Web Push) a cada
//    aparato que el dueño activó en Ajustes. El service worker
//    (admin-app/public/sw-avisos.js) la muestra; si el panel está a la vista,
//    se la pasa al panel en vez de mostrarla (así no sale dos veces).
//
// Web Push hecho con el crypto de Node, sin librerías: VAPID (RFC 8292) para
// identificarnos y cifrado aes128gcm (RFC 8291) del mensaje. Las llaves VAPID
// se crean solas la primera vez y se guardan en shop_settings ('vapid').
const crypto = require('crypto');
const https = require('https');
const { pool } = require('../db');
const { ADMIN_PATH } = require('../config');

// Dirección del panel para abrirlo al tocar el aviso (viaja cifrada al aparato).
const urlPanel = (ruta) => (ADMIN_PATH ? `/x/${ADMIN_PATH}#${ruta || '/'}` : '');

const CONTACTO = 'mailto:electronicservicetechnology@gmail.com';
const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64u = (s) => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');

let llaves = null; // { publica: base64url (65 bytes), privada: KeyObject }
async function vapid() {
  if (llaves) return llaves;
  let jwk = null;
  const r = await pool.query("SELECT value FROM shop_settings WHERE key = 'vapid'");
  if (r.rows[0] && r.rows[0].value && r.rows[0].value.d) jwk = r.rows[0].value;
  if (!jwk) {
    const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    jwk = privateKey.export({ format: 'jwk' });
    await pool.query(
      `INSERT INTO shop_settings (key, value, updated_at) VALUES ('vapid', $1, NOW())
       ON CONFLICT (key) DO NOTHING`, [JSON.stringify(jwk)]);
    // Si otro proceso la creó al mismo tiempo, se usa la que quedó guardada.
    const again = await pool.query("SELECT value FROM shop_settings WHERE key = 'vapid'");
    jwk = again.rows[0].value;
  }
  const privada = crypto.createPrivateKey({ key: jwk, format: 'jwk' });
  const publica = b64u(Buffer.concat([Buffer.from([4]), deB64u(jwk.x), deB64u(jwk.y)]));
  llaves = { publica, privada };
  return llaves;
}

async function clavePublica() { return (await vapid()).publica; }

// VAPID: un JWT ES256 firmado para el servicio de push de ese aparato.
function cabeceraVapid(endpoint, k) {
  const aud = new URL(endpoint).origin;
  const h = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const p = b64u(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: CONTACTO }));
  const firma = crypto.sign('sha256', Buffer.from(`${h}.${p}`), { key: k.privada, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${h}.${p}.${b64u(firma)}, k=${k.publica}`;
}

// Cifrado aes128gcm del mensaje para ese aparato (RFC 8291).
// (`fijo` solo para la prueba con el ejemplo del RFC: llave y sal conocidas.)
function cifrar(texto, sub, fijo) {
  const uaPublica = deB64u(sub.p256dh);
  const secreto = deB64u(sub.auth);
  const ecdh = crypto.createECDH('prime256v1');
  if (fijo) ecdh.setPrivateKey(deB64u(fijo.privada)); else ecdh.generateKeys();
  const asPublica = ecdh.getPublicKey();
  const compartido = ecdh.computeSecret(uaPublica);
  const sal = fijo ? deB64u(fijo.sal) : crypto.randomBytes(16);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', compartido, secreto,
    Buffer.concat([Buffer.from('WebPush: info\0'), uaPublica, asPublica]), 32));
  const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, sal, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
  const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, sal, Buffer.from('Content-Encoding: nonce\0'), 12));
  const c = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const cuerpo = Buffer.concat([c.update(Buffer.concat([Buffer.from(texto, 'utf8'), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const rs = Buffer.alloc(4);
  rs.writeUInt32BE(4096);
  return Buffer.concat([sal, rs, Buffer.from([asPublica.length]), asPublica, cuerpo]);
}

function enviarUno(sub, datos, k) {
  return new Promise((ok) => {
    let cuerpo;
    try { cuerpo = cifrar(JSON.stringify(datos), sub); } catch (e) { ok({ estado: 0, error: e.message }); return; }
    const u = new URL(sub.endpoint);
    const req = https.request({
      hostname: u.hostname, port: u.port || 443, path: u.pathname + u.search, method: 'POST', timeout: 15000,
      headers: {
        'Content-Type': 'application/octet-stream', 'Content-Encoding': 'aes128gcm', 'Content-Length': cuerpo.length,
        TTL: '86400', Urgency: 'high', Authorization: cabeceraVapid(sub.endpoint, k),
      },
    }, (res) => { res.resume(); res.on('end', () => ok({ estado: res.statusCode })); });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', (e) => ok({ estado: 0, error: e.message }));
    req.end(cuerpo);
  });
}

/** Manda un aviso a los aparatos suscritos (de un usuario o de todos los admin). Quita los que ya no existen. */
async function enviar(datos, { userId } = {}) {
  datos = { ...datos, url: datos.url || urlPanel(datos.ruta) };
  const r = userId
    ? await pool.query('SELECT * FROM push_subs WHERE user_id = $1', [userId])
    : await pool.query("SELECT p.* FROM push_subs p JOIN users u ON u.id = p.user_id WHERE u.role = 'admin' AND u.active IS NOT FALSE");
  if (!r.rows.length) return { enviados: 0 };
  const k = await vapid();
  let enviados = 0;
  for (const sub of r.rows) {
    const res = await enviarUno(sub, datos, k);
    if (res.estado >= 200 && res.estado < 300) enviados += 1;
    else if (res.estado === 404 || res.estado === 410) await pool.query('DELETE FROM push_subs WHERE id = $1', [sub.id]);
    else console.error('[avisos] push falló:', res.estado, res.error || '', new URL(sub.endpoint).hostname);
  }
  return { enviados, total: r.rows.length };
}

async function suscribir(userId, s, aparato) {
  await pool.query(
    `INSERT INTO push_subs (user_id, endpoint, p256dh, auth, aparato) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (endpoint) DO UPDATE SET user_id = EXCLUDED.user_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, aparato = EXCLUDED.aparato`,
    [userId, s.endpoint, s.keys.p256dh, s.keys.auth, aparato || null]);
}
async function quitar(userId, endpoint) {
  await pool.query('DELETE FROM push_subs WHERE user_id = $1 AND endpoint = $2', [userId, endpoint]);
}
async function aparatos(userId) {
  const r = await pool.query('SELECT endpoint, aparato, created_at FROM push_subs WHERE user_id = $1 ORDER BY created_at', [userId]);
  return r.rows;
}

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
/** Número de orden que ve el dueño (como Shopify: #1001, #1002…), igual que REP-1xxx. */
const numeroOrden = (id) => 1000 + Number(id);
const queVendio = (items) => {
  const lista = (Array.isArray(items) ? items : []).filter((i) => !/^(tax|impuesto|shipping|env[ií]o)/i.test(String(i.name || i.description || '')));
  const p = lista[0];
  if (!p) return 'Pedido';
  const nombre = String(p.name || p.description || 'Pedido');
  return lista.length > 1 ? `${nombre} y ${lista.length - 1} más` : nombre;
};

/** Una orden web recién guardada (Stripe o PayPal): aviso push "¡Cha-ching!". No bloquea ni falla la venta. */
function ordenNueva(o) {
  if (!o) return;
  // Las que se recuperan de días pasados (sincronización con Stripe) no se avisan.
  if (Date.now() - new Date(o.created_at).getTime() > 2 * 60 * 60 * 1000) return;
  const canal = String(o.stripe_session_id || '').startsWith('pp_') ? 'PayPal' : 'Página web';
  const monto = Number(o.total) || 0;
  const linea = [queVendio(o.items), o.customer_name, canal].filter(Boolean).join(' · ');
  enviar({
    tipo: 'venta', id: 'o' + o.id,
    titulo: `Orden nueva #${numeroOrden(o.id)}`,
    texto: `${usd.format(monto)} · ${linea}`,
    monto, linea, ruta: '/ordenes',
  }).catch((e) => console.error('[avisos] orden nueva:', e.message));
}

module.exports = { clavePublica, enviar, suscribir, quitar, aparatos, ordenNueva, queVendio, numeroOrden, _cifrar: cifrar };

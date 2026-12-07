/* Función de Vercel: POST /api/vivo (el pulso de assets/vivo.js).

   Por qué existe: el resto de /api/* pasa a Railway con un "rewrite" de
   vercel.json, y en ese paso Vercel NO manda los encabezados de ubicación
   (x-vercel-ip-*): en el panel salía "Ubicación desconocida". Esta función
   corre EN Vercel, así que sí los recibe; le pasa al servidor el estado, la
   ciudad aproximada y su punto (lat/lon), más la IP solo para los límites
   de abuso (el servidor no la guarda). La clave VIVO_CLAVE (variable en
   Vercel y en Railway) es la que hace que el servidor confíe en estos datos.

   Responde 204 siempre: la página nunca espera ni ve errores. */
const DESTINO = 'https://www.electronicservicetechnology.com/api/vivo';

function cuerpoDe(req) {
  if (typeof req.body === 'string') return Promise.resolve(req.body);
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return Promise.resolve(JSON.stringify(req.body));
  if (Buffer.isBuffer(req.body)) return Promise.resolve(req.body.toString('utf8'));
  return new Promise((ok) => {
    let s = '';
    req.on('data', (c) => { s += c; if (s.length > 4096) req.destroy(); });
    req.on('end', () => ok(s));
    req.on('error', () => ok(''));
  });
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('x-est-vivo', 'vercel');
  if (req.method !== 'POST') { res.statusCode = 204; res.end(); return; }
  try {
    const h = req.headers;
    const cuerpo = (await cuerpoDe(req)).slice(0, 4096);
    const ip = String(h['x-real-ip'] || String(h['x-forwarded-for'] || '').split(',')[0] || '').trim();
    const geo = {
      pais: h['x-vercel-ip-country'] || '',
      region: h['x-vercel-ip-country-region'] || '',
      ciudad: h['x-vercel-ip-city'] || '',          // viene codificada (%20); el servidor la decodifica
      lat: h['x-vercel-ip-latitude'] || '',
      lon: h['x-vercel-ip-longitude'] || '',
    };
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 4000);
    await fetch(DESTINO, {
      method: 'POST',
      body: cuerpo,
      signal: ctl.signal,
      headers: {
        'content-type': 'text/plain;charset=UTF-8',
        'user-agent': String(h['user-agent'] || ''),
        'x-est-clave': process.env.VIVO_CLAVE || '',
        'x-est-ip': ip,
        'x-est-pais': geo.pais,
        'x-est-region': geo.region,
        'x-est-ciudad': geo.ciudad,
        'x-est-lat': geo.lat,
        'x-est-lon': geo.lon,
      },
    }).catch(() => {});
    clearTimeout(t);
  } catch (_) { /* nunca falla hacia la página */ }
  res.statusCode = 204;
  res.end();
};

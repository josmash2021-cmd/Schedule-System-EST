// El asistente usa el panel como lo usa el dueño: cada lectura y cada acción
// es una llamada a la MISMA API del panel (/x/s/*, /api/appointments) con el
// token del dueño. Así pasa por las mismas validaciones, permisos, correos,
// descuentos de stock y bitácora que si tocara los botones él mismo.
const { PORT } = require('../config');

const http = require('http');

/** Llama a la API del panel como el dueño. Lanza Error con el mensaje del panel si falla.
 *  (Con http y no con fetch: fetch se niega a algunos puertos de la "lista de puertos malos".) */
function llamar(ctx, metodo, ruta, cuerpo) {
  const path = ruta.startsWith('/api/') ? ruta : '/x/s' + ruta;
  const datos = cuerpo == null ? null : Buffer.from(JSON.stringify(cuerpo));
  const headers = { Accept: 'application/json', Authorization: ctx.auth || '' };
  if (datos) { headers['Content-Type'] = 'application/json'; headers['Content-Length'] = datos.length; }
  // La bitácora del panel guarda la IP del dueño, no la de este servidor.
  if (ctx.ip) headers['X-Forwarded-For'] = ctx.ip;
  return new Promise((ok, mal) => {
    const req = http.request({ host: '127.0.0.1', port: PORT, path, method: metodo, headers, timeout: 30000 }, (res) => {
      const trozos = [];
      res.on('data', (c) => trozos.push(c));
      res.on('end', () => {
        let data = null;
        try { data = JSON.parse(Buffer.concat(trozos).toString('utf8')); } catch (_) { /* sin cuerpo */ }
        if (res.statusCode >= 400) {
          const e = new Error((data && data.error) || `Error ${res.statusCode}`);
          e.status = res.statusCode;
          mal(e);
        } else ok(data || {});
      });
    });
    req.on('timeout', () => req.destroy(new Error('El panel tardó demasiado en contestar.')));
    req.on('error', mal);
    if (datos) req.write(datos);
    req.end();
  });
}

const get = (ctx, ruta) => llamar(ctx, 'GET', ruta);

// ---- Fechas del negocio (hora de Hoover = America/Chicago) ----
const DIA = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' });
const HORA = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Chicago', hour: '2-digit', minute: '2-digit', hour12: false });
const LARGA = new Intl.DateTimeFormat('es-US', { timeZone: 'America/Chicago', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const diaDe = (when) => (when ? DIA.format(new Date(when)) : null);
const hoy = () => DIA.format(new Date());
const horaAhora = () => HORA.format(new Date());
const fechaLarga = () => LARGA.format(new Date());
const mover = (key, n) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

module.exports = { llamar, get, diaDe, hoy, horaAhora, fechaLarga, mover };

/* Visitas de la página en vivo — lo que alimenta la página "En vivo" del
   panel (como el "Live View" de Shopify).

   La página pública (assets/vivo.js) manda un pulso al abrir cada página, cada
   30 s mientras está a la vista y al salir. Aquí se guarda por sesión: ciudad
   aproximada (encabezados de Vercel, sin IP), aparato, de dónde llegó, la
   página actual y qué hizo (carrito, fue a pagar, compró).

   "Ahora mismo" = sesiones con un pulso en los últimos 2 minutos que no se
   fueron. Las del día se cuentan por su fecha de inicio en hora de Chicago. */
const { pool } = require('../db');
const { estadoUS } = require('../lib/estadosUS');

const VENTANA_S = 120;   // sin pulso en 2 min = ya no está
const SALIDA_S = 8;      // "salir" + nada en 8 s = se fue (si abre otra página, sigue)
const RETENCION_DIAS = 90;
const HOY_SQL = `(NOW() AT TIME ZONE 'America/Chicago')::date`;

const num = (v) => (v == null ? null : Number(v));

// Un pulso. ev = { sid, vid, nuevo, tipo: 'ver'|'sigo'|'pago'|'compra'|'salir',
// path, titulo, landing, fuente, aparato, sistema, carritoN, carritoTotal,
// compraTotal, geo: { pais, region, ciudad, lat, lon } }.
async function registrar(ev) {
  if (ev.tipo === 'salir') {
    await pool.query(`UPDATE site_sessions SET salio_at = NOW() WHERE sid = $1`, [ev.sid]);
    return;
  }
  const g = ev.geo || {};
  const esVer = ev.tipo === 'ver';
  await pool.query(
    `INSERT INTO site_sessions
       (sid, vid, dia, nuevo, pais, region, ciudad, lat, lon, aparato, sistema, fuente,
        landing, path, titulo, paginas, carrito_n, carrito_total, pagando, compro, compra_total)
     VALUES ($1, $2, ${HOY_SQL}, $3, $4, $5, $6, $7, $8, $9, $10, $11,
             $12, $12, $13, $14, $15, $16, $17, $18, $19)
     ON CONFLICT (sid) DO UPDATE SET
       last_seen     = NOW(),
       path          = COALESCE(EXCLUDED.path, site_sessions.path),
       titulo        = COALESCE(EXCLUDED.titulo, site_sessions.titulo),
       paginas       = site_sessions.paginas + EXCLUDED.paginas,
       carrito_n     = EXCLUDED.carrito_n,
       carrito_total = EXCLUDED.carrito_total,
       pagando       = site_sessions.pagando OR EXCLUDED.pagando,
       compro        = site_sessions.compro OR EXCLUDED.compro,
       compra_total  = GREATEST(site_sessions.compra_total, EXCLUDED.compra_total),
       pais          = COALESCE(site_sessions.pais, EXCLUDED.pais),
       region        = COALESCE(site_sessions.region, EXCLUDED.region),
       ciudad        = COALESCE(site_sessions.ciudad, EXCLUDED.ciudad),
       lat           = COALESCE(site_sessions.lat, EXCLUDED.lat),
       lon           = COALESCE(site_sessions.lon, EXCLUDED.lon)`,
    [
      ev.sid, ev.vid, !!ev.nuevo, g.pais || null, g.region || null, g.ciudad || null,
      g.lat ?? null, g.lon ?? null, ev.aparato || null, ev.sistema || null, ev.fuente || null,
      ev.path || null, ev.titulo || null, esVer ? 1 : 0,
      ev.carritoN || 0, ev.carritoTotal || 0,
      ev.tipo === 'pago' || ev.tipo === 'compra', ev.tipo === 'compra', ev.compraTotal || 0,
    ]
  );
  if (esVer && ev.path) {
    await pool.query(
      `INSERT INTO site_views (sid, dia, path, titulo) VALUES ($1, ${HOY_SQL}, $2, $3)`,
      [ev.sid, ev.path, ev.titulo || null]
    );
  }
}

// Lugar de una visita: país, estado (con su nombre en español si es de
// EE. UU.), ciudad aproximada y su punto en el globo.
function lugarDe(r) {
  if (!r.ciudad && !r.region && !r.pais) return null;
  const est = estadoUS(r.pais, r.region);
  let lat = num(r.lat); let lon = num(r.lon);
  if ((lat == null || lon == null) && est) { lat = est.lat; lon = est.lon; }
  return { ciudad: r.ciudad || null, region: r.region || null, estado: est ? est.nombre : null, pais: r.pais || null, lat, lon };
}

// Todo lo de la página "En vivo" en una sola respuesta.
async function resumen() {
  const ahoraQ = pool.query(
    `SELECT sid, nuevo, started_at, last_seen, pais, region, ciudad, lat, lon, aparato, sistema,
            fuente, path, titulo, paginas, carrito_n, carrito_total, pagando, compro, compra_total
       FROM site_sessions
      WHERE last_seen > NOW() - make_interval(secs => $1)
        AND NOT (salio_at IS NOT NULL AND salio_at >= last_seen AND salio_at < NOW() - make_interval(secs => $2))
      ORDER BY started_at`,
    [VENTANA_S, SALIDA_S]
  );
  const totalesQ = pool.query(
    `SELECT COUNT(*)::int AS sesiones,
            COUNT(DISTINCT vid)::int AS visitantes,
            COUNT(DISTINCT vid) FILTER (WHERE nuevo)::int AS nuevos,
            COUNT(*) FILTER (WHERE carrito_n > 0 OR pagando OR compro)::int AS carrito,
            COUNT(*) FILTER (WHERE pagando OR compro)::int AS pagando,
            COUNT(*) FILTER (WHERE compro)::int AS compraron
       FROM site_sessions WHERE dia = ${HOY_SQL}`
  );
  const horasQ = pool.query(
    `SELECT EXTRACT(HOUR FROM started_at AT TIME ZONE 'America/Chicago')::int AS h, COUNT(*)::int AS n
       FROM site_sessions WHERE dia = ${HOY_SQL} GROUP BY 1`
  );
  // Por ESTADO (en EE. UU.) o por país: la ciudad de la IP es aproximada.
  const lugaresQ = pool.query(
    `SELECT pais, CASE WHEN pais IN ('US', 'PR') THEN region END AS region,
            NULL::text AS ciudad, AVG(lat) AS lat, AVG(lon) AS lon, COUNT(*)::int AS n
       FROM site_sessions WHERE dia = ${HOY_SQL}
      GROUP BY 1, 2 ORDER BY n DESC, pais NULLS LAST LIMIT 8`
  );
  const fuentesQ = pool.query(
    `SELECT COALESCE(fuente, 'Directo') AS fuente, COUNT(*)::int AS n
       FROM site_sessions WHERE dia = ${HOY_SQL} GROUP BY 1 ORDER BY n DESC LIMIT 8`
  );
  const aparatosQ = pool.query(
    `SELECT COALESCE(aparato, 'pc') AS aparato, COUNT(DISTINCT vid)::int AS n
       FROM site_sessions WHERE dia = ${HOY_SQL} GROUP BY 1`
  );
  const paginasQ = pool.query(
    `SELECT path, (ARRAY_AGG(titulo ORDER BY at DESC))[1] AS titulo, COUNT(*)::int AS n
       FROM site_views WHERE dia = ${HOY_SQL}
      GROUP BY path ORDER BY n DESC LIMIT 8`
  );
  const comprasQ = pool.query(
    `SELECT sid, pais, region, ciudad, lat, lon, compra_total, last_seen
       FROM site_sessions WHERE dia = ${HOY_SQL} AND compro ORDER BY last_seen DESC`
  );

  const [ahora, totales, horas, lugares, fuentes, aparatos, paginas, compras] = await Promise.all(
    [ahoraQ, totalesQ, horasQ, lugaresQ, fuentesQ, aparatosQ, paginasQ, comprasQ]
  );

  const porHora = Array(24).fill(0);
  for (const r of horas.rows) if (r.h >= 0 && r.h < 24) porHora[r.h] = r.n;
  const t = totales.rows[0] || {};

  return {
    ventana: VENTANA_S,
    ahora: ahora.rows.map((r) => ({
      id: r.sid.slice(-10),
      nuevo: r.nuevo,
      desde: r.started_at,
      visto: r.last_seen,
      lugar: lugarDe(r),
      aparato: r.aparato || 'pc',
      sistema: r.sistema || null,
      fuente: r.fuente || 'Directo',
      pagina: { path: r.path || '/', titulo: r.titulo || null },
      paginas: r.paginas,
      carrito: { n: r.carrito_n, total: num(r.carrito_total) },
      pagando: r.pagando,
      compro: r.compro,
      compraTotal: num(r.compra_total),
    })),
    hoy: {
      sesiones: t.sesiones || 0,
      visitantes: t.visitantes || 0,
      nuevos: t.nuevos || 0,
      recurrentes: Math.max(0, (t.visitantes || 0) - (t.nuevos || 0)),
      carrito: t.carrito || 0,
      pagando: t.pagando || 0,
      compraron: t.compraron || 0,
      porHora,
      lugares: lugares.rows.map((r) => ({ lugar: lugarDe(r), n: r.n })),
      fuentes: fuentes.rows,
      aparatos: aparatos.rows,
      paginas: paginas.rows,
      compras: compras.rows.map((r) => ({
        id: r.sid.slice(-10), lugar: lugarDe(r), total: num(r.compra_total), at: r.last_seen,
      })),
    },
  };
}

// Limpieza: lo de hace más de 90 días se borra.
async function purgar() {
  await pool.query(`DELETE FROM site_views WHERE dia < ${HOY_SQL} - $1::int`, [RETENCION_DIAS]);
  await pool.query(`DELETE FROM site_sessions WHERE dia < ${HOY_SQL} - $1::int`, [RETENCION_DIAS]);
}

module.exports = { registrar, resumen, purgar, VENTANA_S };

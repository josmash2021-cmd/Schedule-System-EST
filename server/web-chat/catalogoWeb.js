// Catálogo de la PÁGINA para el chat web (canal 'web' del cerebro de Ángela,
// server/ig-bot/src/ai.js). Sale de server/catalog.js — la misma fuente de
// verdad que usa el checkout — con su condición, precio, enlace a la página
// del producto y, si está ligado al inventario (invId), el stock real.
//
// El system prompt se arma de forma síncrona, así que el stock se lee de un
// caché que se refresca cada 5 min (configurarStock lo arranca con el pool de
// la base). Sin pool (pruebas locales) el catálogo sale sin datos de stock.
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { CATALOG } = require('../catalog.js');

const PUBLIC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const SITIO = 'https://electronicservicetechnology.com';

// stock por invId (inventory_items.id); null = aún sin datos
let stockPorId = null;

// Página del producto: el id del catálogo es "<página>-<condición>"
// (p. ej. "macbook-air-13-bueno" → /macbook-air-13). Se quitan segmentos del
// final hasta dar con una página que exista; si no hay, /products.
function urlProducto(id) {
  const partes = String(id).split('-');
  while (partes.length > 1) {
    partes.pop();
    const slug = partes.join('-');
    if (existsSync(path.join(PUBLIC_DIR, `${slug}.html`))) return `${SITIO}/${slug}`;
  }
  return `${SITIO}/products`;
}

const PRODUCTOS = Object.entries(CATALOG).map(([id, p]) => ({
  id,
  nombre: p.name,
  desc: p.desc,
  cond: p.cond,
  precio: p.price,
  envioGratis: Boolean(p.freeShip),
  invId: p.invId || null,
  url: urlProducto(id)
}));

/** Texto del catálogo para el system prompt (una línea por producto). */
export function textoCatalogoWeb() {
  return PRODUCTOS.map((p) => {
    let estado = '';
    if (stockPorId && p.invId != null && stockPorId.has(p.invId)) {
      const s = stockPorId.get(p.invId);
      estado = s > 0 ? ` — disponible (${s} en tienda)` : ' — AGOTADO (no lo ofrezcas como disponible)';
    }
    return `- ${p.nombre}, condición ${p.cond}: ${p.desc} — $${p.precio} USD` +
      `${p.envioGratis ? ' — envío gratis' : ''}${estado} — ${p.url}`;
  }).join('\n');
}

async function refrescarStock(pool) {
  const ids = [...new Set(PRODUCTOS.map((p) => p.invId).filter((x) => x != null))];
  if (!ids.length) return;
  try {
    const r = await pool.query('SELECT id, stock FROM inventory_items WHERE id = ANY($1)', [ids]);
    stockPorId = new Map(r.rows.map((x) => [Number(x.id), Number(x.stock) || 0]));
  } catch (err) {
    console.error(`[web-chat] No se pudo leer el stock: ${err.message}`);
  }
}

let iniciado = false;
/** Arranca el refresco del stock (cada 5 min) con el pool de la base. */
export function configurarStock(pool) {
  if (iniciado || !pool) return;
  iniciado = true;
  refrescarStock(pool);
  setInterval(() => refrescarStock(pool), 5 * 60 * 1000).unref();
}

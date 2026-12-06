/* Feed de productos para el catálogo de Meta (Facebook/Instagram):
   GET /api/meta/catalogo.csv — 2026-12-05.
   El dueño lo pega UNA vez en el Administrador de ventas (Catálogo →
   Orígenes de datos → Feed de datos programado, diario) y Meta lo vuelve a
   leer solo. Reemplaza el catálogo viejo de Shopify.
   - Un renglón por equipo Y condición (Bueno / Muy bueno / Excelente…) con
     su precio, igual que server/catalog.js. El id es el MISMO que manda el
     píxel (content_ids): Meta puede mostrarle a cada persona el equipo
     exacto que vio. item_group_id = la página del equipo.
   - Solo lo que está en /products (cada tarjeta .pr-card). Lo vendido sale
     como "out of stock" con la MISMA regla que la página: data-vendido="1"
     o stock 0 en el inventario (sku = data-inv).
   - En inglés (como los anuncios). Las fotos oficiales de Apple (MacBook e
     iPad nuevas) llevan "Illustrative photo of the model." en la
     descripción; con ?fotos=reales el feed las deja fuera. */
const express = require('express');
const fs = require('fs');
const path = require('path');
const { pool } = require('../db');
const { CATALOG } = require('../catalog');

const router = express.Router();
const SITIO = 'https://electronicservicetechnology.com';
const PUBLIC = path.join(__dirname, '..', 'public');

const TIPO = { macos: 'Laptops > MacBook', windows: 'Laptops > Windows', tablet: 'Tablets > iPad', iphone: 'Phones > iPhone', audio: 'Audio > Headphones' };
const esIlustrativa = (img) => /assets\/img\/(macbooks|ipads)\//.test(String(img || ''));

function marca(nombre) {
  const n = String(nombre || '');
  if (/iphone|ipad|macbook|airpods|imac|apple/i.test(n)) return 'Apple';
  if (/alienware/i.test(n)) return 'Alienware';
  if (/victus|omen|hp\b|hp /i.test(n)) return 'HP';
  if (/dell/i.test(n)) return 'Dell';
  return 'ElectronicST';
}

// Tarjetas de /products: { slug: { cat, vendido } } (5 min en memoria).
let tarjetas = null;
let tarjetasEn = 0;
function leerTarjetas() {
  if (tarjetas && Date.now() - tarjetasEn < 5 * 60 * 1000) return tarjetas;
  const html = fs.readFileSync(path.join(PUBLIC, 'products.html'), 'utf8');
  const t = {};
  (html.match(/<article class="pr-card"[^>]*>/g) || []).forEach((tag) => {
    const inv = (tag.match(/data-inv="([^"]+)"/) || [])[1];
    if (!inv) return;
    t[inv] = { cat: (tag.match(/data-cat="([^"]+)"/) || [])[1] || '', vendido: /data-vendido="1"/.test(tag) };
  });
  tarjetas = t;
  tarjetasEn = Date.now();
  return t;
}

// Página del equipo de un id del catálogo: la tarjeta más larga que sea su prefijo.
function paginaDe(id, slugs) {
  let mejor = null;
  for (const s of slugs) {
    if ((id === s || id.startsWith(s + '-')) && (!mejor || s.length > mejor.length)) mejor = s;
  }
  return mejor;
}

const csv = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""').replace(/\r?\n/g, ' ') + '"';

async function armarFeed({ soloReales }) {
  const cards = leerTarjetas();
  const slugs = Object.keys(cards);
  // Stock del inventario por sku (la misma consulta que /api/stock).
  let stock = {};
  try {
    const r = await pool.query('SELECT sku, stock FROM inventory_items WHERE active');
    r.rows.forEach((x) => { if (x.sku) stock[x.sku] = Number(x.stock); });
  } catch (e) {
    console.error('[meta feed] sin stock del inventario:', e.message);
    stock = {};
  }
  const cols = ['id', 'title', 'description', 'availability', 'condition', 'price', 'link', 'image_link', 'brand', 'item_group_id', 'product_type'];
  const filas = [cols.join(',')];
  for (const [id, p] of Object.entries(CATALOG)) {
    const slug = paginaDe(id, slugs);
    if (!slug) continue; // no está en /products
    if (!p.img || !fs.existsSync(path.join(PUBLIC, p.img))) continue;
    const ilustrativa = esIlustrativa(p.img);
    if (soloReales && ilustrativa) continue;
    const card = cards[slug];
    const agotado = card.vendido || (Object.prototype.hasOwnProperty.call(stock, slug) && stock[slug] <= 0);
    const cond = p.condEn || p.cond || '';
    const nuevo = /^(new|nuevo)$/i.test(String(p.cond || ''));
    const base = String(p.descEn || p.desc || '').trim();
    const desc = [
      base && !/[.!?]$/.test(base) ? base + '.' : base,
      cond ? `Condition: ${cond}.` : '',
      'Inspected and fully working, with a 30-day warranty.',
      p.freeShip ? 'Free shipping across the U.S.' : 'Ships across the U.S. or pick it up in Hoover, AL.',
      ilustrativa ? 'Illustrative photo of the model.' : '',
    ].filter(Boolean).join(' ');
    filas.push([
      id,
      (cond ? `${p.name} (${cond})` : p.name).slice(0, 150),
      desc.slice(0, 5000),
      agotado ? 'out of stock' : 'in stock',
      nuevo ? 'new' : 'used',
      `${Number(p.price).toFixed(2)} USD`,
      `${SITIO}/${slug}`,
      `${SITIO}/${String(p.img).replace(/^\/+/, '')}`,
      marca(p.name),
      slug,
      TIPO[card.cat] || 'Electronics',
    ].map(csv).join(','));
  }
  return filas.join('\n') + '\n';
}

router.get('/catalogo.csv', async (req, res) => {
  try {
    const cuerpo = await armarFeed({ soloReales: req.query.fotos === 'reales' });
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Cache-Control', 'public, max-age=900');
    res.send(cuerpo);
  } catch (e) {
    console.error('[meta feed] error:', e.message);
    res.status(500).type('text/plain').send('Feed no disponible.');
  }
});

module.exports = router;
module.exports.armarFeed = armarFeed;

/* ============================================================
   ElectronicST — Catálogo de precios CONFIABLE (server-side)
   El carrito vive en el navegador (localStorage) y por eso NO se
   puede confiar en los precios que envía el cliente. Este catálogo
   es la única fuente de verdad: el checkout de Stripe se arma con
   estos precios, validando cada id recibido.

   Los ids coinciden con los que genera assets/cart.js:
       data-id + '-' + slug(condición)
   Mantén este archivo sincronizado con las páginas de producto.
   ============================================================ */

// Precios en dólares (unidad). Stripe usa centavos (se multiplica x100).
// invId: id del producto en el inventario del panel (inventory_items.id).
// Sirve para que las ventas web descuenten stock y lleven su COSTO real en
// la contabilidad (ganancia = venta − costo). Sin invId (p. ej. Alienware),
// la venta no toca inventario y su costo cuenta 0.
const CATALOG = {
  'iphone-15-pro-muybueno': {
    name: 'iPhone 15 Pro',
    desc: '256 GB · Batería 90% · Desbloqueado',
    descEn: '256 GB · 90% battery · Unlocked',
    cond: 'Muy bueno',
    condEn: 'Very good',
    price: 550,
    img: 'assets/img/iphone-15-pro.jpg',
    invId: 9,
  },
  'macbook-air-13-bueno': {
    name: 'MacBook Air 13"',
    desc: 'Intel i5 · 8 GB RAM · 256 GB SSD',
    descEn: 'Intel i5 · 8 GB RAM · 256 GB SSD',
    cond: 'Bueno',
    condEn: 'Good',
    price: 150,
    img: 'assets/img/macbook-air-13.jpg',
    invId: 22,
  },
  'macbook-air-13-muybueno': {
    name: 'MacBook Air 13"',
    desc: 'Intel i5 · 8 GB RAM · 256 GB SSD',
    descEn: 'Intel i5 · 8 GB RAM · 256 GB SSD',
    cond: 'Muy bueno',
    condEn: 'Very good',
    price: 200,
    img: 'assets/img/macbook-air-13.jpg',
    invId: 22,
  },
  'macbook-air-13-excelente': {
    name: 'MacBook Air 13"',
    desc: 'Intel i5 · 8 GB RAM · 256 GB SSD',
    descEn: 'Intel i5 · 8 GB RAM · 256 GB SSD',
    cond: 'Excelente',
    condEn: 'Excellent',
    price: 250,
    img: 'assets/img/macbook-air-13.jpg',
    invId: 22,
  },
  'macbook-pro-2020-excelente': {
    name: 'MacBook Pro 2020',
    desc: 'Intel i5 · 16 GB RAM · 256 GB SSD · Sin daños',
    descEn: 'Intel i5 · 16 GB RAM · 256 GB SSD · No damage',
    cond: 'Excelente',
    condEn: 'Excellent',
    price: 350,
    img: 'assets/img/macbook-pro-2020.jpg',
    freeShip: true,
  },
  // Sin invId por ahora: la venta no toca inventario y su costo cuenta 0.
  // Cuando el dueño cree el item en el inventario del panel (SKU
  // "macbook-pro-2019"), agregar aquí su invId.
  'macbook-pro-2019-excelente': {
    name: 'MacBook Pro 2019 15"',
    desc: 'Intel i7 · 16 GB RAM · 256 GB SSD · Sin daños',
    descEn: 'Intel i7 · 16 GB RAM · 256 GB SSD · No damage',
    cond: 'Excelente',
    condEn: 'Excellent',
    price: 300,
    img: 'assets/img/macbook-pro-2019.jpg',
    freeShip: true,
  },
  'macbook-neo-2026-openbox': {
    name: 'MacBook Neo 2026',
    desc: '512 GB · 8 GB RAM · Touch ID · Open box',
    descEn: '512 GB · 8 GB RAM · Touch ID · Open box',
    cond: 'Open box',
    condEn: 'Open box',
    price: 650,
    img: 'assets/img/macbook-neo-green.jpg',
    invId: 38,
  },
  'victus-gaming-excelente': {
    name: 'Victus Gaming 15.6" Ryzen 5',
    desc: '16 GB DDR5 · RTX 3050 6 GB · 512 GB SSD',
    descEn: '16 GB DDR5 · RTX 3050 6 GB · 512 GB SSD',
    cond: 'Excelente',
    condEn: 'Excellent',
    price: 450,
    img: 'assets/img/victus-gaming.jpg',
    invId: 34,
  },
  'alienware-16-aurora-nuevo': {
    name: 'Alienware 16 Aurora (2025)',
    desc: 'Intel i7 · 16 GB DDR5 · RTX 5050 8 GB · 1 TB SSD',
    descEn: 'Intel i7 · 16 GB DDR5 · RTX 5050 8 GB · 1 TB SSD',
    cond: 'Nuevo',
    condEn: 'Brand new',
    price: 1400,
    img: 'assets/img/alienware-16-aurora.jpg',
    freeShip: true,
  },
  // Sin invId por ahora: la venta no toca inventario y su costo cuenta 0.
  // Cuando el dueño cree el item en el inventario del panel (SKU
  // "airpods-max-pink"), agregar aquí su invId.
  'airpods-max-pink-likenew': {
    name: 'AirPods Max',
    desc: 'Pink · Cancelación de ruido · Batería 20 h',
    descEn: 'Pink · Noise cancellation · 20-hour battery',
    cond: 'Like New',
    condEn: 'Like New',
    price: 350,
    img: 'assets/img/airpods-max-pink.jpg',
  },
  // Sin invId por ahora (igual que AirPods Max): cuando el dueño cree el item
  // en el inventario del panel con SKU "ipad-2025-a16", agregar aquí su invId.
  'ipad-2025-a16-nuevo': {
    name: 'iPad (11th gen) 2025',
    desc: 'Chip A16 · 128 GB · Solo WiFi',
    descEn: 'A16 chip · 128 GB · WiFi only',
    cond: 'Nuevo',
    condEn: 'Brand new',
    price: 350,
    img: 'assets/img/ipad-2025-a16.jpg',
  },
  // MACBOOKS_NUEVAS_INICIO (generado por server/scripts/producto/agregar_macbooks.py)
  'macbook-air-2019-bueno': {
    name: 'MacBook Air 13" 2019',
    desc: 'Intel i5 · 8 GB RAM · 256 GB SSD',
    descEn: 'Intel i5 · 8 GB RAM · 256 GB SSD',
    cond: 'Bueno',
    condEn: 'Good',
    price: 250,
    img: 'assets/img/macbooks/macbook-air-2019.jpg',
    freeShip: true,
  },
  'macbook-air-2019-muybueno': {
    name: 'MacBook Air 13" 2019',
    desc: 'Intel i5 · 8 GB RAM · 256 GB SSD',
    descEn: 'Intel i5 · 8 GB RAM · 256 GB SSD',
    cond: 'Muy bueno',
    condEn: 'Very good',
    price: 300,
    img: 'assets/img/macbooks/macbook-air-2019.jpg',
    freeShip: true,
  },
  'macbook-air-2019-excelente': {
    name: 'MacBook Air 13" 2019',
    desc: 'Intel i5 · 8 GB RAM · 256 GB SSD',
    descEn: 'Intel i5 · 8 GB RAM · 256 GB SSD',
    cond: 'Excelente',
    condEn: 'Excellent',
    price: 350,
    img: 'assets/img/macbooks/macbook-air-2019.jpg',
    freeShip: true,
  },
  'macbook-air-2020-bueno': {
    name: 'MacBook Air 13" M1 2020',
    desc: 'Chip M1 · 8 GB RAM · 256 GB SSD',
    descEn: 'Chip M1 · 8 GB RAM · 256 GB SSD',
    cond: 'Bueno',
    condEn: 'Good',
    price: 375,
    img: 'assets/img/macbooks/macbook-air-2020.jpg',
    freeShip: true,
  },
  'macbook-air-2020-muybueno': {
    name: 'MacBook Air 13" M1 2020',
    desc: 'Chip M1 · 8 GB RAM · 256 GB SSD',
    descEn: 'Chip M1 · 8 GB RAM · 256 GB SSD',
    cond: 'Muy bueno',
    condEn: 'Very good',
    price: 450,
    img: 'assets/img/macbooks/macbook-air-2020.jpg',
    freeShip: true,
  },
  'macbook-air-2020-excelente': {
    name: 'MacBook Air 13" M1 2020',
    desc: 'Chip M1 · 8 GB RAM · 256 GB SSD',
    descEn: 'Chip M1 · 8 GB RAM · 256 GB SSD',
    cond: 'Excelente',
    condEn: 'Excellent',
    price: 525,
    img: 'assets/img/macbooks/macbook-air-2020.jpg',
    freeShip: true,
  },
  'macbook-air-2022-bueno': {
    name: 'MacBook Air 13" M2 2022',
    desc: 'Chip M2 · 8 GB RAM · 256 GB SSD',
    descEn: 'Chip M2 · 8 GB RAM · 256 GB SSD',
    cond: 'Bueno',
    condEn: 'Good',
    price: 500,
    img: 'assets/img/macbooks/macbook-air-2022.jpg',
    freeShip: true,
  },
  'macbook-air-2022-muybueno': {
    name: 'MacBook Air 13" M2 2022',
    desc: 'Chip M2 · 8 GB RAM · 256 GB SSD',
    descEn: 'Chip M2 · 8 GB RAM · 256 GB SSD',
    cond: 'Muy bueno',
    condEn: 'Very good',
    price: 575,
    img: 'assets/img/macbooks/macbook-air-2022.jpg',
    freeShip: true,
  },
  'macbook-air-2022-excelente': {
    name: 'MacBook Air 13" M2 2022',
    desc: 'Chip M2 · 8 GB RAM · 256 GB SSD',
    descEn: 'Chip M2 · 8 GB RAM · 256 GB SSD',
    cond: 'Excelente',
    condEn: 'Excellent',
    price: 650,
    img: 'assets/img/macbooks/macbook-air-2022.jpg',
    freeShip: true,
  },
  'macbook-air-2023-bueno': {
    name: 'MacBook Air 15" M2 2023',
    desc: 'Chip M2 · 8 GB RAM · 256 GB SSD',
    descEn: 'Chip M2 · 8 GB RAM · 256 GB SSD',
    cond: 'Bueno',
    condEn: 'Good',
    price: 625,
    img: 'assets/img/macbooks/macbook-air-2023.jpg',
    freeShip: true,
  },
  'macbook-air-2023-muybueno': {
    name: 'MacBook Air 15" M2 2023',
    desc: 'Chip M2 · 8 GB RAM · 256 GB SSD',
    descEn: 'Chip M2 · 8 GB RAM · 256 GB SSD',
    cond: 'Muy bueno',
    condEn: 'Very good',
    price: 700,
    img: 'assets/img/macbooks/macbook-air-2023.jpg',
    freeShip: true,
  },
  'macbook-air-2023-excelente': {
    name: 'MacBook Air 15" M2 2023',
    desc: 'Chip M2 · 8 GB RAM · 256 GB SSD',
    descEn: 'Chip M2 · 8 GB RAM · 256 GB SSD',
    cond: 'Excelente',
    condEn: 'Excellent',
    price: 775,
    img: 'assets/img/macbooks/macbook-air-2023.jpg',
    freeShip: true,
  },
  'macbook-air-2024-bueno': {
    name: 'MacBook Air 13" M3 2024',
    desc: 'Chip M3 · 16 GB RAM · 256 GB SSD',
    descEn: 'Chip M3 · 16 GB RAM · 256 GB SSD',
    cond: 'Bueno',
    condEn: 'Good',
    price: 700,
    img: 'assets/img/macbooks/macbook-air-2024.jpg',
    freeShip: true,
  },
  'macbook-air-2024-muybueno': {
    name: 'MacBook Air 13" M3 2024',
    desc: 'Chip M3 · 16 GB RAM · 256 GB SSD',
    descEn: 'Chip M3 · 16 GB RAM · 256 GB SSD',
    cond: 'Muy bueno',
    condEn: 'Very good',
    price: 775,
    img: 'assets/img/macbooks/macbook-air-2024.jpg',
    freeShip: true,
  },
  'macbook-air-2024-excelente': {
    name: 'MacBook Air 13" M3 2024',
    desc: 'Chip M3 · 16 GB RAM · 256 GB SSD',
    descEn: 'Chip M3 · 16 GB RAM · 256 GB SSD',
    cond: 'Excelente',
    condEn: 'Excellent',
    price: 850,
    img: 'assets/img/macbooks/macbook-air-2024.jpg',
    freeShip: true,
  },
  'macbook-air-2025-bueno': {
    name: 'MacBook Air 13" M4 2025',
    desc: 'Chip M4 · 16 GB RAM · 256 GB SSD',
    descEn: 'Chip M4 · 16 GB RAM · 256 GB SSD',
    cond: 'Bueno',
    condEn: 'Good',
    price: 825,
    img: 'assets/img/macbooks/macbook-air-2025.jpg',
    freeShip: true,
  },
  'macbook-air-2025-muybueno': {
    name: 'MacBook Air 13" M4 2025',
    desc: 'Chip M4 · 16 GB RAM · 256 GB SSD',
    descEn: 'Chip M4 · 16 GB RAM · 256 GB SSD',
    cond: 'Muy bueno',
    condEn: 'Very good',
    price: 900,
    img: 'assets/img/macbooks/macbook-air-2025.jpg',
    freeShip: true,
  },
  'macbook-air-2025-excelente': {
    name: 'MacBook Air 13" M4 2025',
    desc: 'Chip M4 · 16 GB RAM · 256 GB SSD',
    descEn: 'Chip M4 · 16 GB RAM · 256 GB SSD',
    cond: 'Excelente',
    condEn: 'Excellent',
    price: 975,
    img: 'assets/img/macbooks/macbook-air-2025.jpg',
    freeShip: true,
  },
  'macbook-air-2026-bueno': {
    name: 'MacBook Air 13" M5 2026',
    desc: 'Chip M5 · 16 GB RAM · 512 GB SSD',
    descEn: 'Chip M5 · 16 GB RAM · 512 GB SSD',
    cond: 'Bueno',
    condEn: 'Good',
    price: 950,
    img: 'assets/img/macbooks/macbook-air-2026.jpg',
    freeShip: true,
  },
  'macbook-air-2026-muybueno': {
    name: 'MacBook Air 13" M5 2026',
    desc: 'Chip M5 · 16 GB RAM · 512 GB SSD',
    descEn: 'Chip M5 · 16 GB RAM · 512 GB SSD',
    cond: 'Muy bueno',
    condEn: 'Very good',
    price: 1025,
    img: 'assets/img/macbooks/macbook-air-2026.jpg',
    freeShip: true,
  },
  'macbook-air-2026-excelente': {
    name: 'MacBook Air 13" M5 2026',
    desc: 'Chip M5 · 16 GB RAM · 512 GB SSD',
    descEn: 'Chip M5 · 16 GB RAM · 512 GB SSD',
    cond: 'Excelente',
    condEn: 'Excellent',
    price: 1100,
    img: 'assets/img/macbooks/macbook-air-2026.jpg',
    freeShip: true,
  },
  'macbook-pro-2022-bueno': {
    name: 'MacBook Pro 13" M2 2022',
    desc: 'Chip M2 · 8 GB RAM · 256 GB SSD',
    descEn: 'Chip M2 · 8 GB RAM · 256 GB SSD',
    cond: 'Bueno',
    condEn: 'Good',
    price: 525,
    img: 'assets/img/macbooks/macbook-pro-2022.jpg',
    freeShip: true,
  },
  'macbook-pro-2022-muybueno': {
    name: 'MacBook Pro 13" M2 2022',
    desc: 'Chip M2 · 8 GB RAM · 256 GB SSD',
    descEn: 'Chip M2 · 8 GB RAM · 256 GB SSD',
    cond: 'Muy bueno',
    condEn: 'Very good',
    price: 600,
    img: 'assets/img/macbooks/macbook-pro-2022.jpg',
    freeShip: true,
  },
  'macbook-pro-2022-excelente': {
    name: 'MacBook Pro 13" M2 2022',
    desc: 'Chip M2 · 8 GB RAM · 256 GB SSD',
    descEn: 'Chip M2 · 8 GB RAM · 256 GB SSD',
    cond: 'Excelente',
    condEn: 'Excellent',
    price: 675,
    img: 'assets/img/macbooks/macbook-pro-2022.jpg',
    freeShip: true,
  },
  'macbook-pro-2023-bueno': {
    name: 'MacBook Pro 14" M3 2023',
    desc: 'Chip M3 · 16 GB RAM · 512 GB SSD',
    descEn: 'Chip M3 · 16 GB RAM · 512 GB SSD',
    cond: 'Bueno',
    condEn: 'Good',
    price: 800,
    img: 'assets/img/macbooks/macbook-pro-2023.jpg',
    freeShip: true,
  },
  'macbook-pro-2023-muybueno': {
    name: 'MacBook Pro 14" M3 2023',
    desc: 'Chip M3 · 16 GB RAM · 512 GB SSD',
    descEn: 'Chip M3 · 16 GB RAM · 512 GB SSD',
    cond: 'Muy bueno',
    condEn: 'Very good',
    price: 900,
    img: 'assets/img/macbooks/macbook-pro-2023.jpg',
    freeShip: true,
  },
  'macbook-pro-2023-excelente': {
    name: 'MacBook Pro 14" M3 2023',
    desc: 'Chip M3 · 16 GB RAM · 512 GB SSD',
    descEn: 'Chip M3 · 16 GB RAM · 512 GB SSD',
    cond: 'Excelente',
    condEn: 'Excellent',
    price: 1000,
    img: 'assets/img/macbooks/macbook-pro-2023.jpg',
    freeShip: true,
  },
  'macbook-pro-2024-bueno': {
    name: 'MacBook Pro 14" M4 2024',
    desc: 'Chip M4 · 16 GB RAM · 512 GB SSD',
    descEn: 'Chip M4 · 16 GB RAM · 512 GB SSD',
    cond: 'Bueno',
    condEn: 'Good',
    price: 1050,
    img: 'assets/img/macbooks/macbook-pro-2024.jpg',
    freeShip: true,
  },
  'macbook-pro-2024-muybueno': {
    name: 'MacBook Pro 14" M4 2024',
    desc: 'Chip M4 · 16 GB RAM · 512 GB SSD',
    descEn: 'Chip M4 · 16 GB RAM · 512 GB SSD',
    cond: 'Muy bueno',
    condEn: 'Very good',
    price: 1175,
    img: 'assets/img/macbooks/macbook-pro-2024.jpg',
    freeShip: true,
  },
  'macbook-pro-2024-excelente': {
    name: 'MacBook Pro 14" M4 2024',
    desc: 'Chip M4 · 16 GB RAM · 512 GB SSD',
    descEn: 'Chip M4 · 16 GB RAM · 512 GB SSD',
    cond: 'Excelente',
    condEn: 'Excellent',
    price: 1300,
    img: 'assets/img/macbooks/macbook-pro-2024.jpg',
    freeShip: true,
  },
  'macbook-pro-2025-bueno': {
    name: 'MacBook Pro 14" M5 2025',
    desc: 'Chip M5 · 16 GB RAM · 512 GB SSD',
    descEn: 'Chip M5 · 16 GB RAM · 512 GB SSD',
    cond: 'Bueno',
    condEn: 'Good',
    price: 1250,
    img: 'assets/img/macbooks/macbook-pro-2025.jpg',
    freeShip: true,
  },
  'macbook-pro-2025-muybueno': {
    name: 'MacBook Pro 14" M5 2025',
    desc: 'Chip M5 · 16 GB RAM · 512 GB SSD',
    descEn: 'Chip M5 · 16 GB RAM · 512 GB SSD',
    cond: 'Muy bueno',
    condEn: 'Very good',
    price: 1375,
    img: 'assets/img/macbooks/macbook-pro-2025.jpg',
    freeShip: true,
  },
  'macbook-pro-2025-excelente': {
    name: 'MacBook Pro 14" M5 2025',
    desc: 'Chip M5 · 16 GB RAM · 512 GB SSD',
    descEn: 'Chip M5 · 16 GB RAM · 512 GB SSD',
    cond: 'Excelente',
    condEn: 'Excellent',
    price: 1500,
    img: 'assets/img/macbooks/macbook-pro-2025.jpg',
    freeShip: true,
  },
  'macbook-pro-2026-bueno': {
    name: 'MacBook Pro 14" M6 2026',
    desc: 'Chip M6 · 16 GB RAM · 1 TB SSD',
    descEn: 'Chip M6 · 16 GB RAM · 1 TB SSD',
    cond: 'Bueno',
    condEn: 'Good',
    price: 1600,
    img: 'assets/img/macbooks/macbook-pro-2026.jpg',
    freeShip: true,
  },
  'macbook-pro-2026-muybueno': {
    name: 'MacBook Pro 14" M6 2026',
    desc: 'Chip M6 · 16 GB RAM · 1 TB SSD',
    descEn: 'Chip M6 · 16 GB RAM · 1 TB SSD',
    cond: 'Muy bueno',
    condEn: 'Very good',
    price: 1750,
    img: 'assets/img/macbooks/macbook-pro-2026.jpg',
    freeShip: true,
  },
  'macbook-pro-2026-excelente': {
    name: 'MacBook Pro 14" M6 2026',
    desc: 'Chip M6 · 16 GB RAM · 1 TB SSD',
    descEn: 'Chip M6 · 16 GB RAM · 1 TB SSD',
    cond: 'Excelente',
    condEn: 'Excellent',
    price: 1900,
    img: 'assets/img/macbooks/macbook-pro-2026.jpg',
    freeShip: true,
  },
  // MACBOOKS_NUEVAS_FIN
};

function getItem(id) {
  // hasOwnProperty: evita que ids como "__proto__"/"constructor" devuelvan
  // propiedades heredadas del prototipo y pasen la validación del checkout.
  return Object.prototype.hasOwnProperty.call(CATALOG, id) ? CATALOG[id] : null;
}

// Enriquece las líneas de Stripe (p. ej. "iPhone 15 Pro (Very good)") con la
// FOTO y la DESCRIPCIÓN del catálogo, emparejando por los ids del metadata de
// la sesión. Sirve para que el correo de confirmación muestre cada producto
// con imagen. Las líneas de Impuestos/Envío no emparejan y quedan tal cual.
// La descripción se guarda en INGLÉS (los correos van en inglés).
function enrichLineItems(lines, metaItems, locale) {
  const prods = (metaItems || [])
    .map((m) => getItem(String(m && m.id || '')))
    .filter(Boolean);
  return (lines || []).map((l) => {
    const name = String(l.name || '');
    for (const p of prods) {
      const cond = locale === 'en' ? (p.condEn || p.cond) : p.cond;
      const label = cond ? `${p.name} (${cond})` : p.name;
      if (name === label || name === p.name || name.startsWith(p.name + ' (')) {
        return { ...l, img: p.img || null, desc: p.descEn || p.desc || null };
      }
    }
    return l;
  });
}

module.exports = { CATALOG, getItem, enrichLineItems };

/* ============================================================
   Impuesto de venta por DESTINO (2026-11-30, pedido del dueño).
   Antes se cobraba 8% fijo a todos (la tasa del programa SSUT de Alabama,
   que es solo para vendedores de fuera del estado). Ahora:
   - Envío a una dirección de ALABAMA → 4% del estado (env TAX_RATE_AL).
     Lo local de la otra ciudad no se cobra: la tienda no tiene presencia
     ahí y envía por paquetería (regla 810-6-5-.04.02 de Alabama).
   - Envío a OTRO estado → 0%.
   - Lo que se vende en la tienda (en persona) se cobra aparte, con la tasa
     completa de Hoover, desde el panel.
   Stripe (tarjeta): el cliente elige en el carrito "Alabama" u "Otro estado"
   (Stripe retiró las tasas por estado del checkout: dynamic_tax_rates da
   "unknown parameter"). PayPal: se calcula solo con la dirección del popup.
   Límite: un envío a una dirección DENTRO de Hoover debería llevar la tasa
   completa de Hoover y sale con 4%. Ver MEMORIA.md §3 ("Impuestos").
   ============================================================ */

const TASA_AL = (() => {
  const n = Number(process.env.TAX_RATE_AL);
  return Number.isFinite(n) && n >= 0 && n < 0.2 ? n : 0.04;
})();

// Tasa (fracción) para un país/estado de envío.
function tasaPara(pais, estado) {
  const p = String(pais || 'US').toUpperCase();
  const e = String(estado || '').trim().toUpperCase();
  return p === 'US' && (e === 'AL' || e === 'ALABAMA') ? TASA_AL : 0;
}

// Líneas de un checkout de Stripe → artículos del pedido. El precio de cada
// línea va SIN impuesto y el impuesto (de las tax rates) se agrega como una
// línea "Impuestos"/"Tax" aparte — igual que antes, cuando el impuesto era su
// propia línea — para que facturas, correos y /track lo sigan separando por
// nombre. Compatible con sesiones viejas (su impuesto ya era una línea).
function lineasDeStripe(data, locale) {
  const lineas = Array.isArray(data) ? data : [];
  let impuesto = 0;
  const items = lineas.map((l) => {
    impuesto += Number(l.amount_tax) || 0;
    const sinImpuesto = l.amount_subtotal != null ? l.amount_subtotal : l.amount_total;
    return { name: l.description, qty: l.quantity, price: (Number(sinImpuesto) || 0) / 100 };
  });
  if (impuesto > 0) {
    items.push({ name: String(locale || '').startsWith('en') ? 'Tax' : 'Impuestos', qty: 1, price: impuesto / 100 });
  }
  return items;
}

module.exports = { TASA_AL, tasaPara, lineasDeStripe };

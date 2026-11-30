/* ============================================================
   Impuesto de venta por DESTINO (2026-11-30, pedido del dueño).
   Antes se cobraba 8% fijo a todos (la tasa del programa SSUT de Alabama,
   que es solo para vendedores de fuera del estado). Ahora:
   - Envío a una dirección de ALABAMA → 4% del estado (env TAX_RATE_AL).
     Lo local de la otra ciudad no se cobra: la tienda no tiene presencia
     ahí y envía por paquetería (regla 810-6-5-.04.02 de Alabama).
   - Envío a una dirección DENTRO de HOOVER → tasa completa de Hoover, 9.5%
     (env TAX_RATE_HOOVER; pedido del dueño 2026-11-30).
   - Envío a OTRO estado → 0%.
   - Lo que se vende en la tienda (en persona) se cobra aparte, con la tasa
     completa de Hoover, desde el panel.
   Stripe (tarjeta): el cliente elige en el carrito "Hoover", "Resto de
   Alabama" u "Otro estado" (Stripe retiró las tasas por estado del checkout:
   dynamic_tax_rates da "unknown parameter"). PayPal: se calcula solo con la
   dirección del popup (Hoover = la ciudad dice "Hoover"). Ver MEMORIA.md §3.
   OJO: muchas direcciones de Hoover usan "Birmingham" como ciudad del correo;
   en PayPal esas salen con 4% (el cliente no elige ahí).
   ============================================================ */

const TASA_AL = (() => {
  const n = Number(process.env.TAX_RATE_AL);
  return Number.isFinite(n) && n >= 0 && n < 0.2 ? n : 0.04;
})();

const TASA_HOOVER = (() => {
  const n = Number(process.env.TAX_RATE_HOOVER);
  return Number.isFinite(n) && n >= 0 && n < 0.2 ? n : 0.095;
})();

// Tasa (fracción) para un país/estado/ciudad de envío.
function tasaPara(pais, estado, ciudad) {
  const p = String(pais || 'US').toUpperCase();
  const e = String(estado || '').trim().toUpperCase();
  if (p !== 'US' || (e !== 'AL' && e !== 'ALABAMA')) return 0;
  return String(ciudad || '').trim().toUpperCase() === 'HOOVER' ? TASA_HOOVER : TASA_AL;
}

// Tasa según lo que eligió el cliente en el carrito ('hoover' | 'AL' | 'otro').
function tasaDestino(destino) {
  if (destino === 'hoover') return TASA_HOOVER;
  if (destino === 'otro') return 0;
  return TASA_AL;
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

module.exports = { TASA_AL, TASA_HOOVER, tasaPara, tasaDestino, lineasDeStripe };

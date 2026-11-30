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
   Límite conocido: un envío a una dirección DENTRO de Hoover debería llevar
   la tasa completa de Hoover; Stripe solo distingue por estado, así que sale
   con 4%. Ver MEMORIA.md §3 ("Impuestos").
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

// Tax Rate de Stripe para Alabama (se busca o se crea UNA vez y se guarda en
// memoria). Checkout lo aplica solo cuando la dirección de envío es de AL
// (dynamic_tax_rates); para los demás estados no cobra impuesto.
let taxRateId = null;
let buscando = null;
function stripeTaxRateAL(stripe) {
  if (taxRateId) return Promise.resolve(taxRateId);
  if (!buscando) {
    const pct = Math.round(TASA_AL * 10000) / 100;
    buscando = (async () => {
      const list = await stripe.taxRates.list({ active: true, limit: 100 });
      const hit = (list.data || []).find((t) => t.metadata && t.metadata.est === 'al-estado'
        && Number(t.percentage) === pct && !t.inclusive && t.state === 'AL');
      if (hit) return hit.id;
      const t = await stripe.taxRates.create({
        display_name: 'Sales tax',
        description: 'Alabama state sales tax (ElectronicST)',
        jurisdiction: 'Alabama',
        country: 'US',
        state: 'AL',
        percentage: pct,
        inclusive: false,
        tax_type: 'sales_tax',
        metadata: { est: 'al-estado' },
      });
      return t.id;
    })().then((id) => { taxRateId = id; return id; }, (e) => { buscando = null; throw e; });
  }
  return buscando;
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

module.exports = { TASA_AL, tasaPara, stripeTaxRateAL, lineasDeStripe };

/* "Paquete de evidencia" de un pedido (protección contra reclamos y
   contracargos, 2026-12-05). PDF en INGLÉS porque lo lee el banco o PayPal:
   el dueño lo descarga desde el panel (Órdenes → pedido → "Descargar paquete
   de evidencia") y lo sube a la página del reclamo.
   Solo pone hechos que el sistema tiene guardados: el pago y sus
   verificaciones, los términos aceptados, el envío y la entrega, el número de
   serie, las fotos y los correos que recibió el cliente. Lo que falta se
   omite (nunca se inventa).
   Diseño: encabezado negro con el logo, línea dorada, títulos de sección en
   dorado oscuro y filas etiqueta/valor (Letter, Helvetica + Times). */
const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

// Logo blanco/dorado con fondo negro horneado (el mismo de los correos).
const LOGO = path.resolve(__dirname, '..', 'public', 'assets', 'img', 'logo-email.png');
const SITIO = 'electronicservicetechnology.com';
const TIENDA = 'ElectronicST · 3659 Lorna Rd, Suite 157, Hoover, AL 35216 · (385) 461-2042 · ' + SITIO;

const NEGRO = '#0b0b0e';
const ORO = '#c8a24b';
const ORO_OSC = '#8a6d1f';
const TINTA = '#16161a';
const GRIS = '#6b6b72';
const LINEA = '#e2e2e6';
const VERDE = '#1f7a3a';
const ROJO = '#b3261e';

const PW = 612;
const PH = 792;
const M = 44;
const CW = PW - M * 2;
const PIE = PH - 40; // donde va el pie de página
const LIMITE = PIE - 14;

const usd = (n) => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Fechas en la hora del negocio (Hoover, AL).
function fecha(v, conHora = true) {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  const dia = d.toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', year: 'numeric' });
  if (!conHora) return dia;
  const hora = d.toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' });
  return `${dia} · ${hora} CT`;
}

const esLineaExtra = (n) => ['impuestos', 'tax', 'envío', 'envio', 'shipping'].includes(String(n || '').trim().toLowerCase());
const esImpuesto = (n) => ['impuestos', 'tax'].includes(String(n || '').trim().toLowerCase());

function direccion(o) {
  return o.address ? String(o.address).split(' | ').filter(Boolean).join(', ') : null;
}

const CARRIER = { usps: 'USPS', ups: 'UPS', fedex: 'FedEx', dhl: 'DHL' };
function urlRastreo(carrier, num) {
  const n = encodeURIComponent(num);
  switch (String(carrier || '').toLowerCase()) {
    case 'usps': return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${n}`;
    case 'ups': return `https://www.ups.com/track?tracknum=${n}`;
    case 'fedex': return `https://www.fedex.com/fedextrack/?trknbr=${n}`;
    case 'dhl': return `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${n}`;
    default: return null;
  }
}

const METODO = {
  card: 'Card', link: 'Card (Stripe Link)', klarna: 'Klarna', affirm: 'Affirm',
  afterpay_clearpay: 'Afterpay', cashapp: 'Cash App Pay', us_bank_account: 'Bank account (ACH)',
};
const WALLET = { apple_pay: 'Apple Pay', google_pay: 'Google Pay', link: 'Link' };
const PP_PROT = { ELIGIBLE: 'Eligible', PARTIALLY_ELIGIBLE: 'Partially eligible', NOT_ELIGIBLE: 'Not eligible' };

// order: fila de online_orders. extra: { invoice, dropoff: {name,address}, fotosDir }.
function buildEvidenciaPdf(order, extra = {}) {
  return new Promise((resolve, reject) => {
    const o = order;
    const p = o.proteccion || {};
    const pp = p.paypal || {};
    const correos = p.correos || {};
    const inv = extra.invoice || null;
    const esPaypal = String(o.stripe_session_id || '').startsWith('pp_');
    const esStripe = /^cs_/.test(String(o.stripe_session_id || ''));
    const esFb = o.origen === 'fb_marketplace';
    const entregado = o.ship_status === 'entregado';
    const dir = direccion(o);
    const hoy = fecha(new Date(), false);

    const doc = new PDFDocument({ size: 'LETTER', margin: 0, bufferPages: true, info: { Title: `Dispute evidence — Order #${o.id}`, Author: 'ElectronicST' } });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    let pagina = 1;
    let y = 0;

    function encabezado() {
      doc.rect(0, 0, PW, 78).fill(NEGRO);
      doc.rect(0, 78, PW, 3).fill(ORO);
      if (fs.existsSync(LOGO)) {
        try { doc.image(LOGO, M - 6, 14, { height: 50 }); } catch (_) { /* sin logo */ }
      }
      doc.font('Times-Roman').fontSize(19).fillColor('#ffffff')
        .text('Dispute evidence', M, 22, { width: CW, align: 'right' });
      doc.font('Helvetica').fontSize(9.5).fillColor('#c9c9cf')
        .text(pagina === 1 ? `Order #${o.id} · prepared ${hoy}` : `Order #${o.id} · page ${pagina}`, M, 48, { width: CW, align: 'right' });
      y = 104;
    }

    function nuevaPagina() {
      doc.addPage({ size: 'LETTER', margin: 0 });
      pagina += 1;
      encabezado();
    }
    const cabe = (h) => { if (y + h > LIMITE) nuevaPagina(); };

    function seccion(titulo, primeraFila = 24) {
      cabe(30 + primeraFila);
      y += 8;
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor(ORO_OSC)
        .text(titulo.toUpperCase(), M, y, { width: CW, characterSpacing: 1.6 });
      y += 14;
      doc.moveTo(M, y).lineTo(M + CW, y).lineWidth(0.6).strokeColor(LINEA).stroke();
      y += 9;
    }

    // Fila etiqueta / valor. color: tinta normal, verde (bien) o rojo (mal).
    function fila(etiqueta, valor, { color = TINTA, negrita = false, col = 170 } = {}) {
      if (valor == null || valor === '') return;
      const w = CW - col;
      doc.font(negrita ? 'Helvetica-Bold' : 'Helvetica').fontSize(10);
      const h = Math.max(doc.heightOfString(String(valor), { width: w }), 12);
      cabe(h + 6);
      doc.font('Helvetica').fontSize(10).fillColor(GRIS).text(etiqueta, M, y, { width: col - 10 });
      doc.font(negrita ? 'Helvetica-Bold' : 'Helvetica').fontSize(10).fillColor(color)
        .text(String(valor), M + col, y, { width: w });
      y += h + 7;
    }

    function altoRecuadro(texto) {
      doc.font('Helvetica').fontSize(10);
      return doc.heightOfString(texto, { width: CW - 28, lineGap: 2 }) + 24;
    }
    function recuadro(texto) {
      const h = altoRecuadro(texto);
      cabe(h + 6);
      doc.roundedRect(M, y, CW, h, 7).lineWidth(0.9).fillAndStroke('#fffaf0', ORO);
      doc.font('Helvetica').fontSize(10).fillColor(TINTA)
        .text(texto, M + 14, y + 12, { width: CW - 28, lineGap: 2 });
      y += h + 10;
    }

    // ================= Página 1 =================
    encabezado();
    const estado = entregado ? 'paid, shipped and delivered'
      : o.tracking_number ? 'paid and shipped' : 'paid';
    doc.font('Times-Roman').fontSize(22).fillColor(TINTA).text(`Order #${o.id} — ${estado}`, M, y, { width: CW });
    y += 30;
    doc.font('Helvetica').fontSize(9).fillColor(GRIS).text(TIENDA, M, y, { width: CW });
    y += 22;

    // Fotos que se pueden incrustar (JPG/PNG que existan en el volumen).
    const fotos = (Array.isArray(o.fotos) ? o.fotos : [])
      .filter((f) => f && f.file && /\.(jpe?g|png)$/i.test(f.file) && extra.fotosDir && fs.existsSync(path.join(extra.fotosDir, path.basename(f.file))));

    // ---------- Summary (primero: es lo que lee el revisor) ----------
    const frases = [];
    if (esStripe && (p.tres_ds === 'verificado' || p.tres_ds === 'intentado')) frases.push('The cardholder authenticated the payment with 3D Secure through the issuing bank.');
    else if (esStripe && p.wallet) frases.push(`The cardholder paid with ${WALLET[p.wallet] || p.wallet}, confirmed on their own device.`);
    if (esStripe && p.cvc === 'ok' && p.postal === 'ok') frases.push('The card security code and billing postal code matched.');
    if (esPaypal && pp.proteccion === 'ELIGIBLE') frases.push('PayPal marked this payment as eligible for Seller Protection, and the tracking number was provided to PayPal.');
    if (p.terminos_at) frases.push('The customer accepted our Terms of Sale before paying.');
    if (entregado) {
      frases.push(`The item was delivered to the shipping address on file${o.delivered_at ? ` on ${fecha(o.delivered_at, false)}` : ''}, as confirmed by the carrier${o.con_firma ? ' with signature confirmation' : ''}.`);
    } else if (o.tracking_number) {
      frases.push('The item was shipped to the shipping address on file with tracking.');
    }
    if (o.serie && fotos.length) frases.push('The serial number and the photos taken before shipping identify the exact unit sent.');
    else if (o.serie) frases.push('The serial number identifies the exact unit sent.');
    if (frases.length) {
      const txt = `${frases.join(' ')} We respectfully request that the dispute be resolved in our favor.`;
      seccion('Summary for the reviewer', altoRecuadro(txt) + 6);
      recuadro(txt);
    }


    // ---------- Transaction ----------
    seccion('Transaction');
    const productos = (o.items || []).filter((i) => i && i.name && !esLineaExtra(i.name));
    const impuesto = (o.items || []).filter((i) => i && esImpuesto(i.name)).reduce((a, i) => a + (Number(i.price) || 0), 0);
    const envio = (o.items || []).filter((i) => i && esLineaExtra(i.name) && !esImpuesto(i.name)).reduce((a, i) => a + (Number(i.price) || 0), 0);
    const sumaProd = productos.reduce((a, i) => a + (Number(i.price) || 0), 0);
    fila('Date', fecha(p.pagado_at || (pp && pp.pagado_at) || o.created_at));
    fila('Order', `#${o.id}${inv && inv.invoice_number ? ` · receipt ${inv.invoice_number}` : ''}`);
    fila(productos.length > 1 ? 'Products' : 'Product', productos.map((i) => `${i.name}${Number(i.qty) > 1 ? ` × ${i.qty}` : ''}`).join('\n') || null);
    const desglose = [];
    if (sumaProd) desglose.push(`products ${usd(sumaProd)}`);
    if (impuesto) desglose.push(`tax ${usd(impuesto)}`);
    if (!esFb) desglose.push(envio ? `shipping ${usd(envio)}` : 'free shipping');
    fila('Amount', `${usd(o.total)}${desglose.length > 1 ? ` (${desglose.join(' + ').replace('+ free', '· free')})` : ''}`);
    let pago;
    if (esPaypal) pago = `PayPal · order ${o.stripe_session_id.slice(3)}${pp.capture_id ? ` · capture ${pp.capture_id}` : ''}`;
    else if (esStripe) pago = `${METODO[p.metodo] || 'Card'} through Stripe Checkout on ${SITIO}${p.cargo_id ? ` · charge ${p.cargo_id}` : ''}`;
    else if (esFb) pago = 'Facebook Marketplace sale (paid directly to the seller)';
    fila('Paid with', pago);
    fila('Customer', [o.customer_name, o.email, o.phone].filter(Boolean).join(' · ') || null);
    fila('Shipping address', dir);

    // ---------- Payment verification ----------
    if (esStripe && (p.tarjeta || p.metodo || p.tres_ds || p.riesgo)) {
      seccion('Payment verification');
      if (p.tarjeta) {
        fila('Card', [p.tarjeta, p.pais_tarjeta ? `issued in ${p.pais_tarjeta === 'US' ? 'the US' : p.pais_tarjeta}` : null, p.wallet ? `paid with ${WALLET[p.wallet] || p.wallet}` : null].filter(Boolean).join(' · '));
      } else if (p.metodo) {
        fila('Payment method', METODO[p.metodo] || p.metodo);
      }
      if (p.tarjeta) {
        const tres = {
          verificado: ['Authenticated by the issuing bank (liability shift)', VERDE],
          intentado: ['Attempted — the issuing bank does not support it (liability shift)', VERDE],
          fallo: ['Failed', ROJO],
        }[p.tres_ds];
        if (tres) fila('3D Secure', tres[0], { color: tres[1], negrita: true });
        else if (p.wallet) fila('Authentication', `${WALLET[p.wallet] || p.wallet} (confirmed on the cardholder's device)`, { color: VERDE, negrita: true });
        else fila('3D Secure', 'Not requested', { color: GRIS });
        const chk = (v) => (v === 'ok' ? ['Pass', VERDE, true] : v === 'fallo' ? ['Fail', ROJO, true] : ['Not checked', GRIS, false]);
        const c1 = chk(p.cvc);
        fila('CVC check', c1[0], { color: c1[1], negrita: c1[2] });
        const c2 = chk(p.postal);
        fila('Postal code check', c2[0], { color: c2[1], negrita: c2[2] });
      }
      if (p.riesgo) {
        fila('Stripe Radar risk', { normal: 'Normal', elevado: 'Elevated', alto: 'Highest' }[p.riesgo] || p.riesgo,
          { color: p.riesgo === 'normal' ? TINTA : ROJO });
      }
    }
    if (esPaypal && (pp.proteccion || pp.rastreo_at)) {
      seccion('PayPal');
      if (pp.proteccion) {
        fila('Seller Protection', PP_PROT[pp.proteccion] || pp.proteccion,
          { color: pp.proteccion === 'ELIGIBLE' ? VERDE : TINTA, negrita: pp.proteccion === 'ELIGIBLE' });
      }
      if (pp.rastreo_at) fila('Tracking sent to PayPal', `${fecha(pp.rastreo_at)}${pp.rastreo_numero ? ` · ${pp.rastreo_numero}` : ''}`);
    }

    // ---------- Terms ----------
    if (!esFb) {
      // La garantía pasó de 30 a 90 días el 7 dic. 2026: cada pedido muestra la
      // que aceptó el cliente cuando pagó (no la de hoy).
      const cuando = new Date(p.terminos_at || p.pagado_at || (pp && pp.pagado_at) || o.created_at || Date.now());
      const dias = cuando < new Date('2026-12-07T06:00:00Z') ? 30 : 90;
      const garantia = `Our ${dias}-day warranty: if the device fails, we repair it; if we can’t, we replace it or refund the customer.`;
      const txt = p.terminos_at
        ? `Before paying, the customer checked the required box “I agree to ElectronicST’s Terms of Sale, including the ${dias}-day warranty and return policy” (${fecha(p.terminos_at)}). Terms: ${SITIO}/terms. ${garantia}`
        : `Our Terms of Sale are published at ${SITIO}/terms and linked at the bottom of every page of the website. ${garantia}`;
      // El título nunca se queda solo al final de una página.
      seccion(p.terminos_at ? 'Terms accepted at checkout' : 'Terms of sale', altoRecuadro(txt) + 6);
      recuadro(txt);
    }

    // ---------- Shipping and delivery ----------
    seccion('Shipping and delivery');
    if (o.tracking_number) {
      const carrier = CARRIER[String(o.carrier || '').toLowerCase()] || o.carrier || 'Carrier';
      fila('Carrier', `${carrier}${o.con_firma ? ' · Signature Confirmation' : ''}`, { negrita: true });
      fila('Tracking', o.tracking_number, { negrita: true });
      const url = urlRastreo(o.carrier, o.tracking_number);
      if (url) fila('Carrier tracking page', url, { color: GRIS });
      const d = extra.dropoff && extra.dropoff.address ? [extra.dropoff.name, extra.dropoff.address].filter(Boolean).join(', ') : null;
      if (o.shipped_at) fila(fecha(o.shipped_at), `Shipped${d ? ` — dropped off at ${d}` : ''}`);
      if (entregado) {
        fila(o.delivered_at ? fecha(o.delivered_at) : 'Delivered',
          `Delivered${dir ? ` to ${dir}` : ''} (confirmed by ${carrier} tracking)${o.con_firma ? ' — signature required' : ''}`,
          { color: VERDE, negrita: true });
      } else if (o.expected_delivery) {
        // DATE de pg llega como Date a medianoche UTC: se fija al mediodía.
        const ed = o.expected_delivery instanceof Date ? o.expected_delivery.toISOString().slice(0, 10) : String(o.expected_delivery).slice(0, 10);
        fila('Expected delivery', fecha(ed + 'T17:00:00Z', false));
      }
    } else {
      fila('Status', 'Not shipped yet', { color: GRIS });
    }

    // ---------- The exact unit shipped ----------
    if (o.serie || fotos.length) {
      // La sección con las fotos empieza en página nueva si no cabe la primera fila.
      seccion('The exact unit shipped', fotos.length ? 190 : 24);
      if (o.serie) fila('Serial number / IMEI', `${o.serie}${inv && inv.invoice_number ? ` (also printed on receipt ${inv.invoice_number})` : ''}`, { negrita: true });
      const gap = 14;
      const fw = (CW - gap) / 2;
      const fh = Math.round(fw * 0.58);
      for (let i = 0; i < fotos.length; i += 2) {
        cabe(fh + 26);
        for (let k = 0; k < 2 && i + k < fotos.length; k++) {
          const f = fotos[i + k];
          const x = M + k * (fw + gap);
          doc.save();
          doc.roundedRect(x, y, fw, fh, 6).clip();
          doc.rect(x, y, fw, fh).fill('#eeeeef');
          try {
            doc.image(path.join(extra.fotosDir, path.basename(f.file)), x, y, { cover: [fw, fh], align: 'center', valign: 'center' });
          } catch (_) { /* foto ilegible: queda el gris */ }
          doc.restore();
          doc.font('Helvetica').fontSize(8.5).fillColor(GRIS)
            .text(`Photo ${i + k + 1}${f.at ? ` · taken before shipping, added ${fecha(f.at)}` : ''}`, x, y + fh + 5, { width: fw });
        }
        y += fh + 24;
      }
    }

    // ---------- Messages sent ----------
    if (o.email) {
      const msgs = [[fecha(o.created_at), `Order confirmation with the receipt (PDF) and tracking page link`]];
      if (o.email_shipped) msgs.push([fecha(correos.email_shipped || o.shipped_at), `“Your order is on its way” with the ${CARRIER[String(o.carrier || '').toLowerCase()] || ''} tracking number`.replace('the  tracking', 'the tracking')]);
      if (o.email_transit) msgs.push([fecha(correos.email_transit) || 'After shipping', '“In transit” update']);
      if (o.email_delivered) msgs.push([fecha(correos.email_delivered || o.delivered_at) || 'On delivery', '“Delivered” notice']);
      // Lista corta: va entera en la misma página.
      seccion('Messages sent to the customer', (msgs.length + 1) * 19);
      fila('Email address', o.email);
      for (const [cuando, que] of msgs) fila(cuando || '—', que);
    }

    // ---------- Pie de página (todas las páginas) ----------
    const rango = doc.bufferedPageRange();
    for (let i = 0; i < rango.count; i++) {
      doc.switchToPage(rango.start + i);
      doc.moveTo(M, PIE - 8).lineTo(M + CW, PIE - 8).lineWidth(0.6).strokeColor(LINEA).stroke();
      doc.font('Helvetica').fontSize(8.5).fillColor('#8a8a92')
        .text(`Page ${i + 1} of ${rango.count}`, M, PIE, { width: CW / 2, lineBreak: false });
      doc.text('ElectronicST · Hoover, AL', M + CW / 2, PIE, { width: CW / 2, align: 'right', lineBreak: false });
    }
    doc.end();
  });
}

module.exports = { buildEvidenciaPdf };

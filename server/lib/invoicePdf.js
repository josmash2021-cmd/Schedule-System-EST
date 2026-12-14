/* Generador del PDF del Bill of Sale con pdfkit: replica el diseño del
   documento del panel (InvoiceDoc): header con logo, cajas Service Provider /
   Client Information con cada dato identificado por su etiqueta (NAME /
   PHONE NUMBER / ADDRESS / EMAIL), Sale Information, tabla de artículos,
   totales, garantía y términos.
   Letter (612×792 pt), monocromo, fuentes Helvetica de serie.
   Es el diseño de ElectronicST que se queda (el 2026-12-14 se probó uno
   "moderno" con franja negra y el dueño lo rechazó por genérico).
   Servicios (2026-12-14): título INVOICE con doc_kind 'invoice', líneas por
   hora (unit 'hr': "1 h" y "$35.00/h"), secciones con su subtotal
   (Development, Integration) y detalle en gris de varias líneas. */
const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

// Logo EST negro + brazo dorado (fondo transparente): la versión normal es
// blanca y no se ve sobre el papel blanco del documento.
const LOGO = path.resolve(__dirname, '..', 'public', 'assets', 'img', 'logo-receipt.png');

const money = (n) => `$${Number(n || 0).toFixed(2)}`;

// pg devuelve sale_date (tipo DATE) como Date y sale_time como "HH:MM:SS";
// en el PDF van formateados en inglés (MM/DD/YYYY y HH:MM), nunca el crudo.
function fmtDate(v) {
  if (!v) return '—';
  if (v instanceof Date) {
    const iso = v.toISOString().slice(0, 10); // YYYY-MM-DD
    const [y, m, d] = iso.split('-');
    return `${m}/${d}/${y}`;
  }
  const s = String(v);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[2]}/${m[3]}/${m[1]}` : s;
}
// Hora en formato 12h (5:44 PM), no 24h.
function fmtTime(v) {
  if (!v) return '—';
  const s = String(v);
  const m = s.match(/^(\d{2}):(\d{2})/);
  if (!m) return s;
  let h = Number(m[1]);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m[2]} ${ampm}`;
}

// El método de pago se guarda en español en la DB; el PDF va en inglés.
const PAYMENT_EN = { tarjeta: 'Card', efectivo: 'Cash', transferencia: 'Transfer', otro: 'Other' };
const fmtPayment = (v) => PAYMENT_EN[String(v || '').toLowerCase()] || v || '—';

// Dimensiones de un PNG leyendo su cabecera IHDR (sin dependencias).
function pngSize(file) {
  try {
    const buf = fs.readFileSync(file);
    if (buf.length > 24 && buf.toString('ascii', 12, 16) === 'IHDR') {
      return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
    }
  } catch (_) { /* sin logo */ }
  return null;
}

function caja(doc, x, y, w, h) {
  doc.roundedRect(x, y, w, h, 6).lineWidth(0.8).strokeColor('#bbbbbb').stroke();
}

function tituloCaja(doc, text, x, y, w) {
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#55555c')
    .text(text, x + 14, y + 12, { width: w - 28, characterSpacing: 1.2 });
  doc.moveTo(x + 14, y + 24).lineTo(x + w - 14, y + 24)
    .lineWidth(0.5).strokeColor('#dddddd').stroke();
}

// Número de serie / IMEI del equipo de la orden (protección contra reclamos):
// lo escribe el dueño en el pedido y sale impreso en el recibo.
async function serieDeOrden(inv) {
  if (inv.order_serie !== undefined) return inv.order_serie || null;
  if (!inv.order_id) return null;
  try {
    const { pool } = require('../db');
    const r = await pool.query('SELECT serie FROM online_orders WHERE id = $1', [inv.order_id]);
    return (r.rows[0] && r.rows[0].serie) || null;
  } catch (_) {
    return null;
  }
}

// invoice: fila de `invoices` (campos texto + items JSONB).
// Devuelve un Buffer con el PDF listo para descargar o adjuntar por correo.
async function buildInvoicePdf(inv) {
  const serie = await serieDeOrden(inv);
  return dibujarRecibo(inv, serie);
}

function dibujarRecibo(inv, serie) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'LETTER', margin: 0 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const PW = 612;
    const M = 48;         // margen lateral
    const CW = PW - M * 2; // ancho de contenido
    let y = M;

    // ---------- Header ----------
    const logoH = 54;
    let brandX = M;
    if (fs.existsSync(LOGO)) {
      try {
        doc.image(LOGO, M, y, { height: logoH });
        const dims = pngSize(LOGO);
        const logoW = dims ? (logoH * dims.w / dims.h) : logoH;
        brandX = M + logoW + 14;
      } catch (_) { /* si el logo falla, solo texto */ }
    }
    doc.font('Helvetica-Bold').fontSize(17).fillColor('#111')
      .text(inv.seller_name || 'ElectronicST, LLC', brandX, y + 8, { width: 250 });
    doc.font('Helvetica').fontSize(8).fillColor('#55555c')
      .text('S A L E S   &   R E P A I R   S E R V I C E', brandX, y + 30, { characterSpacing: 1 });

    doc.font('Helvetica-Bold').fontSize(21).fillColor('#111')
      .text(inv.doc_kind === 'invoice' ? 'INVOICE' : 'RECEIPT', M, y + 10, { width: CW, align: 'right' });
    if (inv.invoice_number) {
      doc.font('Helvetica').fontSize(9).fillColor('#55555c')
        .text(inv.invoice_number, M, y + 36, { width: CW, align: 'right' });
    }
    y += logoH + 14;
    doc.moveTo(M, y).lineTo(PW - M, y).lineWidth(1.6).strokeColor('#111111').stroke();
    y += 18;

    // ---------- Seller / Buyer ----------
    // Cada dato va identificado con su etiqueta en gris encima del valor
    // (NAME / PHONE NUMBER / ADDRESS / EMAIL), en dos columnas de campos por
    // caja como el recibo de referencia. Lo que no cabe en media columna
    // (dirección o correo largos) baja a su propia fila a ancho completo.
    const colGap = 14;
    const colW = (CW - colGap) / 2;
    const infoPad = 14;
    const infoGap = 16;
    const LBL_H = 9.5;  // altura de la etiqueta sobre el valor
    const ROW_GAP = 9;  // aire entre filas de campos

    function layoutInfo(d, w) {
      const cw2 = (w - infoPad * 2 - infoGap) / 2;
      doc.font('Helvetica').fontSize(10);
      const fits = (v) => !v || doc.widthOfString(String(v)) <= cw2;
      const filas = [
        [{ l: 'NAME', v: d.name, b: true }, { l: 'PHONE NUMBER', v: d.phone }],
      ];
      if (fits(d.address) && fits(d.email)) {
        filas.push([{ l: 'ADDRESS', v: d.address }, { l: 'EMAIL', v: d.email }]);
      } else {
        if (d.address) filas.push([{ l: 'ADDRESS', v: d.address, fw: true }]);
        if (d.email) filas.push([{ l: 'EMAIL', v: d.email, fw: true }]);
      }
      return { cw2, fullW: w - infoPad * 2, filas };
    }

    const altoValor = (f, w) => {
      doc.font(f.b ? 'Helvetica-Bold' : 'Helvetica').fontSize(10);
      return LBL_H + doc.heightOfString(String(f.v), { width: w });
    };

    function altoInfo(d, w) {
      const { cw2, fullW, filas } = layoutInfo(d, w);
      let h = 33; // título de la caja
      let alguna = false;
      for (const fila of filas) {
        let altoFila = 0;
        for (const f of fila) if (f.v) altoFila = Math.max(altoFila, altoValor(f, f.fw ? fullW : cw2));
        if (altoFila) { alguna = true; h += altoFila + ROW_GAP; }
      }
      if (!alguna) h += 14;
      return h + 6; // aire inferior
    }

    function cajaInfo(titulo, d, x, y, w, h) {
      caja(doc, x, y, w, h);
      tituloCaja(doc, titulo, x, y, w);
      const { cw2, fullW, filas } = layoutInfo(d, w);
      const xL = x + infoPad;
      const xR = xL + cw2 + infoGap;
      let cy = y + 33;
      let alguna = false;
      for (const fila of filas) {
        let altoFila = 0;
        for (let i = 0; i < fila.length; i++) {
          const f = fila[i];
          if (!f.v) continue;
          alguna = true;
          const fx = f.fw ? xL : (i === 0 ? xL : xR);
          const fw = f.fw ? fullW : cw2;
          doc.font('Helvetica-Bold').fontSize(6.5).fillColor('#8a8a92')
            .text(f.l, fx, cy, { width: fw, characterSpacing: 0.8 });
          doc.font(f.b ? 'Helvetica-Bold' : 'Helvetica').fontSize(10).fillColor('#111')
            .text(String(f.v), fx, cy + LBL_H, { width: fw });
          altoFila = Math.max(altoFila, altoValor(f, fw));
        }
        if (altoFila) cy += altoFila + ROW_GAP;
      }
      if (!alguna) {
        doc.font('Helvetica').fontSize(10).fillColor('#55555c').text('—', xL, cy);
      }
    }

    const seller = {
      name: inv.seller_name || 'ElectronicST, LLC',
      phone: inv.seller_phone, address: inv.seller_address, email: inv.seller_email,
    };
    const buyer = {
      name: inv.buyer_name,
      phone: inv.buyer_phone, address: inv.buyer_address, email: inv.buyer_email,
    };
    const infoH = Math.max(altoInfo(seller, colW), altoInfo(buyer, colW));
    cajaInfo('SERVICE PROVIDER', seller, M, y, colW, infoH);
    cajaInfo('CLIENT INFORMATION', buyer, M + colW + colGap, y, colW, infoH);
    y += infoH + 14;

    // ---------- Sale information ----------
    const saleH = 74;
    caja(doc, M, y, CW, saleH);
    tituloCaja(doc, 'SALE INFORMATION', M, y, CW);
    const rowY = y + 34;
    const halfW = CW / 2;
    const saleRows = [
      ['Date:', fmtDate(inv.sale_date), 'Time:', fmtTime(inv.sale_time)],
      ['Payment Method:', fmtPayment(inv.payment_method), serie ? 'Serial / IMEI:' : '', serie || ''],
    ];
    saleRows.forEach((r, i) => {
      const ry = rowY + i * 16;
      doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#111').text(r[0], M + 14, ry, { continued: true });
      doc.font('Helvetica').text(' ' + r[1]);
      doc.font('Helvetica-Bold').text(r[2], M + 14 + halfW, ry, { continued: true });
      doc.font('Helvetica').text(' ' + r[3]);
    });
    y += saleH + 14;

    // ---------- Items ----------
    // Alto de cada fila según su texto (el detalle puede ocupar varias
    // líneas); las secciones agregan una fila con su nombre, horas y subtotal.
    const items = (inv.items || []).filter((i) => i && (i.description || i.name));
    const headH = 24;
    const SEC_H = 20;
    const cQty = M + CW - 260, cPrice = M + CW - 190, cAmt = M + CW - 100;
    const descW = cQty - M - 30;
    const esHora = (i) => i.unit === 'hr';
    const todoHoras = items.length > 0 && items.every(esHora);
    const horasTxt = (n) => `${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} h`;
    const importe = (i) => (Number(i.qty) || 1) * (Number(i.price) || 0);
    const grupos = [];
    for (const it of items) {
      const sec = String(it.section || '').trim();
      const ult = grupos[grupos.length - 1];
      if (ult && ult.section === sec) ult.items.push(it);
      else grupos.push({ section: sec, items: [it] });
    }
    const medir = (i) => {
      doc.font('Helvetica-Bold').fontSize(10);
      const tH = doc.heightOfString(String(i.description || i.name), { width: descW });
      if (!i.desc) return { tH, rowH: Math.max(20, tH + 8) };
      doc.font('Helvetica').fontSize(8.5);
      const dH = doc.heightOfString(String(i.desc), { width: descW });
      return { tH, rowH: Math.max(34, tH + 1.5 + dH + 10) };
    };
    let filasH = 0;
    for (const g of grupos) {
      if (g.section) filasH += SEC_H;
      for (const i of g.items) filasH += medir(i).rowH;
    }
    const subtotal = Number(inv.subtotal) || items.reduce((a, i) => a + importe(i), 0);
    const taxTotal = Number(inv.tax_total) || 0;
    const shipTotal = Number(inv.shipping_total) || 0;
    const total = Number(inv.total) || (subtotal + taxTotal + shipTotal);
    const totalsH = (shipTotal > 0 ? 4 : 3) * 18 + 14;
    const boxH2 = 34 + headH + filasH + totalsH + 16;
    // Si la caja no cabe en lo que queda de la hoja, empieza en una nueva.
    if (y + boxH2 > 728 && boxH2 <= 792 - M - 64) { doc.addPage({ size: 'LETTER', margin: 0 }); y = M; }

    caja(doc, M, y, CW, boxH2);
    tituloCaja(doc, 'ITEM DESCRIPTION', M, y, CW);

    // Encabezados de tabla
    const tY = y + 32;
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#55555c');
    doc.text('DESCRIPTION', M + 14, tY, { characterSpacing: 1 });
    doc.text(todoHoras ? 'HOURS' : 'QTY', cQty, tY, { width: 50, align: 'center', characterSpacing: 1 });
    doc.text(todoHoras ? 'RATE' : 'PRICE', cPrice, tY, { width: 80, align: 'right', characterSpacing: 1 });
    doc.text('AMOUNT', cAmt, tY, { width: 86, align: 'right', characterSpacing: 1 });
    doc.moveTo(M + 14, tY + 12).lineTo(PW - M - 14, tY + 12).lineWidth(0.7).strokeColor('#999999').stroke();

    // Filas: título del artículo en negrita y descripción debajo en gris.
    let ry = tY + headH;
    for (const g of grupos) {
      if (g.section) {
        const hG = g.items.filter(esHora).reduce((a, i) => a + (Number(i.qty) || 0), 0);
        doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#55555c')
          .text(g.section.toUpperCase(), M + 14, ry + 2, { width: descW, characterSpacing: 1.2, lineBreak: false });
        if (hG) doc.font('Helvetica').fontSize(9).fillColor('#8a8a92').text(horasTxt(hG), cQty, ry + 1, { width: 50, align: 'center', lineBreak: false });
        doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#111')
          .text(money(g.items.reduce((a, i) => a + importe(i), 0)), cAmt, ry + 1, { width: 86, align: 'right', lineBreak: false });
        ry += SEC_H;
      }
      for (const i of g.items) {
        const qty = Number(i.qty) || 1;
        const price = Number(i.price) || 0;
        const { tH, rowH } = medir(i);
        doc.font('Helvetica-Bold').fontSize(10).fillColor('#111');
        doc.text(String(i.description || i.name), M + 14, ry, { width: descW });
        if (i.desc) {
          doc.font('Helvetica').fontSize(8.5).fillColor('#8a8a92');
          doc.text(String(i.desc), M + 14, ry + tH + 1.5, { width: descW });
        }
        doc.font('Helvetica').fontSize(10).fillColor('#111');
        doc.text(esHora(i) ? horasTxt(qty) : String(qty), cQty, ry, { width: 50, align: 'center' });
        doc.text(esHora(i) ? `${money(price)}/h` : money(price), cPrice, ry, { width: 80, align: 'right' });
        doc.text(money(qty * price), cAmt, ry, { width: 86, align: 'right' });
        doc.moveTo(M + 14, ry + rowH - 6).lineTo(PW - M - 14, ry + rowH - 6).lineWidth(0.4).strokeColor('#e2e2e6').stroke();
        ry += rowH;
      }
    }

    // Totales
    ry += 8;
    const totX = cPrice - 20;
    doc.font('Helvetica').fontSize(10).fillColor('#111');
    doc.text('Subtotal', totX, ry, { width: 100, align: 'right' });
    doc.text(money(subtotal), cAmt, ry, { width: 86, align: 'right' }); ry += 18;
    doc.text('Tax', totX, ry, { width: 100, align: 'right' });
    doc.text(money(taxTotal), cAmt, ry, { width: 86, align: 'right' }); ry += 18;
    if (shipTotal > 0) {
      doc.text('Shipping', totX, ry, { width: 100, align: 'right' });
      doc.text(money(shipTotal), cAmt, ry, { width: 86, align: 'right' }); ry += 18;
    }
    doc.moveTo(totX, ry).lineTo(PW - M - 14, ry).lineWidth(1.2).strokeColor('#111111').stroke();
    ry += 6;
    doc.font('Helvetica-Bold').fontSize(13).fillColor('#111');
    doc.text('Total', totX, ry, { width: 100, align: 'right' });
    doc.text(money(total), cAmt, ry, { width: 86, align: 'right' });
    y += boxH2 + 14;

    // ---------- Warranty / Terms / Notes ----------
    const extras = [
      ['WARRANTY', inv.warranty_text],
      ['TERMS', inv.terms_text],
      ['NOTES', inv.notes],
    ].filter(([, v]) => v);
    for (const [t, v] of extras) {
      const h = 46 + Math.ceil(String(v).length / 95) * 12;
      if (y + h > 728) { doc.addPage({ size: 'LETTER', margin: 0 }); y = M; }
      caja(doc, M, y, CW, h);
      tituloCaja(doc, t, M, y, CW);
      doc.font('Helvetica').fontSize(9.5).fillColor('#333338')
        .text(String(v), M + 14, y + 32, { width: CW - 28 });
      y += h + 12;
    }

    // ---------- Footer ----------
    doc.font('Helvetica').fontSize(8.5).fillColor('#8a8a92')
      .text(`Thank you for your purchase — ${inv.seller_name || 'ElectronicST, LLC'}`, M, 736, { width: CW, align: 'center' });

    doc.end();
  });
}

module.exports = { buildInvoicePdf };

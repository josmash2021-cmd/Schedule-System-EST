/* Generador del PDF de recibos y facturas con pdfkit. Replica el documento
   del panel (InvoiceDoc en admin-app/src/pages/Invoices.jsx).
   Diseño moderno (2026-12-14, pedido del dueño: "moderniza los invoices"):
   franja negra arriba con el logo blanco/dorado y el título, filo dorado,
   De / Para sin cajas, total grande con fecha y pago, tabla limpia con
   líneas finas, secciones con subtotal (Development, Integration…), líneas
   por hora ("3 h · $20.00/h"), totales a la derecha y garantía/términos/
   notas en renglones. Todo en inglés. Letter (612×792 pt), Helvetica. */
const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

// Logo blanco con el brazo dorado: va sobre la franja negra.
const LOGO = path.resolve(__dirname, '..', 'public', 'assets', 'img', 'logo-cruise.png');

const INK = '#111111';
const SUB = '#55555c';
const MUTED = '#8a8a92';
const LINE = '#e4e4e8';
const GOLD = '#c8a24b';
const BAND = '#0b0b0c';

const money = (n) => {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  return (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};
const horas = (n) => `${Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })} h`;

const MESES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// pg devuelve sale_date (DATE) como Date y sale_time como "HH:MM:SS"; el
// panel manda 'YYYY-MM-DD'. En el PDF: "December 14, 2026" y "3:20 PM".
function partesFecha(v) {
  if (!v) return null;
  const s = v instanceof Date ? v.toISOString().slice(0, 10) : String(v);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? { y: m[1], m: Number(m[2]), d: Number(m[3]) } : null;
}
function fechaCorta(v) {
  const p = partesFecha(v);
  return p ? `${MESES[p.m - 1].slice(0, 3)} ${p.d}, ${p.y}` : (v ? String(v) : '—');
}
function fmtTime(v) {
  if (!v) return null;
  const m = String(v).match(/^(\d{2}):(\d{2})/);
  if (!m) return String(v);
  let h = Number(m[1]);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m[2]} ${ampm}`;
}

// El método de pago se guarda en español en la DB; el PDF va en inglés.
const PAYMENT_EN = { tarjeta: 'Card', efectivo: 'Cash', transferencia: 'Bank transfer', otro: 'Other' };
const fmtPayment = (v) => PAYMENT_EN[String(v || '').toLowerCase()] || v || null;

const esEST = (nombre) => !nombre || /electronic\s*st/i.test(nombre);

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

// Artículos agrupados por sección (en el orden en que vienen: las líneas
// seguidas con la misma sección forman un grupo; sin sección = grupo suelto).
function agrupar(items) {
  const grupos = [];
  for (const it of items) {
    const sec = it.section || '';
    const ult = grupos[grupos.length - 1];
    if (ult && ult.section === sec) ult.items.push(it);
    else grupos.push({ section: sec, items: [it] });
  }
  return grupos;
}

// invoice: fila de `invoices` (campos texto + items JSONB).
// Devuelve un Buffer con el PDF listo para descargar o adjuntar por correo.
async function buildInvoicePdf(inv) {
  const serie = await serieDeOrden(inv);
  return dibujar(inv, serie);
}

function dibujar(inv, serie) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'LETTER', margin: 0, bufferPages: true, info: { Title: `${inv.doc_kind === 'invoice' ? 'Invoice' : 'Receipt'} ${inv.invoice_number || ''}`.trim(), Author: inv.seller_name || 'ElectronicST, LLC' } });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const PW = 612;
    const PH = 792;
    const M = 48;
    const CW = PW - M * 2;
    const FONDO = PH - 64; // lo que queda arriba del pie
    const vendedor = inv.seller_name || 'ElectronicST, LLC';
    const titulo = inv.doc_kind === 'invoice' ? 'INVOICE' : 'RECEIPT';

    const raya = (x1, y1, x2, color = LINE, w = 0.6) => {
      doc.moveTo(x1, y1).lineTo(x2, y1).lineWidth(w).strokeColor(color).stroke();
    };
    const etiqueta = (t, x, y, opts = {}) => {
      doc.font('Helvetica-Bold').fontSize(6.8).fillColor(opts.color || MUTED)
        .text(t.toUpperCase(), x, y, { characterSpacing: 1.4, lineBreak: false, ...opts });
    };

    // ---------- Franja negra ----------
    const BH = 118;
    doc.rect(0, 0, PW, BH).fill(BAND);
    const filo = doc.linearGradient(0, 0, PW, 0);
    filo.stop(0, '#7d6326').stop(0.5, '#e6c97c').stop(1, '#7d6326');
    doc.rect(0, BH, PW, 2).fill(filo);

    let logoOk = false;
    if (esEST(inv.seller_name) && fs.existsSync(LOGO)) {
      try {
        const lh = 46;
        doc.image(LOGO, M, (BH - lh) / 2, { height: lh });
        logoOk = true;
      } catch (_) { /* solo texto */ }
    }
    if (!logoOk) {
      doc.font('Helvetica-Bold').fontSize(18).fillColor('#ffffff')
        .text(vendedor, M, 48, { width: 300, lineBreak: false, ellipsis: true });
    }
    // Título, número y fecha a la derecha.
    // Título y número a la derecha.
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor(GOLD)
      .text(titulo, M, 40, { width: CW, align: 'right', characterSpacing: 2.6 });
    doc.font('Helvetica').fontSize(21).fillColor('#ffffff')
      .text(inv.invoice_number || 'Draft', M, 54, { width: CW, align: 'right' });

    let y = BH + 34;

    // ---------- De / Para ----------
    const colGap = 28;
    const colW = (CW - colGap) / 2;
    function parte(lbl, d, x, y0) {
      etiqueta(lbl, x, y0);
      let cy = y0 + 14;
      if (!d.name && !d.lines.length) {
        doc.font('Helvetica').fontSize(10.5).fillColor(MUTED).text('—', x, cy);
        return 30;
      }
      if (d.name) {
        doc.font('Helvetica-Bold').fontSize(11).fillColor(INK);
        doc.text(d.name, x, cy, { width: colW });
        cy += doc.heightOfString(d.name, { width: colW }) + 3;
      }
      doc.font('Helvetica').fontSize(9.5).fillColor(SUB);
      for (const l of d.lines) {
        doc.text(l, x, cy, { width: colW });
        cy += doc.heightOfString(l, { width: colW }) + 2;
      }
      return cy - y0;
    }
    const lineas = (o) => [o.address, o.phone, o.email].filter(Boolean).map(String);
    const hA = parte('From', { name: vendedor, lines: lineas({ address: inv.seller_address, phone: inv.seller_phone, email: inv.seller_email }) }, M, y);
    const hB = parte(inv.doc_kind === 'invoice' ? 'Billed to' : 'Customer', { name: inv.buyer_name, lines: lineas({ address: inv.buyer_address, phone: inv.buyer_phone, email: inv.buyer_email }) }, M + colW + colGap, y);
    y += Math.max(hA, hB) + 18;

    // ---------- Total grande + datos ----------
    const items = (inv.items || []).filter((i) => i && (i.description || i.name));
    const subtotal = Number(inv.subtotal) || items.reduce((a, i) => a + (Number(i.qty) || 1) * (Number(i.price) || 0), 0);
    const taxTotal = Number(inv.tax_total) || 0;
    const shipTotal = Number(inv.shipping_total) || 0;
    const total = Number(inv.total) || (subtotal + taxTotal + shipTotal);
    const rate = Number(inv.tax_rate) || 0;

    raya(M, y, M + CW);
    y += 18;
    etiqueta('Total', M, y);
    doc.font('Helvetica').fontSize(28).fillColor(INK).text(money(total), M, y + 12, { lineBreak: false });
    const meta = [
      ['Date', fechaCorta(inv.sale_date)],
      ['Time', fmtTime(inv.sale_time)],
      ['Payment', fmtPayment(inv.payment_method)],
      ['Serial / IMEI', serie],
    ].filter(([, v]) => v);
    const metaW = 92;
    meta.forEach(([l, v], i) => {
      const x = M + CW - (meta.length - i) * metaW;
      etiqueta(l, x, y + 4);
      doc.font('Helvetica').fontSize(10).fillColor(INK).text(String(v), x, y + 18, { width: metaW - 8, lineBreak: false, ellipsis: true });
    });
    y += 58;

    // ---------- Tabla ----------
    const hayHoras = items.some((i) => i.unit === 'hr');
    const todoHoras = hayHoras && items.every((i) => i.unit === 'hr');
    const cQty = M + CW - 236;
    const cPrice = M + CW - 168;
    const cAmt = M + CW - 86;
    const descW = cQty - M - 14;

    function cabecera() {
      etiqueta('Description', M, y, { color: SUB });
      etiqueta(todoHoras ? 'Hours' : 'Qty', cQty, y, { width: 56, align: 'center', color: SUB });
      etiqueta(todoHoras ? 'Rate' : 'Price', cPrice, y, { width: 74, align: 'right', color: SUB });
      etiqueta('Amount', cAmt, y, { width: 86, align: 'right', color: SUB });
      y += 13;
      raya(M, y, M + CW, INK, 0.9);
      y += 4;
    }
    function nuevaPagina() {
      doc.addPage({ size: 'LETTER', margin: 0 });
      doc.rect(0, 0, PW, 4).fill(BAND);
      y = M;
    }
    function asegurar(h, conCabecera) {
      if (y + h <= FONDO) return;
      nuevaPagina();
      if (conCabecera) cabecera();
    }

    cabecera();
    for (const g of agrupar(items)) {
      if (g.section) {
        asegurar(30, true);
        y += 12;
        const subG = g.items.reduce((a, i) => a + (Number(i.qty) || 1) * (Number(i.price) || 0), 0);
        const hG = g.items.filter((i) => i.unit === 'hr').reduce((a, i) => a + (Number(i.qty) || 0), 0);
        etiqueta(g.section, M, y, { color: GOLD, width: descW });
        if (hG) doc.font('Helvetica').fontSize(8.5).fillColor(MUTED).text(horas(hG), cQty, y - 1, { width: 56, align: 'center', lineBreak: false });
        doc.font('Helvetica-Bold').fontSize(9).fillColor(INK).text(money(subG), cAmt, y - 1.5, { width: 86, align: 'right', lineBreak: false });
        y += 12;
      }
      for (const i of g.items) {
        const qty = Number(i.qty) || 1;
        const price = Number(i.price) || 0;
        const nombre = String(i.description || i.name);
        doc.font('Helvetica').fontSize(10.5);
        const hT = doc.heightOfString(nombre, { width: descW });
        let hD = 0;
        if (i.desc) {
          doc.font('Helvetica').fontSize(8.5);
          hD = doc.heightOfString(String(i.desc), { width: descW, lineGap: 1 }) + 3;
        }
        const rowH = Math.max(hT + hD, 13) + 16;
        asegurar(rowH, true);
        const ty = y + 8;
        doc.font('Helvetica').fontSize(10.5).fillColor(INK).text(nombre, M, ty, { width: descW });
        if (i.desc) {
          doc.font('Helvetica').fontSize(8.5).fillColor(MUTED).text(String(i.desc), M, ty + hT + 3, { width: descW, lineGap: 1 });
        }
        doc.font('Helvetica').fontSize(10).fillColor(INK);
        doc.text(i.unit === 'hr' ? horas(qty) : String(qty), cQty, ty, { width: 56, align: 'center', lineBreak: false });
        doc.fillColor(SUB).text(i.unit === 'hr' ? `${money(price)}/h` : money(price), cPrice, ty, { width: 74, align: 'right', lineBreak: false });
        doc.fillColor(INK).text(money(qty * price), cAmt, ty, { width: 86, align: 'right', lineBreak: false });
        y += rowH;
        raya(M, y, M + CW);
      }
    }

    // ---------- Totales (derecha) + garantía/términos/notas (izquierda) ----------
    const filas = [];
    if (hayHoras) {
      const hT = items.filter((i) => i.unit === 'hr').reduce((a, i) => a + (Number(i.qty) || 0), 0);
      filas.push(['Total hours', horas(hT)]);
    }
    filas.push(['Subtotal', money(subtotal)]);
    filas.push([rate > 0 ? `Tax (${rate}%)` : 'Tax', money(taxTotal)]);
    if (shipTotal > 0) filas.push(['Shipping', money(shipTotal)]);
    const totX = M + CW - 230;
    const altoTot = filas.length * 18 + 2 + 11 + 26;

    const extras = [
      ['Warranty', inv.warranty_text],
      ['Terms', inv.terms_text],
      ['Notes', inv.notes],
    ].filter(([, v]) => v).map(([t, v]) => [t, String(v)]);
    const exW = totX - M - 36;
    const altoEx = (w) => extras.reduce((a, [, v]) => {
      doc.font('Helvetica').fontSize(9.5);
      return a + 13 + doc.heightOfString(v, { width: w, lineGap: 1.5 }) + 12;
    }, 0);
    const alLado = extras.length && altoEx(exW) <= 260;
    function pintarExtras(x, w) {
      for (const [t, v] of extras) {
        doc.font('Helvetica').fontSize(9.5);
        const h = 13 + doc.heightOfString(v, { width: w, lineGap: 1.5 }) + 12;
        asegurar(h, false);
        etiqueta(t, x, y);
        doc.font('Helvetica').fontSize(9.5).fillColor(SUB).text(v, x, y + 13, { width: w, lineGap: 1.5 });
        y += h;
      }
    }

    asegurar(16 + Math.max(altoTot, alLado ? altoEx(exW) : 0), false);
    y += 16;
    const y0 = y;
    let ty = y;
    for (const [l, v] of filas) {
      doc.font('Helvetica').fontSize(9.5).fillColor(SUB).text(l, totX, ty, { width: 120, lineBreak: false });
      doc.fillColor(INK).text(v, M + CW - 140, ty, { width: 140, align: 'right', lineBreak: false });
      ty += 18;
    }
    ty += 2;
    doc.rect(totX, ty, M + CW - totX, 1.2).fill(GOLD);
    ty += 11;
    doc.font('Helvetica-Bold').fontSize(11).fillColor(INK).text('Total', totX, ty + 3, { width: 120, lineBreak: false });
    doc.font('Helvetica-Bold').fontSize(16).fillColor(INK).text(money(total), M + CW - 160, ty, { width: 160, align: 'right', lineBreak: false });
    ty += 26;

    if (alLado) {
      y = y0;
      pintarExtras(M, exW);
      y = Math.max(y, ty);
    } else {
      y = ty + 20;
      if (extras.length) { raya(M, y - 10, M + CW); pintarExtras(M, CW); }
    }

    // ---------- Pie (en cada página) ----------
    const pie = `Thank you for your business — ${vendedor}`;
    const contacto = esEST(inv.seller_name) ? 'electronicservicetechnology.com  ·  (385) 461-2042' : '';
    const rango = doc.bufferedPageRange();
    for (let p = rango.start; p < rango.start + rango.count; p++) {
      doc.switchToPage(p);
      raya(M, PH - 52, M + CW);
      doc.font('Helvetica').fontSize(8.5).fillColor(MUTED)
        .text(pie, M, PH - 42, { width: CW, align: 'center', lineBreak: false });
      if (contacto) {
        doc.font('Helvetica').fontSize(7.5).fillColor('#a8a8b0')
          .text(contacto, M, PH - 29, { width: CW, align: 'center', lineBreak: false });
      }
    }

    doc.end();
  });
}

module.exports = { buildInvoicePdf };

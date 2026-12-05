import { useRef, useState } from 'react';
import { api, apiUpload, getToken } from '../api.js';
import { fechaCorta } from '../fechas.js';
import { compressImage } from './RepairDetail.jsx';

// Protección contra reclamos y contracargos (2026-12-05).
// Junta en el detalle de cada pedido lo que decide un contracargo:
//  - Términos aceptados al pagar (casilla obligatoria de Stripe).
//  - Verificación del banco (3D Secure) y revisión de la tarjeta (código de
//    seguridad, código postal, riesgo de Stripe Radar) o, en PayPal, la
//    protección al vendedor y el rastreo enviado a PayPal.
//  - Número de serie / IMEI y fotos del equipo antes de enviarlo.
//  - Firma de entrega en pedidos de $750 o más.
//  - Entrega confirmada por el rastreo.
// Y un botón que arma el "Paquete de evidencia" (PDF en inglés, porque lo
// lee el banco) para subirlo a Stripe o PayPal si hay un reclamo.
// Los datos del pago los llena el servidor (proteccion JSON de la orden).
// Estados SOLO como texto de color e íconos de línea (sin cuadros).

const FIRMA_DESDE = 750;
const TRES_DS_DESDE = 300; // igual que en server/routes/checkout.js
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const fotoUrl = (f) => f.url || '/x/s/orders/photo/' + f.file;

const WALLET = { apple_pay: 'Apple Pay', google_pay: 'Google Pay' };
const METODO = { klarna: 'Klarna', affirm: 'Affirm', afterpay_clearpay: 'Afterpay', cashapp: 'Cash App Pay' };

function Ico({ t }) {
  if (t === 'ok') return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
  if (t === 'warn') return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7v6M12 16.5v.5" /><circle cx="12" cy="12" r="9" /></svg>;
  if (t === 'bad') return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" /></svg>;
  return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="2.2" /></svg>;
}

function Fila({ t, titulo, children }) {
  return (
    <li className={'orn2-pt-fila orn2-pt-' + t}>
      <span className="orn2-pt-ico"><Ico t={t} /></span>
      <div className="orn2-pt-txt">
        <div className="orn2-pt-tit">{titulo}</div>
        <div className="orn2-pt-det">{children}</div>
      </div>
    </li>
  );
}

const esPaypal = (o) => String(o.stripe_session_id || '').startsWith('pp_');
const esStripe = (o) => String(o.stripe_session_id || '').startsWith('cs_');

export default function OrderProteccion({ order: o, onChange }) {
  const p = o.proteccion || {};
  const total = Number(o.total) || 0;
  const pideFirma = total >= FIRMA_DESDE;
  const [serie, setSerie] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [bajando, setBajando] = useState(false);
  const [saliendo, setSaliendo] = useState(''); // foto que se está quitando (sale con fundido)
  const [err, setErr] = useState('');
  const fotosRef = useRef(null);

  const guardar = async (cambios) => {
    setGuardando(true); setErr('');
    try {
      const d = await api('/orders/' + o.id, { method: 'PATCH', body: cambios });
      if (onChange) onChange(d.order);
      setSerie('');
    } catch (e) { setErr(e.message); }
    setGuardando(false);
  };

  const subirFotos = async (files) => {
    if (!files || !files.length) return;
    setSubiendo(true); setErr('');
    try {
      const fd = new FormData();
      // Se achican en el teléfono antes de subir (máx. 1600 px, JPG): sube
      // rápido con datos móviles y el paquete de evidencia las puede incrustar.
      for (const f of Array.from(files).slice(0, 6)) fd.append('fotos', await compressImage(f));
      const d = await apiUpload('/orders/' + o.id + '/fotos', fd);
      if (onChange) onChange(d.order);
    } catch (e) { setErr(e.message); }
    setSubiendo(false);
    if (fotosRef.current) fotosRef.current.value = '';
  };

  const quitarFoto = async (f) => {
    if (!f.file || saliendo) return;
    setSaliendo(f.file); setErr('');
    // Primero el fundido, después se quita de la lista.
    await new Promise((r) => setTimeout(r, 260));
    try {
      const d = await api('/orders/' + o.id + '/fotos/' + encodeURIComponent(f.file), { method: 'DELETE' });
      if (onChange) onChange(d.order);
    } catch (e) { setErr(e.message); }
    setSaliendo('');
  };

  const bajarPaquete = async () => {
    setBajando(true); setErr('');
    try {
      const res = await fetch('/x/s/orders/' + o.id + '/evidencia.pdf', { headers: { Authorization: 'Bearer ' + getToken() } });
      if (!res.ok) throw new Error('No se pudo armar el paquete (' + res.status + ').');
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url; a.download = `Evidence-order-${o.id}.pdf`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (e) { setErr(e.message); }
    setBajando(false);
  };

  // ---- Filas ----
  const filas = [];
  if (esStripe(o)) {
    const leido = !!p.revisado_at;
    filas.push({
      req: true, ok: !!p.terminos_at, t: p.terminos_at ? 'ok' : leido ? 'warn' : 'muted', titulo: 'Términos aceptados al pagar',
      det: p.terminos_at
        ? <>Marcó la casilla obligatoria de Stripe · {fechaCorta(p.terminos_at)}</>
        : !leido ? <>Se revisa sola en unos minutos.</>
          : <>No marcó la casilla (pedido de antes de activarla): cuentan tus términos publicados.</>,
    });
    const tarjeta = !!p.tarjeta;
    const wallet = WALLET[p.wallet];
    if (!leido || tarjeta) {
      // 3D Secure (Apple Pay / Google Pay ya vienen confirmados en el teléfono del cliente).
      const v = wallet ? 'verificado' : p.tres_ds;
      const pedido = total >= TRES_DS_DESDE;
      const bien = v === 'verificado' || v === 'intentado';
      filas.push({
        req: pedido, ok: bien, t: bien ? 'ok' : v === 'fallo' ? 'bad' : (pedido && leido ? 'warn' : 'muted'), titulo: 'Verificación del banco (3D Secure)',
        det: !leido ? <>Se revisa sola en unos minutos.</>
          : wallet ? <>Pagó con {wallet}: lo confirmó con Face ID, huella o código en su teléfono.</>
            : v === 'verificado' ? <>Verificado por el banco: si resulta ser una tarjeta robada, el contracargo lo paga el banco, no tú.</>
              : v === 'intentado' ? <>Su banco no ofrece la verificación, pero se intentó: el contracargo por tarjeta robada lo paga el banco.</>
                : v === 'fallo' ? <>El cliente no pasó la verificación del banco.</>
                  : pedido ? <>No se pidió en este pedido (de antes de activarla).</> : <>No hace falta (pedido de menos de {usd0.format(TRES_DS_DESDE)}).</>,
      });
      const chk = (x) => (x === 'ok' ? '✓' : x === 'fallo' ? '✗' : '—');
      const malo = p.cvc === 'fallo' || p.postal === 'fallo' || p.riesgo === 'alto';
      const tarjetaOk = leido && !malo && (wallet ? true : p.cvc === 'ok' && p.postal === 'ok') && (p.riesgo || 'normal') !== 'elevado';
      filas.push({
        req: true, ok: tarjetaOk, t: tarjetaOk ? 'ok' : malo ? 'bad' : (leido ? 'warn' : 'muted'), titulo: 'Tarjeta revisada',
        det: !leido ? <>Se revisa sola en unos minutos.</>
          : <>{p.tarjeta}{wallet ? ` · ${wallet}` : ''} · código de seguridad {chk(p.cvc)} · código postal {chk(p.postal)} · riesgo {p.riesgo || 'normal'}</>,
      });
    } else {
      // Klarna, Affirm, Cash App…: ellos asumen el riesgo de fraude del pago.
      const m = METODO[p.metodo] || p.metodo || 'otro método';
      filas.push({ req: false, ok: true, t: 'ok', titulo: 'Forma de pago', det: <>Pagó con {m}: el riesgo de fraude del pago lo asume {m}.</> });
    }
  }
  if (esPaypal(o)) {
    const pp = p.paypal || {};
    const eleg = pp.proteccion === 'ELIGIBLE';
    filas.push({
      req: true, ok: eleg, t: eleg ? 'ok' : pp.proteccion ? 'warn' : 'muted', titulo: 'Protección al vendedor de PayPal',
      det: eleg ? <>Elegible: PayPal te cubre si envías a la dirección del pago con rastreo.</>
        : pp.proteccion ? <>Parcial o no elegible: revisa el pedido en PayPal antes de enviar.</>
          : <>Se sabe al mandarle el rastreo a PayPal.</>,
    });
    filas.push({
      req: true, ok: !!pp.rastreo_at, t: pp.rastreo_at ? 'ok' : pp.rastreo_error ? 'bad' : (o.tracking_number ? 'warn' : 'muted'), titulo: 'Rastreo enviado a PayPal',
      det: pp.rastreo_at ? <>Se mandó solo al guardar el tracking · {fechaCorta(pp.rastreo_at)}</>
        : pp.rastreo_error && o.tracking_number ? (
          <>PayPal no lo aceptó todavía.{' '}
            <button type="button" className="btn btn-secondary btn-sm" disabled={guardando}
              onClick={() => guardar({ tracking_number: o.tracking_number, carrier: o.carrier || '' })}>Reintentar</button></>
        )
          : o.tracking_number ? <>Pendiente de mandar a PayPal.</> : <>Se manda solo cuando guardes el tracking.</>,
    });
  }
  // Número de serie / IMEI
  filas.push({
    req: true, ok: !!o.serie, t: o.serie ? 'ok' : 'warn', titulo: 'Número de serie / IMEI',
    det: o.serie ? <><span className="orn2-pt-serie">{o.serie}</span> · sale impreso en la factura</> : (
      <form className="orn2-pt-form" onSubmit={(e) => { e.preventDefault(); if (serie.trim()) guardar({ serie: serie.trim() }); }}>
        <input value={serie} onChange={(e) => setSerie(e.target.value)} maxLength={64} placeholder="Ej. C02XL0GTJGH5" aria-label="Número de serie o IMEI" />
        <button className="btn btn-secondary btn-sm" disabled={guardando || !serie.trim()}>Guardar</button>
        <span className="muted orn2-small">Ajustes → General → Información, o en la caja.</span>
      </form>
    ),
  });
  // Fotos
  const fotos = o.fotos || [];
  filas.push({
    req: true, ok: fotos.length >= 2, t: fotos.length >= 2 ? 'ok' : 'warn', titulo: 'Fotos del equipo antes de enviar',
    det: (
      <div className="orn2-pt-fotos">
        {fotos.map((f, i) => (
          <span key={f.file || i} className={'orn2-pt-foto' + (saliendo && saliendo === f.file ? ' sale' : '')}>
            <a href={fotoUrl(f)} target="_blank" rel="noreferrer"><img src={fotoUrl(f)} alt={`Foto ${i + 1} del equipo`} /></a>
            {f.file && <button type="button" className="orn2-pt-quitar" aria-label={`Quitar la foto ${i + 1}`} onClick={() => quitarFoto(f)}>×</button>}
          </span>
        ))}
        <label className={'btn btn-secondary btn-sm' + (subiendo ? ' disabled' : '')}>
          {subiendo ? <span className="spinner" /> : fotos.length ? '+ Agregar' : '+ Tomar fotos'}
          <input ref={fotosRef} type="file" accept="image/*" capture="environment" multiple hidden disabled={subiendo} onChange={(e) => subirFotos(e.target.files)} />
        </label>
        <span className="muted orn2-small">Encendido · número de serie · sin cuenta de iCloud · la caja cerrada</span>
      </div>
    ),
  });
  // Firma
  if (pideFirma) {
    filas.push({
      req: true, ok: !!o.con_firma, t: o.con_firma ? 'ok' : 'warn', titulo: 'Envío con firma',
      det: o.con_firma ? (
        <>Enviado con firma de entrega.{' '}
          <button type="button" className="orn2-pt-link" disabled={guardando} onClick={() => guardar({ con_firma: false })}>Deshacer</button></>
      ) : (
        <>Pedido de {usd.format(total)}: compra la etiqueta con <b>firma de entrega</b> (USPS Signature Confirmation).{' '}
          <label className="orn2-pt-check"><input type="checkbox" disabled={guardando} onChange={(e) => e.target.checked && guardar({ con_firma: true })} /> Lo envié con firma</label></>
      ),
    });
  } else {
    filas.push({ req: false, ok: true, t: 'muted', titulo: 'Envío con firma', det: <>No hace falta (menos de {usd0.format(FIRMA_DESDE)}).</> });
  }
  // Entrega
  const entregado = o.ship_status === 'entregado';
  filas.push({
    req: true, ok: entregado, t: entregado ? 'ok' : o.tracking_number ? 'muted' : 'warn', titulo: 'Entrega',
    det: entregado ? <>Entregado {o.delivered_at ? fechaCorta(o.delivered_at) : ''} en la dirección del pago (confirmado por el rastreo).</>
      : o.tracking_number ? <>En camino: se confirma sola con el rastreo.</> : <>Falta el tracking.</>,
  });

  const req = filas.filter((f) => f.req);
  const listos = req.filter((f) => f.ok).length;
  const completo = listos === req.length;

  return (
    <section className="orn2-pt" aria-label="Protección contra reclamos">
      <div className="orn2-pt-cab">
        <div>
          <div className="orn2-pt-h">Protección contra reclamos</div>
          <div className={'orn2-pt-estado ' + (completo ? 'st-ok' : 'st-warn')}>
            {completo ? 'Lista para defender ✓' : `${listos} de ${req.length} listos`}
          </div>
        </div>
        <span className="orn2-pt-barra" aria-hidden="true"><i style={{ width: `${Math.round((listos / req.length) * 100)}%` }} /></span>
      </div>
      <ul className="orn2-pt-lista">
        {filas.map((f) => <Fila key={f.titulo} t={f.t} titulo={f.titulo}>{f.det}</Fila>)}
      </ul>
      {err && <div className="alert alert-error">{err}</div>}
      <div className="orn2-pt-pie">
        <button type="button" className="btn btn-primary btn-sm" disabled={bajando} onClick={bajarPaquete}>
          {bajando ? <span className="spinner" /> : 'Descargar paquete de evidencia'}
        </button>
        <span className="muted orn2-small">Si hay un reclamo: un PDF en inglés con todo lo que piden Stripe o PayPal, listo para subir.</span>
      </div>
    </section>
  );
}

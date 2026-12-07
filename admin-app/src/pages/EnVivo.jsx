import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api.js';
import { diaKey, hoyKey } from '../fechas.js';
import Globo from './vivo/Globo.jsx';
import './EnVivo.css';

/* "En vivo" (como el Live View de Shopify): quién está en tu página ahora
   mismo, de dónde, qué está viendo y qué hace (carrito, pagando, compró), y
   cómo va el día. A la derecha el globo con los visitantes (dorado) y las
   compras de hoy (blanco).

   Datos: GET /x/s/vivo cada 5 s (lo alimenta assets/vivo.js en la página
   pública) + las ventas de hoy con la MISMA definición que Ventas y el
   Dashboard (reparaciones entregadas + mostrador + órdenes), cada minuto.
   Todo cambia suave: los números cuentan, las filas entran y salen
   deslizándose y las barras crecen (regla del dueño: nada de golpe). */

const CADA_MS = 5000;
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const usd2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
let paisES = null;
try { paisES = new Intl.DisplayNames(['es'], { type: 'region' }); } catch (_) { /* navegador viejo */ }

// En EE. UU. el ESTADO ("Alabama"): la ciudad que da la IP es aproximada,
// el estado casi nunca falla. Fuera, el país ("México").
export function lugarTxt(l) {
  if (!l || (!l.ciudad && !l.region && !l.pais)) return 'Ubicación desconocida';
  if (l.pais === 'US' || l.pais === 'PR') return l.estado || l.region || 'Estados Unidos';
  return l.pais ? (paisES?.of(l.pais) || l.pais) : 'Ubicación desconocida';
}
// Ciudad aproximada (solo de apoyo: "cerca de Birmingham").
const cercaDe = (l) => (l && l.ciudad ? `cerca de ${l.ciudad}` : '');

// Nombre corto de cada página (las de equipo usan su título).
const PAGINAS = {
  '/': 'Inicio', '/index': 'Inicio', '/products': 'Productos', '/cart': 'Carrito',
  '/book-appointment': 'Reservar cita', '/track': 'Seguimiento de pedido', '/success': 'Compra completada',
  '/reviews': 'Reseñas', '/terms': 'Términos', '/repair-terms': 'Términos de servicio técnico', '/privacy': 'Privacidad',
};
export function paginaTxt(p) {
  if (!p) return 'Inicio';
  const path = String(p.path || '/').replace(/\.html$/, '');
  return PAGINAS[path] || p.titulo || path;
}

const hace = (v) => {
  const s = Math.max(0, Math.round((Date.now() - new Date(v).getTime()) / 1000));
  if (s < 60) return 'recién llegó';
  const m = Math.round(s / 60);
  return m < 60 ? `lleva ${m} min` : `lleva ${Math.floor(m / 60)} h ${m % 60} min`;
};
const HORA_ES = new Intl.DateTimeFormat('es-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' });
const HORA_CHI = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23' });
const hora = (v) => HORA_ES.format(new Date(v));
const semilla = (id) => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) % 997; return (h / 997) * 2.2; };

function Ico({ children }) {
  return (
    <svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
  );
}
const I = {
  movil: <><rect x="6.5" y="2.5" width="11" height="19" rx="2.5" /><path d="M10.5 18.5h3" /></>,
  tablet: <><rect x="4" y="2.5" width="16" height="19" rx="2.5" /><path d="M10.5 18.5h3" /></>,
  pc: <><rect x="3.5" y="4.5" width="17" height="11" rx="1.8" /><path d="M2 19.5h20" /></>,
  gente: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20v-1a5.5 5.5 0 0 1 11 0v1" /><path d="M16 4.7a3.5 3.5 0 0 1 0 6.6M17.5 13.8a5.5 5.5 0 0 1 4 5.2v1" /></>,
  dinero: <><circle cx="12" cy="12" r="9" /><path d="M14.8 9.4c-.5-.9-1.5-1.4-2.8-1.4-1.6 0-2.8.8-2.8 2s1.1 1.7 2.8 2 2.8.9 2.8 2.1-1.2 2-2.8 2c-1.3 0-2.4-.6-2.9-1.5" /><path d="M12 6.5V8M12 16v1.5" /></>,
  sesiones: <><path d="M3 17l5.5-6 4 3.5L21 6" /><path d="M15.5 6H21v5.5" /></>,
  bolsa: <><path d="M5.2 8h13.6l1.2 11.2a1.6 1.6 0 0 1-1.6 1.8H5.6A1.6 1.6 0 0 1 4 19.2z" /><path d="M8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5" /></>,
};

// Número que cuenta suave hasta su valor nuevo (nunca cambia de golpe).
// Rápido: un solo formateador para todos, y la pantalla solo se toca cuando
// cambia el número que se ve (antes se redibujaba 60 veces por segundo).
const entero = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const fmtEntero = (n) => entero.format(Math.round(n));
function Num({ v, fmt = fmtEntero }) {
  const [vista, setVista] = useState(() => fmt(v));
  const desde = useRef(v);
  useEffect(() => {
    const a = desde.current; const b = v;
    if (a === b) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { desde.current = b; setVista(fmt(b)); return undefined; }
    const t0 = performance.now(); let raf = 0; let ultimo = null;
    const paso = (t) => {
      const k = Math.min(1, (t - t0) / 650); const e = 1 - Math.pow(1 - k, 3);
      const x = a + (b - a) * e;
      desde.current = x;
      const txt = fmt(x);
      if (txt !== ultimo) { ultimo = txt; setVista(txt); }
      if (k < 1) raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>{vista}</>;
}

// Odómetro: cada dígito es una columna 0–9 que rueda hasta su número (los
// de la derecha primero). Al montar, ruedan desde 0. Sin cortes ni saltos.
function Odometro({ texto }) {
  const [listo, setListo] = useState(false);
  useEffect(() => { const r = requestAnimationFrame(() => requestAnimationFrame(() => setListo(true))); return () => cancelAnimationFrame(r); }, []);
  const chars = [...String(texto)];
  return (
    <span className="viv-odo">
      <span className="viv-odo-sr">{texto}</span>
      {chars.map((c, i) => {
        const desdeDer = chars.length - 1 - i;
        if (!/\d/.test(c)) return <span key={'s' + desdeDer} className="viv-odo-s" aria-hidden="true">{c}</span>;
        return (
          <span key={'d' + desdeDer} className="viv-odo-d" aria-hidden="true">
            <span className="viv-odo-col" style={{ transform: `translateY(${listo ? -Number(c) * 10 : 0}%)`, transitionDelay: `${desdeDer * 45}ms` }}>
              {'0123456789'.split('').map((n) => <span key={n}>{n}</span>)}
            </span>
          </span>
        );
      })}
    </span>
  );
}

// Lista con entradas y salidas suaves: lo que llega entra abriéndose; lo
// que se va se cierra y se desvanece antes de quitarse.
function useListaSuave(items, ms = 420) {
  const [filas, setFilas] = useState(() => items.map((it) => ({ it, estado: 'esta' })));
  useEffect(() => {
    setFilas((prev) => {
      const siguen = new Set(prev.filter((f) => f.estado !== 'sale').map((f) => f.it.id));
      const llegan = new Set(items.map((it) => it.id));
      const out = items.map((it) => ({ it, estado: siguen.has(it.id) ? 'esta' : 'entra' }));
      // Los que se van se quedan en su lugar mientras se cierran.
      prev.forEach((f, i) => {
        if (!llegan.has(f.it.id)) out.splice(Math.min(i, out.length), 0, { it: f.it, estado: 'sale' });
      });
      return out;
    });
  }, [items]);
  // 'entra' pasa a 'esta' al siguiente cuadro (dispara la transición) y
  // 'sale' se quita cuando termina la suya.
  useEffect(() => {
    if (!filas.some((f) => f.estado === 'entra' || f.estado === 'sale')) return undefined;
    const r = requestAnimationFrame(() => requestAnimationFrame(() =>
      setFilas((p) => p.map((f) => (f.estado === 'entra' ? { ...f, estado: 'esta' } : f)))));
    const t = setTimeout(() => setFilas((p) => p.filter((f) => f.estado !== 'sale')), ms);
    return () => { cancelAnimationFrame(r); clearTimeout(t); };
  }, [filas, ms]);
  return filas;
}

// Tarjeta chica de número (2 × 2 arriba a la izquierda).
function Kpi({ k, icon, children, sub, vivo, brilla }) {
  return (
    <div className={'viv-kpi' + (brilla ? ' brilla' : '')}>
      <div className="viv-kpi-top">
        <span className="viv-kpi-k">{vivo && <i className="viv-latido" aria-hidden="true" />}{k}</span>
        <span className="viv-kpi-ico"><Ico>{icon}</Ico></span>
      </div>
      <div className="viv-kpi-v">{children}</div>
      {sub && <div className="viv-kpi-sub">{typeof sub === 'string' ? <span key={sub} className="viv-cambia">{sub}</span> : sub}</div>}
    </div>
  );
}

// Curva suave de las sesiones por hora (hasta la hora actual), con área
// degradada y punto dorado en la hora de ahora.
function Curva({ data }) {
  const W = 100; const H = 30;
  const max = Math.max(1, ...data);
  const n = Math.max(2, data.length);
  const pts = (data.length > 1 ? data : [0, ...data]).map((v, i) => [(i / (n - 1)) * W, H - 3 - (v / max) * (H - 9)]);
  // Catmull-Rom → Bézier: la línea pasa por cada hora sin picos duros.
  let dd = `M${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i - 1] || pts[i]; const p1 = pts[i]; const p2 = pts[i + 1]; const p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    dd += ` C${c1.map((x) => x.toFixed(2)).join(',')} ${c2.map((x) => x.toFixed(2)).join(',')} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
  }
  const fin = pts[pts.length - 1];
  return (
    <div className="viv-curva" aria-hidden="true">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id="vivCurvaG" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity="0.22" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${dd} L${W},${H} L0,${H} Z`} fill="url(#vivCurvaG)" />
        <path d={dd} fill="none" stroke="currentColor" strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
      </svg>
      <span className="viv-curva-dot" style={{ left: `${(fin[0] / W) * 100}%`, top: `${(fin[1] / H) * 100}%` }} />
    </div>
  );
}

// Brillo de carga (en vez de la ruedita): un bloque gris que reluce.
const Sk = ({ w = '60%', h = 28 }) => <span className="viv-sk" style={{ width: w, height: h }} aria-label="Cargando" />;

// Filas con barra (ubicaciones, de dónde llegan, páginas).
function Barras({ filas, vacio }) {
  const lista = useListaSuave(filas);
  const max = Math.max(1, ...filas.map((f) => f.n));
  if (!filas.length && !lista.length) return <p className="viv-vacio">{vacio}</p>;
  return (
    <div className="viv-barras">
      {lista.map(({ it, estado }) => (
        <div key={it.id} className={'viv-fila ' + estado}>
          <div className="viv-fila-in">
            <div className="viv-bar-txt"><span>{it.txt}</span><b><Num v={it.n} /></b></div>
            <div className="viv-bar"><i style={{ width: `${(it.n / max) * 100}%` }} /></div>
          </div>
        </div>
      ))}
    </div>
  );
}

// Una pregunta sobre las personas de hoy, contestada en dos partes con su
// barra ("¿Primera vez?": 27 por primera vez · 12 ya habían entrado).
function Partes({ q, a, b }) {
  const tot = a.n + b.n;
  const pa = tot ? (a.n / tot) * 100 : 50;
  return (
    <div className="viv-partes">
      <div className="viv-partes-q">{q}</div>
      <div className="viv-partes-bar" aria-hidden="true"><i style={{ transform: `scaleX(${pa / 100})` }} /></div>
      <div className="viv-partes-txt">
        <span><i className="viv-p-a" /><b><Num v={a.n} /></b> {a.txt}</span>
        <span><b><Num v={b.n} /></b> {b.txt}<i className="viv-p-b" /></span>
      </div>
    </div>
  );
}

// Qué hace cada visitante: texto de color, sin cuadro.
function estadoDe(v) {
  if (v.compro) return { cls: 'ok', txt: `Compró ${usd.format(v.compraTotal || v.carrito.total || 0)}` };
  if (v.pagando) return { cls: 'oro', txt: `Pagando ${usd.format(v.carrito.total || 0)}` };
  if (v.carrito.n > 0) return { cls: 'neg', txt: `Carrito ${usd.format(v.carrito.total || 0)}${v.carrito.n > 1 ? ` · ${v.carrito.n} equipos` : ''}` };
  return { cls: 'gris', txt: 'Mirando' };
}

// Tu tienda en el globo (3659 Lorna Rd, Hoover): de aquí salen los arcos.
const TIENDA = { lat: 33.3994, lon: -86.7997, detalle: '3659 Lorna Rd, Hoover, AL' };
// Un punto por ESTADO (EE. UU.) o por país; si no, por su punto.
const grupoId = (l) => ((l.pais === 'US' || l.pais === 'PR') && l.region ? `e-${l.pais}-${l.region}`
  : l.pais && l.pais !== 'US' ? `p-${l.pais}` : `v${l.lat.toFixed(1)},${l.lon.toFixed(1)}`);

// Avisos en vivo sobre el globo: entran deslizándose y se van solos.
function Avisos({ lista }) {
  const filas = useListaSuave(lista, 480);
  return (
    <div className="viv-avisos" aria-live="polite">
      {filas.map(({ it, estado }) => (
        <div key={it.id} className={'viv-aviso-f ' + estado}>
          <div className="viv-aviso-in">
            <div className={'viv-aviso ' + it.tipo}>
              <i className={'viv-av-dot ' + it.tipo} aria-hidden="true" />
              <div className="viv-av-txt"><b>{it.txt}</b><span>{it.sub}</span></div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function EnVivo() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [ventas, setVentas] = useState(null);
  const [, setTic] = useState(0);
  const [foco, setFoco] = useState(null);
  const [resaltado, setResaltado] = useState(null);
  const [avisos, setAvisos] = useState([]);
  const [ancho, setAncho] = useState(() => window.innerWidth);
  const previo = useRef(null);
  const ultimaHuella = useRef('');
  const recargarVentas = useRef(null);
  const [brillo, setBrillo] = useState(0);

  useEffect(() => {
    const f = () => setAncho(window.innerWidth);
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);

  // Visitas: cada 5 s mientras la pestaña está a la vista.
  useEffect(() => {
    let vivo = true; let t = 0;
    const cargar = () => {
      clearTimeout(t);
      if (document.hidden) { t = setTimeout(cargar, CADA_MS); return; }
      api('/vivo').then((x) => {
        if (!vivo) return;
        setErr('');
        // Si no cambió nada que se vea, no se vuelve a dibujar la página
        // (así no hay tirones cada 5 s). "visto" cambia con cada pulso y no se muestra.
        const huella = JSON.stringify(x, (k, v) => (k === 'visto' ? undefined : v));
        if (huella === ultimaHuella.current) return;
        ultimaHuella.current = huella;
        setD(x);
      })
        .catch((e) => { if (vivo) setErr(e.message); })
        .finally(() => { if (vivo) t = setTimeout(cargar, CADA_MS); });
    };
    cargar();
    const vis = () => { if (!document.hidden) cargar(); };
    document.addEventListener('visibilitychange', vis);
    return () => { vivo = false; clearTimeout(t); document.removeEventListener('visibilitychange', vis); };
  }, []);

  // Avisos: compara con la lectura anterior (quién entró, quién agregó al
  // carrito, quién empezó a pagar, compras nuevas). La primera lectura no avisa.
  useEffect(() => {
    if (!d) return;
    const antes = previo.current;
    previo.current = { ahora: new Map(d.ahora.map((v) => [v.id, v])), compras: new Set((d.hoy?.compras || []).map((c) => c.id)) };
    if (!antes) return;
    const nuevos = [];
    const t = Date.now();
    for (const c of d.hoy?.compras || []) {
      if (!antes.compras.has(c.id)) nuevos.push({ id: `c${c.id}${t}`, tipo: 'compra', txt: `¡Nueva venta de ${usd2.format(c.total || 0)}!`, sub: `${lugarTxt(c.lugar)} · compró en tu página ahora` });
    }
    for (const v of d.ahora) {
      const p = antes.ahora.get(v.id);
      const lugar = lugarTxt(v.lugar);
      if (!p) nuevos.push({ id: `e${v.id}${t}`, tipo: 'entra', txt: `Alguien entró desde ${lugar}`, sub: `${paginaTxt(v.pagina)} · ${v.fuente !== 'Directo' ? `llegó por ${v.fuente}` : 'entró directo'}` });
      else if (!p.pagando && v.pagando && !v.compro) nuevos.push({ id: `p${v.id}${t}`, tipo: 'pago', txt: `${lugar} está pagando`, sub: `${usd.format(v.carrito.total || 0)} · ${paginaTxt(v.pagina)}` });
      else if (v.carrito.n > p.carrito.n) nuevos.push({ id: `k${v.id}${t}`, tipo: 'carrito', txt: `${lugar} agregó al carrito`, sub: `${paginaTxt(v.pagina)} · ${usd.format(v.carrito.total || 0)}` });
    }
    if (!nuevos.length) return;
    setAvisos((a) => [...nuevos.slice(0, 3), ...a].slice(0, 3));
    // Una venta nueva: "Ventas de hoy" y "Compras web" se ponen al día ya
    // (no esperan al minuto) y brillan en dorado un momento.
    if (nuevos.some((x) => x.tipo === 'compra')) {
      recargarVentas.current?.();
      setBrillo(Date.now());
    }
  }, [d]);
  useEffect(() => {
    if (!brillo) return undefined;
    const id = setTimeout(() => setBrillo(0), 2600);
    return () => clearTimeout(id);
  }, [brillo]);
  // Cada aviso se va solo a los 7 s (con su salida suave).
  useEffect(() => {
    if (!avisos.length) return undefined;
    const id = setTimeout(() => setAvisos((a) => a.slice(0, -1)), 7000);
    return () => clearTimeout(id);
  }, [avisos]);

  // Ventas de hoy (misma definición que Ventas/Dashboard), cada minuto.
  useEffect(() => {
    let vivo = true;
    const cargar = () => Promise.all([
      api('/repairs').catch(() => ({ tickets: [] })),
      api('/sales').catch(() => ({ sales: [] })),
      api('/orders').catch(() => ({ orders: [] })),
    ]).then(([r, s, o]) => {
      if (!vivo) return;
      const hoy = hoyKey();
      const lista = [
        ...(r.tickets || []).filter((x) => x.status === 'entregado' && x.delivered_at).map((x) => ({ when: x.delivered_at, monto: Number(x.final_price) || 0 })),
        ...(s.sales || []).map((x) => ({ when: x.created_at, monto: Number(x.total) || 0 })),
        ...(o.orders || []).map((x) => ({ when: x.created_at, monto: Number(x.total) || 0, web: x.origen !== 'fb_marketplace' })),
      ].filter((x) => diaKey(x.when) === hoy);
      const web = lista.filter((x) => x.web);
      setVentas({ total: lista.reduce((a, x) => a + x.monto, 0), n: lista.length, web: web.length, webTotal: web.reduce((a, x) => a + x.monto, 0) });
    });
    recargarVentas.current = cargar;
    cargar();
    const id = setInterval(cargar, 60000);
    return () => { vivo = false; clearInterval(id); recargarVentas.current = null; };
  }, []);

  // "lleva 3 min" se mantiene al día.
  useEffect(() => { const id = setInterval(() => setTic((x) => x + 1), 15000); return () => clearInterval(id); }, []);

  const ahora = useMemo(() => d?.ahora || [], [d]);
  const hoy = d?.hoy;
  const horaAct = Number(HORA_CHI.format(new Date()));

  // Marcas del globo: visitantes agrupados por ciudad + compras de hoy.
  const marcas = useMemo(() => {
    const grupos = new Map();
    for (const v of ahora) {
      const l = v.lugar;
      if (!l || !Number.isFinite(l.lat) || !Number.isFinite(l.lon)) continue;
      const k = grupoId(l);
      const g = grupos.get(k) || { id: k, tipo: 'visita', n: 0, lugar: l, quien: [], sLat: 0, sLon: 0 };
      g.n += 1; g.quien.push(v); g.sLat += l.lat; g.sLon += l.lon; grupos.set(k, g);
    }
    // El punto del estado = el promedio de donde están sus visitas.
    const vis = [...grupos.values()].map(({ sLat, sLon, ...g }) => ({
      ...g, lat: sLat / g.n, lon: sLon / g.n, semilla: semilla(g.id),
      titulo: `${lugarTxt(g.lugar)} · ${g.n === 1 ? '1 persona' : `${g.n} personas`}`,
      detalle: g.quien.slice(0, 3).map((v) => `${paginaTxt(v.pagina)} — ${estadoDe(v).txt}${cercaDe(v.lugar) ? ` (${cercaDe(v.lugar)})` : ''}`).join('\n'),
    }));
    const com = (hoy?.compras || []).filter((c) => c.lugar && Number.isFinite(c.lugar.lat)).map((c) => ({
      id: 'c' + c.id, tipo: 'compra', lat: c.lugar.lat, lon: c.lugar.lon, n: 1, semilla: semilla(c.id),
      titulo: `Compra de ${usd2.format(c.total || 0)}`,
      detalle: `${lugarTxt(c.lugar)} · ${hora(c.at)}`,
    }));
    return [...com, ...vis];
  }, [ahora, hoy]);

  const centro = useMemo(() => {
    const pts = marcas.filter((m) => m.tipo === 'visita');
    if (!pts.length) return null;
    // Promedio en 3D (sirve aunque crucen el meridiano 180).
    let x = 0; let y = 0; let z = 0;
    for (const p of pts) {
      const la = (p.lat * Math.PI) / 180; const lo = (p.lon * Math.PI) / 180;
      x += Math.cos(la) * Math.cos(lo); y += Math.cos(la) * Math.sin(lo); z += Math.sin(la);
    }
    return { lat: (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI, lon: (Math.atan2(y, x) * 180) / Math.PI };
  }, [marcas]);

  // Lista "Ahora en tu página": lo más nuevo arriba.
  const filasAhora = useListaSuave(useMemo(() => [...ahora].sort((a, b) => (a.desde < b.desde ? 1 : -1)), [ahora]));

  const enCarrito = ahora.filter((v) => v.carrito.n > 0 && !v.pagando && !v.compro).length;
  const pagando = ahora.filter((v) => v.pagando && !v.compro).length;
  const moviles = ahora.filter((v) => v.aparato !== 'pc').length;

  const sub = d == null ? 'Conectando…'
    : ahora.length === 0 ? 'Nadie en tu página en este momento · se actualiza solo'
      : `${ahora.length === 1 ? '1 persona' : `${ahora.length} personas`} en tu página ahora mismo${enCarrito + pagando ? ` · ${enCarrito + pagando} con carrito` : ''}`;

  const embudo = hoy ? [
    { k: 'Visitaron', n: hoy.sesiones },
    { k: 'Agregaron al carrito', n: hoy.carrito },
    { k: 'Fueron a pagar', n: hoy.pagando },
    { k: 'Compraron', n: hoy.compraron },
  ] : null;

  const aparatoN = (k) => (hoy?.aparatos || []).filter((a) => (k === 'pc' ? a.aparato === 'pc' : a.aparato !== 'pc')).reduce((s, a) => s + a.n, 0);

  // En computadora el globo ocupa todo el fondo y las tarjetas flotan a la
  // izquierda: el globo se corre a la derecha para no quedar tapado.
  const margenIzq = ancho > 900 ? 300 : 0;

  const tocar = (v) => {
    if (!v.lugar || !Number.isFinite(v.lugar.lat)) return;
    setFoco({ lat: v.lugar.lat, lon: v.lugar.lon, t: Date.now() });
    setResaltado(grupoId(v.lugar));
  };

  return (
    <div className="viv">
      <div className="viv-grid">
        <div className="viv-head">
          <div>
            <h1 className="ph-title"><i className="viv-latido grande" aria-hidden="true" />En vivo</h1>
            <div className="ph-sub viv-sub">{sub}</div>
          </div>
          {err && <div className="viv-err">Sin conexión con el servidor; reintentando…</div>}
        </div>

        <div className="viv-mapa">
          <Globo marcas={marcas} centro={centro} tienda={TIENDA} foco={foco} resaltado={resaltado} margenIzq={margenIzq} listo={d != null} />
          <Avisos lista={avisos} />
        </div>

        <div className="viv-col">
          <div className="viv-kpis">
            <Kpi k="Visitantes ahora" icon={I.gente} vivo
              sub={ahora.length ? `${moviles} en teléfono · ${ahora.length - moviles} en computadora` : 'Aparecen en cuanto entran'}>
              {d == null ? <Sk w="40%" /> : <Odometro texto={String(ahora.length)} />}
            </Kpi>
            <Kpi k="Ventas de hoy" icon={I.dinero} brilla={!!brillo}
              sub={ventas ? (ventas.n ? `${ventas.n} venta${ventas.n === 1 ? '' : 's'} · tienda, taller y web` : 'Todavía sin ventas hoy') : <Sk w="80%" h={12} />}>
              {ventas == null ? <Sk w="70%" /> : <Odometro texto={usd.format(ventas.total)} />}
            </Kpi>
            <Kpi k="Sesiones de hoy" icon={I.sesiones}
              sub={hoy ? <Curva data={hoy.porHora.slice(0, horaAct + 1)} /> : <Sk w="100%" h={22} />}>
              {hoy == null ? <Sk w="40%" /> : <Odometro texto={hoy.sesiones.toLocaleString('en-US')} />}
            </Kpi>
            <Kpi k="Compras web" icon={I.bolsa} brilla={!!brillo}
              sub={ventas ? (ventas.web ? `${usd.format(ventas.webTotal)} hoy` : 'Hoy todavía ninguna') : <Sk w="60%" h={12} />}>
              {ventas == null ? <Sk w="30%" /> : <Odometro texto={String(ventas.web)} />}
            </Kpi>
          </div>

          <section className="card viv-card viv-c-ahora">
            <h3>Ahora en tu página</h3>
            {d == null && <div className="viv-sk-filas"><Sk w="100%" h={44} /><Sk w="100%" h={44} /><Sk w="100%" h={44} /></div>}
            {d != null && !ahora.length && !filasAhora.length && (
              <p className="viv-vacio">Nadie en este momento. Cuando alguien entre, aparece aquí y en el globo.</p>
            )}
            <div className="viv-lista">
              {filasAhora.map(({ it: v, estado }) => {
                const e = estadoDe(v);
                const gid = v.lugar && Number.isFinite(v.lugar.lat) ? grupoId(v.lugar) : null;
                return (
                  <div key={v.id} className={'viv-fila ' + estado}>
                    <div className="viv-fila-in">
                      <button type="button" className={'viv-quien' + (gid && gid === resaltado ? ' luz' : '')}
                        onClick={() => tocar(v)} onMouseEnter={() => gid && setResaltado(gid)}
                        onMouseLeave={() => setResaltado((r) => (r === gid && !foco ? null : r))}
                        title="Ver en el globo">
                        <span className="viv-ap" title={v.sistema || ''}><Ico>{I[v.aparato] || I.pc}</Ico></span>
                        <span className="viv-q-txt">
                          <span className="viv-q-1"><span className="viv-q-lugar">{lugarTxt(v.lugar)}</span><span className="viv-q-dur"><span key={hace(v.desde)} className="viv-cambia">{hace(v.desde)}</span></span></span>
                          <span className="viv-q-2">
                            <span className="viv-q-pag"><span key={paginaTxt(v.pagina)} className="viv-cambia">{paginaTxt(v.pagina)}</span></span>
                            <span className={'viv-est ' + e.cls}><span key={e.txt} className="viv-cambia">{e.txt}</span></span>
                          </span>
                          <span className="viv-q-3">{[cercaDe(v.lugar), v.sistema, v.fuente !== 'Directo' ? `llegó por ${v.fuente}` : 'entró directo', v.nuevo ? 'primera vez' : 'ya había venido'].filter(Boolean).join(' · ')}</span>
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="card viv-card viv-c-embudo">
            <h3>Cómo compran hoy</h3>
            {embudo ? (
              <div className="viv-embudo viv-aparece">
                {embudo.map((p, i) => {
                  const base = embudo[0].n || 1;
                  const pct = embudo[0].n ? Math.round((p.n / base) * 100) : 0;
                  return (
                    <div key={p.k} className="viv-paso">
                      <div className="viv-paso-k">{p.k}</div>
                      <div className="viv-paso-v"><Num v={p.n} /></div>
                      <div className="viv-paso-p">{i === 0 ? 'sesiones' : `${pct}%`}</div>
                      <div className="viv-paso-bar"><i style={{ height: `${embudo[0].n ? Math.max(2, (p.n / base) * 100) : 2}%`, animationDelay: `${i * 0.08}s` }} /></div>
                    </div>
                  );
                })}
              </div>
            ) : <Sk w="100%" h={150} />}
          </section>

          <section className="card viv-card viv-c-lugares">
            <h3>Visitas por estado</h3>
            <Barras vacio="Todavía sin visitas hoy."
              filas={(hoy?.lugares || []).map((l) => ({ id: lugarTxt(l.lugar), txt: lugarTxt(l.lugar), n: l.n }))} />
          </section>

          <section className="card viv-card viv-c-fuentes">
            <h3>De dónde llegan</h3>
            <Barras vacio="Todavía sin visitas hoy."
              filas={(hoy?.fuentes || []).map((f) => ({ id: f.fuente, txt: f.fuente, n: f.n }))} />
          </section>

          <section className="card viv-card viv-c-visit">
            <h3>Quiénes entraron hoy</h3>
            {hoy ? (
              <div className="viv-dos viv-aparece">
                <p className="viv-dos-lead">
                  <b><Num v={hoy.visitantes} /></b> {hoy.visitantes === 1 ? 'persona entró' : 'personas distintas entraron'} a tu página hoy
                  {hoy.sesiones > hoy.visitantes ? <span> (en {hoy.sesiones} visitas: algunas volvieron más de una vez)</span> : null}.
                </p>
                <Partes q="¿Es la primera vez que entran?"
                  a={{ txt: 'por primera vez', n: hoy.nuevos }} b={{ txt: 'ya habían entrado antes', n: hoy.recurrentes }} />
                <Partes q="¿Desde qué aparato?"
                  a={{ txt: 'desde el teléfono o tableta', n: aparatoN('movil') }} b={{ txt: 'desde la computadora', n: aparatoN('pc') }} />
              </div>
            ) : <Sk w="100%" h={60} />}
          </section>

          <section className="card viv-card viv-c-vistas">
            <h3>Lo más visto hoy</h3>
            <Barras vacio="Todavía sin visitas hoy."
              filas={(hoy?.paginas || []).map((p) => ({ id: p.path, txt: paginaTxt(p), n: p.n }))} />
          </section>

          <p className="viv-nota">Sin datos personales: solo el estado (y la ciudad aproximada), el aparato y lo que hace en la página. Tus propias visitas no cuentan desde el navegador donde abres este panel.</p>
        </div>
      </div>
    </div>
  );
}

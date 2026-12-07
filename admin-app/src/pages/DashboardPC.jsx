import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSeries, Grafica, usd0, entero } from './DashboardMovil.jsx';
import { PASO, LAT_MAX, FILAS, BITS } from './vivo/tierra.js';
import { drawStill } from '../components/asistente/orb.js';

/* Franja de arriba del Dashboard en la COMPUTADORA, copiada del inicio del
   admin de Shopify (dueño 2026-12-07, visto en su propia tienda): a la
   izquierda el período ("Últimos 30 días"), al centro los números con su
   rayita, a la derecha "En vivo" con un globo de puntitos en la esquina.
   Al tocar un número se abre su tarjeta con la gráfica (período actual en
   dorado y el anterior punteado); los demás se apagan. Todo entra y sale
   con fundido (nada de golpe). */

const METRICAS = [
  { k: 'ventas', lbl: 'Ventas', dinero: true, tit: 'Ventas en el tiempo', desc: 'Reparaciones entregadas, ventas de mostrador y pedidos (web y FB)' },
  { k: 'ganancia', lbl: 'Ganancia', dinero: true, tit: 'Ganancia en el tiempo', desc: 'Lo que vendiste menos el costo de los equipos y los gastos' },
  { k: 'hechas', lbl: 'Ventas hechas', tit: 'Ventas hechas en el tiempo', desc: 'Cuántas ventas cerraste' },
  { k: 'reparaciones', lbl: 'Reparaciones', tit: 'Reparaciones entregadas', desc: 'Equipos que entregaste ya reparados' },
];
const RANGOS_PC = [{ k: 'hoy', lbl: 'Hoy' }, { k: '7', lbl: 'Últimos 7 días' }, { k: '30', lbl: 'Últimos 30 días' }];

const total = (k, lista) => (lista || []).reduce((a, c) => a + (c ? c[k] : 0), 0);

// Rayita de cada número (como la de Shopify): la forma del período, en gris.
function Rayita({ serie }) {
  const vals = serie.filter((v) => v != null);
  const max = Math.max(...vals.map(Math.abs), 0);
  const n = vals.length;
  const pts = vals.map((v, i) => `${n > 1 ? ((i / (n - 1)) * 26 + 1).toFixed(1) : 14},${max > 0 ? (10.5 - (Math.max(0, v) / max) * 9).toFixed(1) : 10.5}`).join(' ');
  return (
    <svg className="ds-raya" viewBox="0 0 28 12" aria-hidden="true">
      {n > 1 ? <polyline points={pts} /> : <line x1="1" x2="27" y1="10.5" y2="10.5" />}
    </svg>
  );
}

// La caja para pedirle algo al asistente, como la de Sidekick en Shopify (dueño
// 2026-12-07: "debe estar para escribirle al robot ahí, como Shopify"). Lo que
// escribes se lo pasa a la burbuja (evento est:asistente): abre su chat y lo
// hace. Abajo: la burbujita, "Recientes" (abre la conversación), "+" (una
// nueva), el micrófono para dictar (si el navegador lo tiene) y enviar.
export function PedirAsistente() {
  const [texto, setTexto] = useState('');
  const [preguntas, setPreguntas] = useState(() => {
    try { return (JSON.parse(sessionStorage.getItem('est_asistente_v1') || '{}').msgs || []).filter((m) => m.role === 'me').length; } catch (_) { return 0; }
  });
  const [oyendo, setOyendo] = useState(false);
  const mini = useRef(null);
  const area = useRef(null);
  const voz = useRef(null);
  const Rec = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
  useEffect(() => { if (mini.current) drawStill(mini.current, 26, true); }, []);
  useEffect(() => {
    const f = (e) => setPreguntas(e.detail?.preguntas ?? 0);
    window.addEventListener('est:asistente-cambio', f);
    return () => { window.removeEventListener('est:asistente-cambio', f); voz.current?.abort?.(); };
  }, []);
  // La caja crece con lo que escribes (hasta un tope), sin brincos.
  useEffect(() => {
    const t = area.current;
    if (!t) return;
    t.style.height = 'auto';
    t.style.height = `${Math.min(140, Math.max(44, t.scrollHeight))}px`;
  }, [texto]);
  const mandar = (detalle) => window.dispatchEvent(new CustomEvent('est:asistente', { detail: detalle }));
  const enviar = (e) => {
    e?.preventDefault();
    const q = texto.trim();
    if (!q) return;
    voz.current?.stop?.();
    mandar({ texto: q });
    setTexto('');
  };
  const dictar = () => {
    if (!Rec) return;
    if (oyendo) { voz.current?.stop(); return; }
    const r = new Rec();
    r.lang = 'es-US';
    r.interimResults = true;
    r.continuous = false;
    const antes = texto ? texto.replace(/\s*$/, ' ') : '';
    r.onresult = (ev) => setTexto(antes + Array.from(ev.results).map((x) => x[0].transcript).join(''));
    r.onend = () => { setOyendo(false); voz.current = null; };
    r.onerror = () => { setOyendo(false); voz.current = null; };
    voz.current = r;
    setOyendo(true);
    r.start();
  };
  return (
    <form className="ds-pedir" onSubmit={enviar}>
      <label htmlFor="ds-pedir-t" className="ab-sr">Pídele algo a tu asistente</label>
      <textarea id="ds-pedir-t" ref={area} rows={2} value={texto} maxLength={1500}
        placeholder="Pídele algo a tu asistente…"
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) enviar(e); }} />
      <div className="ds-pedir-pie">
        <span className="ds-pedir-orb" aria-hidden="true"><canvas ref={mini} /></span>
        <span className="ds-pedir-der">
          <button type="button" className="ds-pedir-rec" onClick={() => mandar({ abrir: true })} title="Abrir la conversación">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 12a8.5 8.5 0 1 0 2.5-6" /><path d="M3.5 4.5V8h3.5" /><path d="M12 7.5V12l3 2" /></svg>
            Recientes{preguntas > 0 && <i>{preguntas}</i>}
          </button>
          <span className="ds-pedir-sep" aria-hidden="true" />
          <button type="button" className="ds-pedir-ic" onClick={() => mandar({ nueva: true })} title="Conversación nueva" aria-label="Conversación nueva">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          </button>
          {Rec && (
            <button type="button" className={'ds-pedir-ic' + (oyendo ? ' on' : '')} onClick={dictar} title={oyendo ? 'Dejar de escuchar' : 'Dictar'} aria-label="Dictar" aria-pressed={oyendo}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3.5" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5" /></svg>
            </button>
          )}
          <button type="submit" className="ds-pedir-ir" disabled={!texto.trim()} aria-label="Enviar al asistente">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
        </span>
      </div>
    </form>
  );
}

// Globo de puntitos de la esquina (como el de "Live visitors" de Shopify):
// se dibuja UNA vez, quieto, con la tienda marcada con un punto dorado que late.
const RAD = Math.PI / 180;
const VISTA = { lat: 43.4, lon: -88.2 }; // centro del globo: la tienda queda abajo, a la vista
const TIENDA = { lat: 33.3994, lon: -86.7997 };
function GloboMini() {
  const ref = useRef(null);
  const [punto, setPunto] = useState(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const T = 420; const R = 196; const c = T / 2;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = T * dpr; cv.height = T * dpr;
    const g = cv.getContext('2d');
    g.scale(dpr, dpr);
    const sl0 = Math.sin(VISTA.lat * RAD); const cl0 = Math.cos(VISTA.lat * RAD);
    const proy = (la, lo) => {
      const d = (lo - VISTA.lon) * RAD; const cla = Math.cos(la * RAD); const sla = Math.sin(la * RAD);
      const x1 = cla * Math.cos(d); const y1 = cla * Math.sin(d);
      return { prof: x1 * cl0 + sla * sl0, sx: c + R * y1, sy: c - R * (-x1 * sl0 + sla * cl0) };
    };
    // Sombra suave de la esfera.
    const sombra = g.createRadialGradient(c - 40, c + 30, R * 0.2, c, c, R);
    sombra.addColorStop(0, 'rgba(255,255,255,0)');
    sombra.addColorStop(1, 'rgba(255,255,255,0.035)');
    g.fillStyle = sombra;
    g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.fill();
    // Puntitos de tierra (malla de tierra.js), más oscuros al frente.
    const bytes = Uint8Array.from(atob(BITS), (ch) => ch.charCodeAt(0));
    let k = 0;
    FILAS.forEach((n, i) => {
      const la = -LAT_MAX + i * PASO;
      const dlon = 360 / n;
      for (let j = 0; j < n; j += 1, k += 1) {
        if (!(bytes[k >> 3] & (1 << (k & 7)))) continue;
        const p = proy(la, -180 + (j + (i % 2 ? 0.5 : 0)) * dlon);
        if (p.prof <= 0.02) continue;
        g.fillStyle = `rgba(200,200,210,${(0.06 + p.prof * 0.34).toFixed(3)})`;
        g.fillRect(p.sx - 0.75, p.sy - 0.75, 1.5, 1.5);
      }
    });
    const t = proy(TIENDA.lat, TIENDA.lon);
    setPunto({ x: t.sx, y: t.sy });
  }, []);
  return (
    <div className="ds-globo" aria-hidden="true">
      <div className="ds-globo-in">
        <canvas ref={ref} />
        {punto && <i className="ds-tienda" style={{ left: punto.x + 'px', top: punto.y + 'px' }} />}
      </div>
    </div>
  );
}

export default function PcTop({ ventas, tickets, expenses, vivo, todayKey }) {
  const [rango, setRango] = useState('30');
  const [menuRango, setMenuRango] = useState(false);
  const [sel, setSel] = useState('ventas');
  const [abierto, setAbierto] = useState(false);
  const [vez, setVez] = useState(0); // cada apertura vuelve a dibujar la línea
  const raiz = useRef(null);
  const datos = useSeries({ ventas, tickets, expenses, rango, todayKey });

  // Se cierra al tocar fuera o con Escape (con fundido: el CSS lo anima).
  useEffect(() => {
    if (!abierto && !menuRango) return undefined;
    const fuera = (e) => { if (raiz.current && !raiz.current.contains(e.target)) { setAbierto(false); setMenuRango(false); } };
    const esc = (e) => { if (e.key === 'Escape') { setAbierto(false); setMenuRango(false); } };
    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', esc); };
  }, [abierto, menuRango]);

  const tocar = (k) => {
    setMenuRango(false);
    if (abierto && sel === k) { setAbierto(false); return; }
    setSel(k);
    if (!abierto) setVez((v) => v + 1);
    setAbierto(true);
  };
  const elegirRango = (k) => { setRango(k); setMenuRango(false); };

  const m = METRICAS.find((x) => x.k === sel);
  const fmt = (x, v) => (x.dinero ? usd0.format(v) : entero.format(v));
  const serie = datos ? datos.act.map((c) => (c ? c[sel] : null)) : [];
  const prev = datos ? datos.ant.map((c) => (c ? c[sel] : null)) : null;
  const tend = (() => {
    if (!datos) return null;
    const a = total(sel, datos.act); const b = total(sel, datos.ant);
    if (!b) return null;
    const p = Math.round(((a - b) / Math.abs(b)) * 100);
    return <span className={'ds-tend ' + (p >= 0 ? 'ds-up' : 'ds-down')}>{p >= 0 ? '↑' : '↓'}{Math.abs(p) > 999 ? '999%+' : `${entero.format(Math.abs(p))}%`}</span>;
  })();

  return (
    <div className="ds-top" ref={raiz}>
      <GloboMini />

      <div className="ds-rango">
        <button type="button" className={'ds-rango-btn' + (menuRango ? ' on' : '')} onClick={() => { setAbierto(false); setMenuRango((v) => !v); }} aria-expanded={menuRango}>
          <span key={rango} className="ds-cambia">{RANGOS_PC.find((r) => r.k === rango).lbl}</span> · Todo el negocio
        </button>
        <div className={'ds-menu' + (menuRango ? ' abierto' : '')} role="menu" aria-hidden={!menuRango}>
          {RANGOS_PC.map((r) => (
            <button key={r.k} type="button" role="menuitemradio" aria-checked={rango === r.k} tabIndex={menuRango ? 0 : -1}
              className={'ds-menu-op' + (rango === r.k ? ' on' : '')} onClick={() => elegirRango(r.k)}>
              {r.lbl}
            </button>
          ))}
        </div>
      </div>

      <div className={'ds-mets' + (abierto ? ' con-pop' : '')}>
        {METRICAS.map((x) => (
          <button key={x.k} type="button" className={'ds-met' + (abierto && sel === x.k ? ' on' : '')}
            onClick={() => tocar(x.k)} aria-expanded={abierto && sel === x.k}>
            <span className="ds-met-k">{x.lbl}</span>
            <span className="ds-met-v">
              <span key={rango + (datos ? 1 : 0)} className="ds-cambia">{datos ? fmt(x, total(x.k, datos.act)) : '–'}</span>
              {datos && <Rayita serie={datos.act.map((c) => (c ? c[x.k] : null))} />}
            </span>
          </button>
        ))}

        <div className={'ds-pop' + (abierto ? ' abierto' : '')} aria-hidden={!abierto}>
          <div className="ds-pop-num">
            <span key={sel + rango} className="ds-cambia">{datos ? fmt(m, total(sel, datos.act)) : '–'}</span>{tend}
          </div>
          <div className="ds-pop-tit">{m.tit}</div>
          <div className="ds-pop-desc">{m.desc}</div>
          {datos && <Grafica serie={serie} prev={prev} xLbls={datos.xLbls} dinero={!!m.dinero} llave={`${sel}-${rango}-${vez}`} titulo={m.lbl} lblAct={datos.lblAct} lblAnt={datos.lblAnt} />}
          {datos && (
            <div className="ds-pop-ley">
              <span><i className="ds-l-act" />{datos.rangoTxt}</span>
              <span><i className="ds-l-ant" />{datos.antTxt}</span>
              <Link to="/ventas" className="ds-pop-ir" tabIndex={abierto ? 0 : -1}>Ver ventas →</Link>
            </div>
          )}
        </div>
      </div>

      <Link to="/en-vivo" className="ds-vivo" title="Personas en tu página ahora">
        En vivo <b>{vivo ? entero.format(vivo.n) : '–'}</b><i className={'ds-vivo-o' + (vivo?.n ? ' on' : '')} aria-hidden="true" />
      </Link>
    </div>
  );
}

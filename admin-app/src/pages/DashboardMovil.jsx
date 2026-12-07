import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

/* Parte de arriba del Dashboard en el TELÉFONO, como la app de Shopify
   (dueño 2026-12-07, copiada de su captura): franja negra con las
   pestañas que se deslizan (En vivo · Ventas · Ganancia · Ventas hechas ·
   Reparaciones), la que se elige queda resaltada y su gráfica va debajo
   (línea dorada; la del período anterior punteada) y dos píldoras: el
   período (Hoy / 7 días / 30 días) y "Ver ventas". La línea se dibuja sola
   al cambiar de pestaña o de período. */

export const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
export const entero = new Intl.NumberFormat('en-US');
const usd2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const HORA = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23' });
const DIA = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' });
export const RANGOS = [{ k: 'hoy', lbl: 'Hoy' }, { k: '7', lbl: '7 días' }, { k: '30', lbl: '30 días' }];

const shift = (key, n) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
const diaLbl = (k) => `${Number(k.slice(8, 10))} ${MESES[Number(k.slice(5, 7)) - 1]}`;
// Para la tarjetita del mouse: "6 dic 2026", "Hoy 3 p. m.".
const diaLargo = (k) => `${diaLbl(k)} ${k.slice(0, 4)}`;
const horaLbl = (h) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'a. m.' : 'p. m.'}`;
const horaDe = (when) => Number(HORA.format(new Date(when)));

// Tope "redondo" del eje (0, la mitad y el tope).
function tope(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}
const corto = (v, dinero) => {
  const s = v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1).replace(/\.0$/, '')}k` : entero.format(Math.round(v));
  return dinero ? `$${s}` : s;
};

// Línea suave (Catmull-Rom → Bézier) en coordenadas 0..100.
function trazo(pts) {
  if (!pts.length) return '';
  let d = `M${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i - 1] || pts[i]; const p1 = pts[i]; const p2 = pts[i + 1]; const p3 = pts[i + 2] || p2;
    // Los puntos de control no pasan del tramo: la curva nunca se hunde
    // por debajo de $0 ni sube de más junto a un pico.
    const lo = Math.min(p1[1], p2[1]); const hi = Math.max(p1[1], p2[1]);
    const cl = (v) => Math.max(lo, Math.min(hi, v));
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, cl(p1[1] + (p2[1] - p0[1]) / 6)];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, cl(p2[1] - (p3[1] - p1[1]) / 6)];
    d += ` C${c1[0].toFixed(2)},${c1[1].toFixed(2)} ${c2[0].toFixed(2)},${c2[1].toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
  }
  return d;
}

export function Grafica({ serie, prev, xLbls, dinero, llave, titulo, lblAct, lblAnt }) {
  const vals = serie.filter((v) => v != null);
  const max = tope(Math.max(0, ...vals, ...(prev || []).filter((v) => v != null)));
  const n = serie.length;
  const x = (i) => (n > 1 ? (i / (n - 1)) * 100 : 50);
  const y = (v) => 100 - (v / max) * 100;
  const pts = serie.map((v, i) => (v == null ? null : [x(i), y(v)])).filter(Boolean);
  const ptsPrev = (prev || []).map((v, i) => (v == null ? null : [x(i), y(v)])).filter(Boolean);
  const fin = pts[pts.length - 1];
  // Al pasar el mouse (o el dedo) por la gráfica, como en Shopify: una línea
  // guía, los dos puntos y la tarjetita con el valor de ese día contra el del
  // período anterior. Entra y sale con fundido (se queda el último punto).
  const plot = useRef(null);
  const [hov, setHov] = useState(null);
  const [ver, setVer] = useState(false);
  const conTip = !!(lblAct && lblAct.length);
  const mover = (e) => {
    if (!conTip || !plot.current || n < 1) return;
    const r = plot.current.getBoundingClientRect();
    const i = Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1))));
    setHov(i);
    setVer(true);
  };
  const fmt = (v) => (v == null ? '—' : dinero ? usd2.format(v) : entero.format(v));
  const h = hov == null ? null : Math.min(hov, n - 1);
  const izq = h != null && x(h) > 55;
  return (
    <div className="mv-graf">
      <div className="mv-y" aria-hidden="true">{[max, max / 2, 0].map((v) => <span key={v}>{corto(v, dinero)}</span>)}</div>
      <div className={'mv-plot' + (conTip ? ' mv-toca' : '')} ref={plot} onPointerMove={mover} onPointerDown={mover} onPointerLeave={() => setVer(false)} aria-hidden="true">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          {[0, 50, 100].map((g) => <line key={g} x1="0" x2="100" y1={g} y2={g} className="mv-rej" vectorEffect="non-scaling-stroke" />)}
          {ptsPrev.length > 1 && <path d={trazo(ptsPrev)} className="mv-prev" vectorEffect="non-scaling-stroke" />}
          {pts.length > 1 && <path key={llave} d={trazo(pts)} className="mv-linea" vectorEffect="non-scaling-stroke" />}
        </svg>
        {fin && <span key={'p' + llave} className="mv-punto" style={{ left: `${fin[0]}%`, top: `${fin[1]}%` }} />}
        {h != null && (
          <div className={'mv-hov' + (ver ? ' on' : '')}>
            <span className="mv-guia" style={{ left: `${x(h)}%` }} />
            {prev && prev[h] != null && <span className="mv-hp mv-hp-ant" style={{ left: `${x(h)}%`, top: `${y(prev[h])}%` }} />}
            {serie[h] != null && <span className="mv-hp" style={{ left: `${x(h)}%`, top: `${y(serie[h])}%` }} />}
            <div className={'mv-tip' + (izq ? ' izq' : '')} style={{ left: `${x(h)}%` }}>
              {titulo && <b>{titulo}</b>}
              <div className="mv-tip-f"><i className="mv-tip-act" />{lblAct[h]}</div>
              <div className="mv-tip-v">{fmt(serie[h])}</div>
              {prev && lblAnt && (
                <>
                  <div className="mv-tip-f"><i className="mv-tip-ant" />{lblAnt[h]}</div>
                  <div className="mv-tip-v">{fmt(prev[h])}</div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
      <div className="mv-x" aria-hidden="true">{xLbls.map((l) => <span key={l.t + l.p} style={{ left: `${l.p}%` }}>{l.t}</span>)}</div>
    </div>
  );
}

// Series del período elegido y del anterior (ventas, ganancia, ventas hechas
// y reparaciones entregadas), por hora (Hoy) o por día (7 / 30 días). La usan
// la franja del teléfono y la de la computadora.
export function useSeries({ ventas, tickets, expenses, rango, todayKey }) {
  return useMemo(() => {
    if (!ventas || !tickets || !expenses) return null;
    const ahoraH = horaDe(Date.now());
    // Cubetas del período y del anterior: horas de hoy o días.
    let cub; let cubAnt; let xLbls;
    if (rango === 'hoy') {
      const ayer = shift(todayKey, -1);
      cub = Array.from({ length: 24 }, (_, h) => ({ dia: todayKey, h, futuro: h > ahoraH }));
      cubAnt = Array.from({ length: 24 }, (_, h) => ({ dia: ayer, h }));
      xLbls = [{ t: '12 a. m.', p: 0 }, { t: '6 a. m.', p: 26 }, { t: '12 p. m.', p: 52 }, { t: '6 p. m.', p: 78 }];
    } else {
      const N = Number(rango);
      cub = Array.from({ length: N }, (_, i) => ({ dia: shift(todayKey, i - (N - 1)) }));
      cubAnt = Array.from({ length: N }, (_, i) => ({ dia: shift(todayKey, i - (2 * N - 1)) }));
      const mid = Math.floor((N - 1) / 2);
      xLbls = [{ t: diaLbl(cub[0].dia), p: 0 }, { t: diaLbl(cub[mid].dia), p: (mid / (N - 1)) * 100 }, { t: diaLbl(cub[N - 1].dia), p: 100 }];
    }
    const enCub = (c, key, when) => key === c.dia && (c.h == null || horaDe(when) === c.h);
    const entregadas = tickets.filter((t) => t.status === 'entregado' && t.delivered_at)
      .map((t) => ({ when: t.delivered_at, key: ventas.find((v) => v.id === 'r' + t.id)?.key }));
    const gastos = expenses.map((e) => ({ when: e.created_at, monto: Number(e.amount) || 0, key: null }));
    const keyDe = (when) => DIA.format(new Date(when));
    gastos.forEach((g) => { g.key = keyDe(g.when); });
    entregadas.forEach((r) => { if (!r.key) r.key = keyDe(r.when); });
    const medir = (lista) => lista.map((c) => {
      if (c.futuro) return null;
      const vs = ventas.filter((v) => enCub(c, v.key, v.when));
      const gs = gastos.filter((g) => enCub(c, g.key, g.when));
      return {
        ventas: vs.reduce((a, v) => a + v.monto, 0),
        ganancia: vs.reduce((a, v) => a + v.monto - v.costo, 0) - gs.reduce((a, g) => a + g.monto, 0),
        hechas: vs.length,
        reparaciones: entregadas.filter((r) => enCub(c, r.key, r.when)).length,
      };
    });
    // Textos de la leyenda (período y el anterior).
    const tramo = (a, b) => (a === b ? diaLbl(a) : `${diaLbl(a)} – ${diaLbl(b)}`);
    const rangoTxt = rango === 'hoy' ? 'Hoy' : tramo(cub[0].dia, cub[cub.length - 1].dia);
    const antTxt = rango === 'hoy' ? 'Ayer' : tramo(cubAnt[0].dia, cubAnt[cubAnt.length - 1].dia);
    // Lo que dice la tarjetita del mouse en cada punto.
    const lblDe = (c, quien) => (c.h == null ? diaLargo(c.dia) : `${quien} ${horaLbl(c.h)}`);
    const lblAct = cub.map((c) => lblDe(c, 'Hoy'));
    const lblAnt = cubAnt.map((c) => lblDe(c, 'Ayer'));
    return { act: medir(cub), ant: medir(cubAnt), xLbls, rangoTxt, antTxt, lblAct, lblAnt };
  }, [ventas, tickets, expenses, rango, todayKey]);
}

const HORAS_HOY = Array.from({ length: 24 }, (_, h) => `Hoy ${horaLbl(h)}`);

export default function MovilTop({ ventas, tickets, expenses, vivo, todayKey }) {
  const [sel, setSel] = useState('ventas');
  const [rango, setRango] = useState('30');

  const datos = useSeries({ ventas, tickets, expenses, rango, todayKey });

  const porHora = vivo?.porHora || [];
  const ahoraH = horaDe(Date.now());
  const TABS = [
    { k: 'vivo', lbl: 'En vivo' },
    { k: 'ventas', lbl: 'Ventas', dinero: true },
    { k: 'ganancia', lbl: 'Ganancia', dinero: true },
    { k: 'hechas', lbl: 'Ventas hechas' },
    { k: 'reparaciones', lbl: 'Reparaciones' },
  ];
  const total = (k, lista) => (lista || []).reduce((a, c) => a + (c ? c[k] : 0), 0);
  const tend = (k) => {
    if (!datos) return null;
    const a = total(k, datos.act); const b = total(k, datos.ant);
    if (!b) return <i className="mv-t mv-t0" aria-hidden="true" />;
    const p = Math.round(((a - b) / Math.abs(b)) * 100);
    const txt = Math.abs(p) > 999 ? '999%+' : `${entero.format(Math.abs(p))}%`;
    return <i className={'mv-t ' + (p >= 0 ? 'mv-up' : 'mv-down')}>{p >= 0 ? '↑' : '↓'}{txt}</i>;
  };

  const tab = TABS.find((t) => t.k === sel);
  let serie = []; let prev = null; let xLbls = [];
  if (sel === 'vivo') {
    serie = Array.from({ length: 24 }, (_, h) => (h > ahoraH ? null : porHora[h] || 0));
    xLbls = [{ t: '12 a. m.', p: 0 }, { t: '6 a. m.', p: 26 }, { t: '12 p. m.', p: 52 }, { t: '6 p. m.', p: 78 }];
  } else if (datos) {
    serie = datos.act.map((c) => (c ? c[sel] : null));
    prev = datos.ant.map((c) => (c ? c[sel] : null));
    xLbls = datos.xLbls;
  }
  const rangoLbl = RANGOS.find((r) => r.k === rango).lbl;
  const siguienteRango = () => setRango((r) => RANGOS[(RANGOS.findIndex((x) => x.k === r) + 1) % RANGOS.length].k);

  return (
    <div className="mv-top">
      <div className="mv-tabs" role="tablist" aria-label="Números">
        {TABS.map((t) => (
          <button key={t.k} type="button" role="tab" aria-selected={sel === t.k}
            className={'mv-tab' + (sel === t.k ? ' on' : '')} onClick={() => setSel(t.k)}>
            <span className="mv-k">{t.lbl}</span>
            <span className="mv-v">
              {t.k === 'vivo' ? (
                <><i className="mv-live" aria-hidden="true" />{vivo ? entero.format(vivo.n) : '–'}</>
              ) : datos ? (
                <>{t.dinero ? usd0.format(total(t.k, datos.act)) : entero.format(total(t.k, datos.act))}{tend(t.k)}</>
              ) : '–'}
            </span>
          </button>
        ))}
      </div>

      {(sel === 'vivo' || datos) ? (
        <Grafica serie={serie} prev={prev} xLbls={xLbls} dinero={!!tab.dinero} llave={`${sel}-${rango}`}
          titulo={sel === 'vivo' ? 'Visitas' : tab.lbl}
          lblAct={sel === 'vivo' ? HORAS_HOY : datos && datos.lblAct} lblAnt={sel === 'vivo' ? null : datos && datos.lblAnt} />
      ) : <div className="mv-graf mv-cargando" />}

      <div className="mv-pills">
        {sel === 'vivo' ? (
          <span className="mv-pill mv-pill-quieto"><Cal />Hoy por hora</span>
        ) : (
          <button type="button" className="mv-pill" onClick={siguienteRango}><Cal /><span key={rango} className="mv-cambia">{rangoLbl}</span></button>
        )}
        <Link to={sel === 'vivo' ? '/en-vivo' : '/ventas'} className="mv-pill"><Rep />{sel === 'vivo' ? 'Ver en vivo' : 'Ver ventas'}</Link>
      </div>
    </div>
  );
}

function Cal() {
  return <svg className="mv-pi" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5.5" width="16" height="14.5" rx="2.5" /><path d="M8 3.5v4M16 3.5v4M4 10h16" /></svg>;
}
function Rep() {
  return <svg className="mv-pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8z" /><path d="M14 3.5V8h4.5M9 12.5h6M9 16h3.5" /></svg>;
}

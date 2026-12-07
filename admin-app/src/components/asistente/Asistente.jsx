import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../api.js';
import { Guide, glide, viewArea, visible, rutaActual } from './guide.js';
import { Buddy } from './buddy.js';
import { BubbleOrb, drawStill } from './orb.js';
import './asistente.css';

/* El asistente del panel (dueño 2026-12-07: "lo que tiene el proyecto de
   accountingplatform, ese bot lo quiero igual pero para mi panel completamente
   y que pueda hacer todo lo que le pida"). La MISMA burbuja de allá (burbuja de
   jabón azul y gris con su estrella, su compañerita, la nube que habla palabra
   por palabra, la gota que presiona: orb.js, buddy.js, guide.js, portados tal
   cual) en todas las páginas del panel. Al tocarla se abre el chat; el cerebro
   vive en el servidor (server/asistente/): lee tus datos y prepara acciones con
   la misma API del panel. Las acciones llegan con "Hazlo por mí" (se hacen y la
   burbuja vuela a la página y te muestra el resultado) y "Enséñame" (te lleva y
   marca dónde tocar, y espera a que lo hagas tú). Solo un toque EN la burbuja la
   detiene. Nunca se abre sola. */

/** "Hazlo por mí" dicho con sus palabras: se hace al momento, sin los botones. */
const DO_IT = /\bh[aá]z(lo|melo|me)\b|\bpor m[ií]\b|\bdo it\b|\bfor me\b/i;
const GUARDA = 'est_asistente_v1';
const HOLA = '¡Hola! Soy tu asistente. Pídeme lo que sea del panel: cuánto vendiste, apuntar una cita, marcar una reparación lista, ponerle tracking a un pedido… Yo lo hago o te enseño dónde.';

const PAGINAS = {
  '/': 'Dashboard', '/en-vivo': 'En vivo', '/reparaciones': 'Reparaciones', '/citas': 'Citas', '/ventas': 'Ventas',
  '/ordenes': 'Órdenes', '/inventario': 'Inventario', '/facturas': 'Facturas', '/clientes': 'Clientes', '/tareas': 'Tareas',
  '/equipo': 'Asistencia', '/trabajadores': 'Trabajadores', '/ajustes': 'Ajustes',
};
const nombreDe = (ruta) => PAGINAS[String(ruta || '/').split('?')[0]] || 'esa página';

/** El recorrido (tour): página por página, qué es cada una. */
const TOUR = [
  ['/', 'Aquí ves el día de un vistazo: lo que vendiste, lo pendiente y cómo va el taller.'],
  ['/reparaciones', 'Cada equipo avanza de Recibido a Listo. Tocas uno para ver todo, y con "Siguiente paso" lo mueves.'],
  ['/citas', 'Tu agenda del día, de la semana o todas. Desde aquí confirmas, le mandas un mensaje o creas la reparación.'],
  ['/ventas', 'Lo que vendiste por día, semana, mes o año, con tus gastos y tu ganancia.'],
  ['/ordenes', 'Los pedidos de la web y de FB: pegas el tracking y tocas Enviar; al cliente le llega su correo.'],
  ['/inventario', 'Tus productos con su stock; con el menos y el más lo ajustas.'],
  ['/facturas', 'Haces una factura y la mandas por correo o por mensaje de texto.'],
  ['/clientes', 'Quién te ha comprado y cuánto, sacado de tus facturas.'],
  ['/tareas', 'Lo que tiene que hacer tu equipo, y quién.'],
  ['/en-vivo', 'Quién está en tu página web ahora mismo, en el globo.'],
];
const TITULO = '.ph-title, .ds-hero h1, .mv-hola, .content h1';

const SUGERENCIAS = {
  '/reparaciones': ['¿Qué reparaciones están listas?', '¿Cuánto me deben los clientes?', 'Hazme una reparación nueva'],
  '/citas': ['¿Qué citas tengo hoy?', '¿Qué citas tengo mañana?', 'Apunta una cita'],
  '/ventas': ['¿Cuánto vendí esta semana?', '¿Cuánto gané este mes?', 'Anota un gasto'],
  '/ordenes': ['¿Qué pedidos faltan por enviar?', 'Ponle tracking a un pedido'],
  '/inventario': ['¿Qué está agotado?', 'Súmale unidades a un producto'],
  '/facturas': ['Haz una factura', 'Manda una factura por correo'],
  inicio: ['¿Cuánto vendí hoy?', '¿Qué tengo pendiente?', 'Hazme un tour del panel'],
};

let nextId = 1;
function leerGuardado() {
  try {
    const g = JSON.parse(sessionStorage.getItem(GUARDA) || 'null');
    if (g && Array.isArray(g.msgs)) { nextId = Math.max(nextId, ...g.msgs.map((m) => m.id + 1)); return g.msgs; }
  } catch (_) { /* nada */ }
  return [];
}

/** Donde descansa: abajo a la derecha (en el teléfono, encima de la barra flotante). */
function homeOf(size) {
  const seen = viewArea();
  const vw = seen.right, vh = seen.bottom;
  const pill = document.querySelector('.sb-bar .sb-pill');
  const barTop = pill && visible(pill) ? pill.getBoundingClientRect().top : vh;
  const gap = vw < 821 ? 14 : 24;
  const x = vw - size - gap;
  let y = Math.min(vh, barTop) - size - gap;
  // Lo que la página marca para no taparlo (los botones de zoom de En vivo): se pone encima.
  for (const el of document.querySelectorAll('[data-ab-evitar]')) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.right > x && r.left < x + size && r.bottom > y && r.top < y + size) y = r.top - size - 12;
  }
  return { x, y };
}

/** Pasos para llegar a una ruta: toca el menú (en el teléfono por el ☰) y, si lleva ?fecha=…, la abre. */
function pasosHacia(ruta, auto, teach, label) {
  const base = String(ruta || '/').split('?')[0];
  const pasos = [{ nav: base, auto: auto || `Abro ${nombreDe(base)}.`, teach: teach || `Toca ${nombreDe(base)} en el menú.`, label: label || nombreDe(base) }];
  if (ruta !== base) pasos.push({ goQuiet: ruta });
  return pasos;
}

export default function Asistente({ menuAbierto = false }) {
  const loc = useLocation();
  const navigate = useNavigate();
  const [phone, setPhone] = useState(() => window.matchMedia('(max-width: 820px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 820px)');
    const f = () => setPhone(mq.matches);
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);

  const bubbleRef = useRef(null);
  const cloudRef = useRef(null);
  const neckRef = useRef(null);
  const budRef = useRef(null);
  const skinRef = useRef(null);
  const wavesRef = useRef(null);
  const buddyRef = useRef(null);
  const panelRef = useRef(null);
  const scrimRef = useRef(null);
  const msgsRef = useRef(null);
  const inputRef = useRef(null);
  const guideRef = useRef(null);
  const orbRef = useRef(null);
  const budOrbRef = useRef(null);
  const miniRef = useRef(null);
  const liveOrb = useRef(null);
  const goRef = useRef(navigate);
  useEffect(() => { goRef.current = navigate; }, [navigate]);

  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [msgs, setMsgs] = useState(leerGuardado);
  const [text, setText] = useState('');
  const [pensando, setPensando] = useState(false);
  const size = phone ? 56 : 66;

  // La conversación sigue al cambiar de página y al recargar (en esta pestaña).
  // La caja del Dashboard ("Recientes N") se entera de cuántas preguntas hay.
  useEffect(() => {
    try { sessionStorage.setItem(GUARDA, JSON.stringify({ msgs: msgs.slice(-40) })); } catch (_) { /* lleno */ }
    window.dispatchEvent(new CustomEvent('est:asistente-cambio', { detail: { preguntas: msgs.filter((m) => m.role === 'me').length } }));
  }, [msgs]);

  // Las manos de la burbuja (se hacen una vez; leen el tamaño y la navegación por refs).
  const sizeRef = useRef(size);
  useEffect(() => {
    sizeRef.current = size;
    guideRef.current?.rest();
    liveOrb.current?.setSize(size);
    if (budOrbRef.current) drawStill(budOrbRef.current, Math.round(size * 0.4), false);
  }, [size]);
  useEffect(() => { if (miniRef.current) drawStill(miniRef.current, 36, true); }, []);
  useEffect(() => {
    if (!bubbleRef.current || !cloudRef.current || !neckRef.current || !budRef.current || !skinRef.current || !wavesRef.current || !orbRef.current) return undefined;
    const own = (n) => [bubbleRef.current, cloudRef.current, panelRef.current, scrimRef.current].some((el) => !!el && el.contains(n));
    let bd = null;
    const orb = new BubbleOrb(orbRef.current, sizeRef.current);
    liveOrb.current = orb;
    const g = new Guide({
      bubble: bubbleRef.current, cloud: cloudRef.current, neck: neckRef.current,
      home: () => homeOf(sizeRef.current), size: () => sizeRef.current,
      navigate: (p) => goRef.current(p), own,
      stepLabel: (i, n) => (n ? `Paso ${i} de ${n}` : `Paso ${i}`),
      moreWords: { auto: 'Abro el menú.', teach: 'Toca el menú (☰).' },
      onMove: (dx, dy) => bd?.moved(dx, dy),
      voice: orb,
    });
    guideRef.current = g;
    bd = new Buddy({ bubble: bubbleRef.current, buddy: budRef.current, skin: skinRef.current, waves: wavesRef.current, cloud: cloudRef.current, pos: () => g.position, size: () => sizeRef.current });
    buddyRef.current = bd;
    const onResize = () => g.rest();
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('resize', onResize); bd?.destroy(); buddyRef.current = null; g.destroy(); guideRef.current = null; orb.destroy(); liveOrb.current = null; };
  }, []);
  // Página nueva: de vuelta a su esquina (la barra del teléfono puede estar ahí).
  useEffect(() => {
    const id = window.setTimeout(() => guideRef.current?.rest(true), 350);
    return () => window.clearTimeout(id);
  }, [loc.pathname]);
  // Con el menú ☰ del teléfono abierto (y ella sin trabajar) se esconde, y su compañerita también.
  const hidden = menuAbierto && !running;
  useEffect(() => { if (hidden) guideRef.current?.stop(); }, [hidden]);
  const gone = hidden || (open && !running);
  useEffect(() => { buddyRef.current?.setAway(gone); liveOrb.current?.setAway(gone); }, [gone]);

  const add = (m) => { const id = nextId++; setMsgs((list) => [...list, { ...m, id }]); return id; };
  const marcar = (id, cambios) => setMsgs((list) => list.map((m) => (m.id === id ? { ...m, ...cambios } : m)));

  const toggle = () => {
    const g = guideRef.current;
    if (g?.busy) { g.stop(true); return; }
    // El toque que la acaba de detener no abre el chat.
    if (g && performance.now() - g.stoppedAt < 600) return;
    if (!open && msgs.length === 0) add({ role: 'bot', text: HOLA });
    setOpen(!open);
  };
  useEffect(() => {
    if (!open) return undefined;
    if (!phone) window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 350);
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, phone]);
  // Teléfono: con el teclado abierto la hoja va justo encima de él.
  useEffect(() => {
    const vv = window.visualViewport, panel = panelRef.current;
    if (!open || !phone || !vv || !panel) return undefined;
    const fit = () => {
      panel.style.setProperty('--ab-kb', `${Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))}px`);
      panel.style.setProperty('--ab-vh', `${Math.round(vv.height)}px`);
    };
    fit();
    vv.addEventListener('resize', fit);
    vv.addEventListener('scroll', fit);
    return () => { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); panel.style.removeProperty('--ab-kb'); panel.style.removeProperty('--ab-vh'); };
  }, [open, phone]);
  // Lo último (y sus botones) siempre a la vista.
  useEffect(() => {
    const box = msgsRef.current;
    if (box) window.requestAnimationFrame(() => void glide(box, box.scrollHeight));
  }, [msgs, pensando, open]);

  // ---- Las tareas de la burbuja ----
  const empezarTrabajo = () => { setOpen(false); setRunning(true); };
  const terminarTrabajo = () => setRunning(false);

  /** Te lleva a una página (toca el menú como tú). */
  const irA = async (ruta) => {
    const g = guideRef.current;
    if (!g) return;
    empezarTrabajo();
    const end = await g.runSteps(pasosHacia(ruta, `Te llevo a ${nombreDe(ruta)}.`), 'auto');
    terminarTrabajo();
    if (end === 'stopped' && g.stoppedByPerson) void g.noteAtHome('Me detuve porque me tocaste.');
  };

  /** El recorrido del panel, página por página. */
  const tour = async (id) => {
    const g = guideRef.current;
    if (!g) return;
    if (id) marcar(id, { used: true });
    empezarTrabajo();
    const n = TOUR.length;
    const pasos = TOUR.flatMap(([ruta, que], i) => [
      { nav: ruta, auto: `Vamos a ${nombreDe(ruta)}.`, teach: `Toca ${nombreDe(ruta)}.`, label: `Página ${i + 1} de ${n}` },
      { el: TITULO, act: 'show', auto: que, teach: que, optional: 'say', label: `Página ${i + 1} de ${n}` },
    ]);
    pasos.push({ auto: 'Ese es tu panel. Cuando quieras, pídeme lo que sea: lo hago yo o te enseño.', teach: 'Ese es tu panel.', label: 'Listo' });
    const end = await g.runSteps(pasos, 'auto');
    terminarTrabajo();
    if (end === 'stopped' && g.stoppedByPerson) {
      void g.noteAtHome('Me detuve porque me tocaste.');
      add({ role: 'bot', text: 'Paré el recorrido. Si quieres, lo seguimos cuando digas.', tour: { empezar: false } });
    }
  };

  /** "Hazlo por mí": se hace con la API del panel y la burbuja va a mostrarte cómo quedó. */
  const hacer = async (id, propuesta) => {
    const g = guideRef.current;
    if (!g) return;
    marcar(id, { used: true });
    empezarTrabajo();
    let res;
    try {
      res = await api('/asistente/hacer', { method: 'POST', body: { propuesta: propuesta.id } });
    } catch (e) {
      terminarTrabajo();
      add({ role: 'bot', text: e.message || 'No se pudo hacer.' });
      window.setTimeout(() => setOpen(true), 300);
      return;
    }
    const buenos = res.resultados.filter((r) => r.ok);
    const malos = res.resultados.filter((r) => !r.ok);
    // La página que ya está abierta vuelve a leer sus datos (lo nuevo aparece).
    window.dispatchEvent(new Event('est:recargar'));
    const vistos = new Set();
    const pasos = [];
    for (const r of buenos) {
      const m = r.mostrar;
      const dicho = `Listo: ${r.texto}.`;
      if (!m || !m.ruta) { pasos.push({ auto: dicho, teach: dicho, label: 'Hecho' }); continue; }
      const clave = m.ruta + (m.sel || '');
      if (vistos.has(clave)) continue;
      vistos.add(clave);
      pasos.push(...pasosHacia(m.ruta));
      pasos.push(m.sel ? { el: m.sel, act: 'show', auto: dicho, teach: dicho, optional: 'say', hold: 900, label: 'Hecho' } : { auto: dicho, teach: dicho, label: 'Hecho' });
    }
    for (const r of malos) pasos.push({ auto: `No pude: ${r.error}`, teach: r.error, label: 'No se pudo' });
    const end = pasos.length ? await g.runSteps(pasos, 'auto') : 'done';
    terminarTrabajo();
    const lineas = [...buenos.map((r) => `✓ ${r.texto}`), ...malos.map((r) => `✗ ${r.error}`)].join('\n');
    if (end === 'stopped' && g.stoppedByPerson) void g.noteAtHome('Me detuve porque me tocaste. Lo que pediste ya quedó hecho.');
    add({ role: 'bot', text: malos.length ? `Esto pasó:\n${lineas}` : `Listo.\n${lineas}` });
    if (malos.length) window.setTimeout(() => setOpen(true), 300);
  };

  /** "Enséñame": te lleva y marca dónde tocar; espera a que lo hagas tú. */
  const ensenar = async (id, propuesta) => {
    const g = guideRef.current;
    if (!g) return;
    empezarTrabajo();
    const conGuia = propuesta.acciones.filter((a) => a.ensenar);
    const n = conGuia.length * 2;
    const pasos = conGuia.flatMap((a, k) => [
      ...pasosHacia(a.ensenar.ruta, null, null, `Paso ${k * 2 + 1} de ${n}`),
      { el: a.ensenar.sel, act: 'tap', auto: a.ensenar.texto, teach: a.ensenar.texto, optional: 'say', label: `Paso ${k * 2 + 2} de ${n}` },
    ]);
    const end = await g.runSteps(pasos, 'teach');
    terminarTrabajo();
    if (end === 'done') add({ role: 'bot', text: 'Ahí está. Cuando lo guardes, queda en la lista. Si prefieres, lo hago yo:', propuesta, soloHacer: true });
    else if (end === 'stopped' && g.stoppedByPerson) void g.noteAtHome('Me detuve porque me tocaste.');
  };

  const send = async (q) => {
    const pregunta = q.trim();
    if (!pregunta || pensando) return;
    add({ role: 'me', text: pregunta });
    setText('');
    setPensando(true);
    try {
      const { turno } = await api('/asistente/mensaje', { method: 'POST', body: { texto: pregunta, pagina: rutaActual() } });
      let r = null;
      for (let i = 0; i < 24 && !(r && r.listo); i += 1) r = await api('/asistente/respuesta?turno=' + turno);
      if (!r || !r.listo) throw new Error('Se tardó demasiado. Intenta otra vez.');
      if (r.error) throw new Error(r.error);
      const ya = DO_IT.test(pregunta);
      const p = r.propuesta;
      const peligro = !!p && p.acciones.some((a) => a.peligro);
      const ahora = !!p && !peligro && (p.empezar || ya);
      const tourAhora = !!r.tour && (r.tour.empezar || ya);
      const id = add({ role: 'bot', text: r.texto, propuesta: p || null, tour: r.tour || null, used: ahora || tourAhora });
      // Lo que pidió directo empieza solo (como "Hazlo por mí").
      if (ahora) window.setTimeout(() => void hacer(id, p), 1100);
      else if (tourAhora) window.setTimeout(() => void tour(null), 1100);
      else if (r.ir) window.setTimeout(() => void irA(r.ir), 1100);
    } catch (e) {
      add({ role: 'bot', text: e.message || 'No pude contestar ahora.' });
    } finally {
      setPensando(false);
    }
  };
  const submit = (e) => { e.preventDefault(); void send(text); };
  // La caja del Dashboard (como Sidekick) le habla a la burbuja: un mensaje,
  // abrir la conversación ("Recientes") o empezar una nueva ("+").
  const sendRef = useRef(send);
  sendRef.current = send;
  const nuevaRef = useRef(null);
  useEffect(() => {
    const f = (e) => {
      const d = e.detail || {};
      if (d.nueva) { void nuevaRef.current?.(); setOpen(true); return; }
      setOpen(true);
      if (d.texto) void sendRef.current(d.texto);
      else setMsgs((l) => (l.length ? l : [{ id: nextId++, role: 'bot', text: HOLA }]));
    };
    window.addEventListener('est:asistente', f);
    return () => window.removeEventListener('est:asistente', f);
  }, []);
  const nueva = async () => {
    setMsgs([]);
    try { await api('/asistente/reiniciar', { method: 'POST' }); } catch (_) { /* nada */ }
    add({ role: 'bot', text: 'Empezamos de nuevo. ¿Qué necesitas?' });
  };
  nuevaRef.current = nueva;

  const preguntó = msgs.some((m) => m.role === 'me');
  const base = (loc.pathname || '/');
  const sugg = SUGERENCIAS[base] || SUGERENCIAS.inicio;

  return (
    <div className="ab-root" data-assistant-bubble="">
      {/* La gota que une la burbuja con su nube (sin marcos alrededor de lo que muestra) */}
      <svg ref={neckRef} className="ab-neck" aria-hidden="true"><g><path className="ab-neck-fill" /><path className="ab-neck-side" /><path className="ab-neck-side" /></g></svg>
      <div ref={cloudRef} className="ab-say" aria-live="polite" />
      {/* Su compañerita y la película que las une un momento (buddy.js); nunca recibe toques */}
      <svg className="ab-skin" aria-hidden="true"><path ref={skinRef} /></svg>
      <div ref={budRef} className={'ab-buddy' + (gone ? ' ab-gone' : '')} aria-hidden="true" style={{ '--ab-bsize': `${Math.round(size * 0.4)}px` }}><i><canvas ref={budOrbRef} /></i></div>
      <button ref={bubbleRef} type="button" onClick={toggle} aria-label="Abrir el asistente" aria-expanded={open} data-running={running ? '1' : undefined}
        className={'ab-bubble' + (gone ? ' ab-gone' : '')} style={{ '--ab-size': `${size}px` }}>
        <span className="ab-squash">
          <canvas ref={orbRef} className="ab-orb" aria-hidden="true" />
          <span className="ab-waves"><svg ref={wavesRef} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" /></span>
        </span>
      </button>

      <div ref={scrimRef} className={'ab-scrim' + (open && !hidden ? ' ab-on' : '')} onClick={() => setOpen(false)} aria-hidden="true" />
      <section ref={panelRef} data-ab-panel="" role="dialog" aria-label="Asistente" aria-hidden={!open || hidden}
        className={'ab-panel' + (!open || hidden ? ' ab-closed' : '')}>
        <div className="ab-head">
          <span className="ab-mini" aria-hidden="true"><canvas ref={miniRef} /></span>
          <span className="ab-tit"><b>Tu asistente</b><small>Lo hago yo o te enseño dónde</small></span>
          {preguntó && <button type="button" className="ab-new" onClick={() => void nueva()} title="Empezar una conversación nueva">Nueva</button>}
          <button type="button" className="ab-x" onClick={() => setOpen(false)} aria-label="Cerrar">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        <div ref={msgsRef} className="ab-msgs" aria-live="polite">
          {msgs.map((m) => (
            <div key={m.id} className={'ab-m ' + (m.role === 'me' ? 'ab-me' : 'ab-bot')}>
              {m.text}
              {m.propuesta && !m.used && (
                <div>
                  <ul className="ab-plan">
                    {m.propuesta.acciones.map((a, i) => <li key={i} className={a.peligro ? 'ab-peligro' : undefined}>{a.resumen}</li>)}
                  </ul>
                  <button type="button" className="ab-go" data-bubble-do="auto" onClick={() => void hacer(m.id, m.propuesta)}>
                    {m.propuesta.acciones.some((a) => a.peligro) ? 'Sí, hazlo' : 'Hazlo por mí'}
                  </button>
                  {!m.soloHacer && m.propuesta.acciones.some((a) => a.ensenar) && (
                    <button type="button" className="ab-go ab-alt" data-bubble-do="teach" onClick={() => void ensenar(m.id, m.propuesta)}>Enséñame</button>
                  )}
                </div>
              )}
              {m.tour && !m.used && (
                <div><button type="button" className="ab-go" data-bubble-do="tour" onClick={() => void tour(m.id)}>Empezar el recorrido</button></div>
              )}
            </div>
          ))}
          {pensando && <div className="ab-m ab-bot ab-typing" aria-label="Pensando…"><i /><i /><i /></div>}
        </div>
        <div>
          <div className={'ab-sugg' + (preguntó ? ' ab-folded' : '')}>
            {sugg.map((q) => <button key={q} type="button" onClick={() => void send(q)} tabIndex={preguntó ? -1 : 0}>{q}</button>)}
          </div>
          <form className="ab-ask" onSubmit={submit}>
            <label htmlFor="ab-q" className="ab-sr">Pregúntale o pídele algo a tu asistente</label>
            <input ref={inputRef} id="ab-q" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} placeholder="Pídeme lo que sea…" maxLength={1500} enterKeyHint="send" />
            <button type="submit" aria-label="Enviar" disabled={!text.trim() || pensando}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}

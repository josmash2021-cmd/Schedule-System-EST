import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { chaChing, preparar, sonidoActivo } from './sonido.js';
import { registrarSW, enPanelReal } from './push.js';
import './avisos.css';

/* Avisos de venta dentro del panel, como Shopify (dueño 2026-12-07: "el panel
   debe avisar con una notificación como Shopify cuando llegó una venta, y con
   sonido de dinero"). Cada 20 s pregunta por ventas nuevas (GET /x/s/avisos:
   pedidos de la página y de FB, y ventas de mostrador de otra persona del
   equipo). También recibe los avisos push que le pasa el service worker
   cuando el panel está a la vista. Cada venta sale UNA vez: tarjeta de vidrio
   oscuro como las notificaciones del iPhone ("Orden nueva #1012" y el precio a
   la derecha, pequeño y en blanco; dueño 2026-12-08), suena la caja
   registradora y se va sola (pasar el mouse la detiene; tocarla abre la orden).
   Con la pestaña escondida usa la notificación del sistema. */

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const DURA = 8000;
const VISTOS = 'est_avisos_vistos';

function leerVistos() {
  try { return new Set(JSON.parse(sessionStorage.getItem(VISTOS) || '[]')); } catch (_) { return new Set(); }
}

export default function AvisosVenta() {
  const navigate = useNavigate();
  const [lista, setLista] = useState([]); // { key, v, fase }
  const vistos = useRef(leerVistos());
  const desde = useRef(null);
  const timers = useRef({});

  // Los navegadores no dejan sonar nada hasta el primer toque: ahí se prepara el audio.
  useEffect(() => {
    const f = () => preparar();
    window.addEventListener('pointerdown', f, { once: true, capture: true });
    window.addEventListener('keydown', f, { once: true, capture: true });
    return () => { window.removeEventListener('pointerdown', f, true); window.removeEventListener('keydown', f, true); };
  }, []);

  const quitar = useCallback((key) => {
    clearTimeout(timers.current[key]);
    setLista((l) => l.map((a) => (a.key === key ? { ...a, fase: 'sale' } : a)));
    timers.current[key] = setTimeout(() => { setLista((l) => l.filter((a) => a.key !== key)); delete timers.current[key]; }, 480);
  }, []);
  const programar = useCallback((key, ms) => {
    clearTimeout(timers.current[key]);
    timers.current[key] = setTimeout(() => quitar(key), ms);
  }, [quitar]);

  const mostrar = useCallback((v) => {
    if (!v || !v.id || vistos.current.has(v.id)) return;
    vistos.current.add(v.id);
    try { sessionStorage.setItem(VISTOS, JSON.stringify([...vistos.current].slice(-80))); } catch (_) { /* nada */ }
    const linea = v.linea || [v.que, v.quien, v.canal].filter(Boolean).join(' · ') || v.texto || '';
    const titulo = v.titulo || 'Orden nueva';
    if (sonidoActivo()) chaChing();
    if (navigator.vibrate) { try { navigator.vibrate([60, 40, 60]); } catch (_) { /* nada */ } }
    // Pestaña escondida: además, la notificación del sistema (si dio permiso).
    if (document.visibilityState !== 'visible' && 'Notification' in window && Notification.permission === 'granted') {
      registrarSW().then((reg) => {
        const opc = { body: v.monto != null ? `${usd.format(v.monto)} · ${linea}` : linea, tag: v.id, icon: '/x/static/img/app-192.png' };
        if (reg) reg.showNotification(titulo, opc);
        else new Notification(titulo, opc); // eslint-disable-line no-new
      }).catch(() => {});
    }
    const key = v.id + '-' + Date.now();
    setLista((l) => [...l.slice(-3), { key, v: { ...v, linea, titulo }, fase: 'entra' }]);
    requestAnimationFrame(() => requestAnimationFrame(() => setLista((l) => l.map((a) => (a.key === key ? { ...a, fase: 'on' } : a)))));
    programar(key, DURA);
  }, [programar]);

  // Pregunta por ventas nuevas cada 20 s (30 s con la pestaña escondida).
  useEffect(() => {
    let vivo = true;
    let t = 0;
    const leer = async () => {
      try {
        const r = await api('/avisos' + (desde.current ? '?desde=' + encodeURIComponent(desde.current) : ''));
        if (r && r.ahora) {
          const primera = !desde.current;
          desde.current = r.ahora;
          if (!primera) (r.ventas || []).forEach(mostrar);
        }
      } catch (_) { /* sin red: lo intenta en la próxima */ }
      if (vivo) t = setTimeout(leer, document.hidden ? 30000 : 20000);
    };
    leer();
    return () => { vivo = false; clearTimeout(t); };
  }, [mostrar]);

  // Mensajes del service worker: un aviso push con el panel a la vista, o
  // "ir a la página" al tocar una notificación del sistema.
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !enPanelReal()) return undefined;
    registrarSW();
    const onMsg = (e) => {
      const d = e.data || {};
      if (d.tipo === 'est-venta') mostrar({ ...(d.datos || {}), id: (d.datos && d.datos.id) || 'push-' + Date.now() });
      if (d.tipo === 'est-ir' && d.ruta) navigate(d.ruta);
    };
    navigator.serviceWorker.addEventListener('message', onMsg);
    return () => navigator.serviceWorker.removeEventListener('message', onMsg);
  }, [mostrar, navigate]);

  // "Probar aviso" en Ajustes.
  useEffect(() => {
    const f = () => mostrar({ id: 'prueba-' + Date.now(), titulo: 'Orden nueva #1012', monto: 950.96, que: 'iPhone 15 Pro', quien: 'Laura Gómez', canal: 'Página web', ruta: '/ordenes' });
    window.addEventListener('est:aviso-prueba', f);
    return () => window.removeEventListener('est:aviso-prueba', f);
  }, [mostrar]);

  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);

  if (!lista.length) return null;
  return (
    <div className="av-pila" aria-live="polite">
      {lista.map(({ key, v, fase }) => (
        <div key={key} className={'av-card av-' + fase} role="status" tabIndex={0}
          onClick={() => { if (v.ruta) navigate(v.ruta); quitar(key); }}
          onKeyDown={(e) => { if (e.key === 'Enter') { if (v.ruta) navigate(v.ruta); quitar(key); } }}
          onMouseEnter={() => clearTimeout(timers.current[key])}
          onMouseLeave={() => fase !== 'sale' && programar(key, 3500)}>
          <img className="av-app" src="/x/static/img/app-192.png" alt="" aria-hidden="true" />
          <div className="av-txt">
            <div className="av-fila">
              <b className="av-tit">{v.titulo}</b>
              {v.monto != null && <span className="av-monto">{usd.format(v.monto)}</span>}
            </div>
            {v.linea && <span className="av-det">{v.linea}</span>}
          </div>
          <button type="button" className="av-x" aria-label="Cerrar aviso" onClick={(e) => { e.stopPropagation(); quitar(key); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" /></svg>
          </button>
        </div>
      ))}
    </div>
  );
}

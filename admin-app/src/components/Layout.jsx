import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { api, apiRoot } from '../api.js';
import './MenuTel.css';
import './MenuPC.css';
import Asistente from './asistente/Asistente.jsx';
import AvisosVenta from '../avisos/AvisosVenta.jsx';

/* Shell del panel: menú lateral agrupado por el día de trabajo (Taller,
   Tienda, Equipo) con numeritos de pendientes y botón "+ Nuevo" para crear
   lo más común en un clic. En teléfono/tableta (≤820px), como la app de
   Shopify (dueño 2026-12-07): barra flotante abajo (círculo "+", píldora
   de íconos con ☰ y círculo de En vivo) y el ☰ abre el menú negro de
   pantalla completa, que entra y sale animado (MenuTel.css). */

// Íconos de línea limpia, un solo color y sin cuadro de fondo:
// los mismos del Dashboard. Dibujados a mano (sin librerías).
function Ico({ children }) {
  return (
    <svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

const I = {
  vivo: <><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5.1 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.1-3.6-8.5s1.2-6.2 3.6-8.5z" /></>,
  dashboard: <><rect x="3.5" y="3.5" width="7" height="9" rx="2" /><rect x="13.5" y="3.5" width="7" height="5" rx="2" /><rect x="13.5" y="11.5" width="7" height="9" rx="2" /><rect x="3.5" y="15.5" width="7" height="5" rx="2" /></>,
  reparaciones: <><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3-3a6 6 0 0 1-7.9 7.9l-6.4 6.4a2.1 2.1 0 0 1-3-3l6.4-6.4a6 6 0 0 1 7.9-7.9z" /></>,
  citas: <><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M8 3v4M16 3v4M3.5 9.5h17" /><circle className="dot" cx="15.5" cy="15" r="1.6" /></>,
  ventas: <><circle cx="12" cy="12" r="9" /><path d="M14.8 9.4c-.5-.9-1.5-1.4-2.8-1.4-1.6 0-2.8.8-2.8 2s1.1 1.7 2.8 2 2.8.9 2.8 2.1-1.2 2-2.8 2c-1.3 0-2.4-.6-2.9-1.5" /><path d="M12 6.5V8M12 16v1.5" /></>,
  ordenes: <><path d="M5.2 8h13.6l1.2 11.2a1.6 1.6 0 0 1-1.6 1.8H5.6A1.6 1.6 0 0 1 4 19.2z" /><path d="M8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5" /></>,
  inventario: <><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /><path d="M4 7.5L12 12l8-4.5M12 12v9M8 5.3l8 4.5" /></>,
  facturas: <><path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z" /><path d="M14 3v5h5M8.5 13h7M8.5 16.5h4.5" /></>,
  clientes: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20v-1a5.5 5.5 0 0 1 11 0v1" /><path d="M16 4.7a3.5 3.5 0 0 1 0 6.6M17.5 13.8a5.5 5.5 0 0 1 4 5.2v1" /></>,
  tareas: <><rect x="3.5" y="3.5" width="17" height="17" rx="4" /><path d="M8 12.2l2.7 2.6L16 9.5" /></>,
  asistencia: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5V12l3 2" /></>,
  trabajadores: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5v-1A6.5 6.5 0 0 1 11 13h2a6.5 6.5 0 0 1 6.5 6.5v1" /></>,
  ajustes: <><circle cx="12" cy="12" r="3.2" /><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z" /></>,
  mas: <><circle cx="6.5" cy="12" r="1.2" className="dot" /><circle cx="12" cy="12" r="1.2" className="dot" /><circle cx="17.5" cy="12" r="1.2" className="dot" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
  cerrar: <><path d="M6 6l12 12M18 6L6 18" /></>,
  salir: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5M21 12H9" /></>,
};

// count: clave del contador de pendientes que lleva el ítem (ver useCounts).
const GRUPOS = [
  { label: null, items: [
    { to: '/', label: 'Dashboard', end: true, icon: I.dashboard },
    { to: '/en-vivo', label: 'En vivo', icon: I.vivo, count: 'vivo' },
  ] },
  { label: 'Taller', items: [
    { to: '/reparaciones', label: 'Reparaciones', icon: I.reparaciones, count: 'reparaciones' },
    { to: '/citas', label: 'Citas', icon: I.citas, count: 'citas' },
  ] },
  { label: 'Tienda', items: [
    { to: '/ventas', label: 'Ventas', icon: I.ventas },
    { to: '/ordenes', label: 'Órdenes', icon: I.ordenes, count: 'ordenes' },
    { to: '/inventario', label: 'Inventario', icon: I.inventario, count: 'inventario' },
    { to: '/facturas', label: 'Facturas', icon: I.facturas },
    { to: '/clientes', label: 'Clientes', icon: I.clientes },
  ] },
  { label: 'Equipo', items: [
    { to: '/tareas', label: 'Tareas', icon: I.tareas },
    { to: '/equipo', label: 'Asistencia', icon: I.asistencia },
    { to: '/trabajadores', label: 'Trabajadores', icon: I.trabajadores },
  ] },
];

// "+ Nuevo": cada página abre su formulario al llegar con ?nueva=1.
const NUEVO = [
  { to: '/ventas?nueva=1', label: 'Venta', icon: I.ventas },
  { to: '/facturas?nueva=1', label: 'Factura', icon: I.facturas },
  { to: '/reparaciones?nueva=1', label: 'Reparación', icon: I.reparaciones },
  { to: '/citas?nueva=1', label: 'Cita', icon: I.citas },
];

// Píldora de la barra de abajo en teléfono (lo más usado; el resto, en el ☰).
const BOTTOM = [
  { to: '/', label: 'Inicio', end: true, icon: I.dashboard },
  { to: '/reparaciones', label: 'Reparar', icon: I.reparaciones, count: 'reparaciones' },
  { to: '/ventas', label: 'Ventas', icon: I.ventas },
  { to: '/ordenes', label: 'Órdenes', icon: I.ordenes, count: 'ordenes' },
];

const TITLES = { '/': 'Dashboard', '/en-vivo': 'En vivo', '/trabajadores': 'Trabajadores', '/tareas': 'Tareas', '/equipo': 'Asistencia', '/reparaciones': 'Reparaciones', '/ventas': 'Ventas', '/facturas': 'Facturas', '/clientes': 'Clientes', '/ordenes': 'Órdenes', '/inventario': 'Inventario', '/citas': 'Citas', '/ajustes': 'Ajustes' };

const COUNT_TITLE = {
  reparaciones: (n) => `${n} para atender (piezas que llegaron o equipos listos para entregar)`,
  citas: (n) => `${n} cita${n === 1 ? '' : 's'} hoy`,
  ordenes: (n) => `${n} pedido${n === 1 ? '' : 's'} por enviar`,
  inventario: (n) => `${n} producto${n === 1 ? '' : 's'} agotado${n === 1 ? '' : 's'}`,
  vivo: (n) => `${n} persona${n === 1 ? '' : 's'} en tu página ahora mismo`,
};

function chicagoHoy() {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(new Date()).reduce((a, x) => { a[x.type] = x.value; return a; }, {});
  return `${p.year}-${p.month}-${p.day}`;
}

// Numeritos de pendientes del menú (mismos criterios que "Necesita atención"
// del Dashboard). Se recargan al cambiar de página (máx. cada 20 s) y cada
// minuto. Si una API falla, ese numerito simplemente no se muestra.
function useCounts(pathname) {
  const [counts, setCounts] = useState({});
  const last = useRef(0);
  const cargar = useCallback(() => {
    last.current = Date.now();
    const set = (k, v) => setCounts((c) => ({ ...c, [k]: v }));
    api('/repairs').then((d) => set('reparaciones', (d.tickets || []).filter((t) =>
      t.status === 'listo' || (t.ship_tag === 'Delivered' && ['recibido', 'diagnostico'].includes(t.status))).length)).catch(() => {});
    api('/orders').then((d) => set('ordenes', (d.orders || []).filter((o) => o.ship_status === 'pendiente').length)).catch(() => {});
    api('/inventory').then((d) => set('inventario', (d.items || []).filter((i) => (Number(i.stock) || 0) <= 0).length)).catch(() => {});
    api('/vivo').then((d) => set('vivo', (d.ahora || []).length)).catch(() => {});
    apiRoot('/api/appointments?date=' + chicagoHoy()).then((d) => set('citas', (d.citas || []).filter((c) =>
      !['atendida', 'cancelada'].includes(c.estado)).length)).catch(() => {});
  }, []);
  useEffect(() => {
    const id = setInterval(cargar, 60000);
    return () => clearInterval(id);
  }, [cargar]);
  useEffect(() => {
    if (Date.now() - last.current > 20000) cargar();
  }, [pathname, cargar]);
  return counts;
}

function Badge({ n, k }) {
  if (!n) return null;
  // "En vivo": el numerito lleva un punto que late (no es un pendiente).
  if (k === 'vivo') return <span className="nav-count nav-vivo" title={COUNT_TITLE.vivo(n)}><i aria-hidden="true" />{n > 99 ? '99+' : n}</span>;
  return <span className="nav-count" title={COUNT_TITLE[k] ? COUNT_TITLE[k](n) : undefined}>{n > 99 ? '99+' : n}</span>;
}

// Menú de pantalla completa del teléfono: entra (fundido + cada renglón sube
// uno tras otro) y sale igual de suave antes de quitarse.
function useMenuTel() {
  const [fase, setFase] = useState(null); // null | 'entra' | 'abierto' | 'sale'
  const t = useRef(0);
  const abrir = () => {
    clearTimeout(t.current);
    setFase('entra');
    requestAnimationFrame(() => requestAnimationFrame(() => setFase('abierto')));
  };
  const cerrar = () => {
    setFase((f) => (f ? 'sale' : f));
    clearTimeout(t.current);
    t.current = setTimeout(() => setFase(null), 360);
  };
  useEffect(() => () => clearTimeout(t.current), []);
  return { fase, abrir, cerrar };
}

export default function Layout({ children }) {
  const { logout } = useAuth();
  const [nuevo, setNuevo] = useState(false);
  const loc = useLocation();
  const navigate = useNavigate();
  const title = TITLES[loc.pathname] || 'Panel';
  const counts = useCounts(loc.pathname);
  const menu = useMenuTel();
  // El asistente hizo un cambio: la página que está abierta vuelve a leer sus datos.
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => {
    const f = () => setVuelta((v) => v + 1);
    window.addEventListener('est:recargar', f);
    return () => window.removeEventListener('est:recargar', f);
  }, []);
  const [menuNuevo, setMenuNuevo] = useState(false);
  const menuAbierto = menu.fase === 'entra' || menu.fase === 'abierto';
  const abrirMenu = (conNuevo) => { setMenuNuevo(!!conNuevo); menu.abrir(); };
  const cerrarMenu = () => { menu.cerrar(); };
  // Si la página cambia por otro lado (atrás del navegador), el menú se va suave.
  useEffect(() => { menu.cerrar(); }, [loc.pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  // Con el menú abierto la página de atrás no se mueve y Escape lo cierra.
  useEffect(() => {
    if (!menuAbierto) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') menu.cerrar(); };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [menuAbierto]); // eslint-disable-line react-hooks/exhaustive-deps
  const ir = (to) => { setNuevo(false); navigate(to); };
  const item = (n) => (
    <NavLink key={n.to} to={n.to} end={n.end} data-nav={n.to}
      className={({ isActive }) => 'nav-item' + (isActive ? ' active' : '')}>
      <Ico>{n.icon}</Ico><span className="nav-txt">{n.label}</span>
      {n.count && <Badge n={counts[n.count]} k={n.count} />}
    </NavLink>
  );

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <img className="brand-logo" src="/x/static/img/logo-cruise.png" alt="ElectronicST" />
          <div><strong>ElectronicST</strong><span>Panel de gestión</span></div>
        </div>

        <div className={'nuevo' + (nuevo ? ' nuevo-open' : '')}>
          <button type="button" className="nuevo-btn" onClick={() => setNuevo((v) => !v)} aria-expanded={nuevo}>
            <Ico>{I.plus}</Ico>Nuevo<span className="nuevo-caret" aria-hidden="true">▾</span>
          </button>
          {nuevo && (
            <div className="nuevo-menu">
              {NUEVO.map((n) => (
                <button key={n.to} type="button" className="nuevo-opt" onClick={() => ir(n.to)}>
                  <Ico>{n.icon}</Ico>{n.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <nav className="nav-scroll">
          {GRUPOS.map((g) => (
            <div key={g.label || 'inicio'} className="nav-group">
              {g.label && <div className="nav-label">{g.label}</div>}
              {g.items.map(item)}
            </div>
          ))}
        </nav>

        <div className="nav-sep" />
        {item({ to: '/ajustes', label: 'Ajustes', icon: I.ajustes })}
        <div className="pc-user">
          <span className="pc-av" aria-hidden="true">EST</span>
          <span className="pc-nom">ElectronicST</span>
          <button type="button" className="pc-salir" onClick={() => logout()} title="Cerrar sesión" aria-label="Salir">
            <Ico>{I.salir}</Ico>
          </button>
        </div>
      </aside>
      <div className="pc-marco" aria-hidden="true" />

      <div className="main">
        <div className="topbar">
          <h2>{title}</h2>
          <div className="spacer" />
          <div className="userchip">
            <button className="btn btn-ghost btn-sm" onClick={() => logout()} title="Cerrar sesión">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
                strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              Salir
            </button>
          </div>
        </div>
        <div className="content" key={vuelta}>{children}</div>
      </div>

      <Asistente menuAbierto={menuAbierto} />
      <AvisosVenta />
      <>
          {/* Teléfono, como la app de Shopify: círculo "+", píldora de íconos y En vivo. */}
          <nav className="sb-bar" aria-label="Accesos rápidos">
            <button type="button" className="sb-circ" onClick={() => abrirMenu(true)} aria-label="Crear nuevo"><Ico>{I.plus}</Ico></button>
            <div className="sb-pill">
              {BOTTOM.map((n) => (
                <NavLink key={n.to} to={n.to} end={n.end} aria-label={n.label} title={n.label} data-nav={n.to}
                  className={({ isActive }) => 'sb-it' + (isActive && !menuAbierto ? ' on' : '')}>
                  <Ico>{n.icon}</Ico>{n.count && <Badge n={counts[n.count]} k={n.count} />}
                </NavLink>
              ))}
              <button type="button" data-guide="nav-more" className={'sb-it' + (menuAbierto ? ' on' : '')} onClick={() => (menuAbierto ? cerrarMenu() : abrirMenu(false))}
                aria-label="Menú" aria-expanded={menuAbierto}><Ico>{I.menu}</Ico></button>
            </div>
            <NavLink to="/en-vivo" aria-label="En vivo" title="En vivo"
              className={({ isActive }) => 'sb-circ sb-vivo' + (isActive ? ' on' : '')}>
              <Ico>{I.vivo}</Ico>{counts.vivo > 0 && <i className="sb-vivo-n">{counts.vivo > 99 ? '99+' : counts.vivo}</i>}
            </NavLink>
          </nav>

          {menu.fase && (
            <div className={'sm ' + menu.fase} role="dialog" aria-modal="true" aria-label="Menú">
              <nav className="sm-lista">
                {(() => {
                  let i = 0;
                  return GRUPOS.map((g) => (
                    <div key={g.label || 'inicio'} className="sm-grupo">
                      {g.label && <div className="sm-lbl" style={{ '--i': i++ }}>{g.label}<span aria-hidden="true">›</span></div>}
                      {g.items.map((n) => (
                        <NavLink key={n.to} to={n.to} end={n.end} onClick={cerrarMenu} style={{ '--i': i++ }} data-nav={n.to}
                          className={({ isActive }) => 'sm-it' + (isActive ? ' on' : '')}>
                          <Ico>{n.icon}</Ico><span>{n.label}</span>{n.count && <Badge n={counts[n.count]} k={n.count} />}
                        </NavLink>
                      ))}
                    </div>
                  ));
                })()}
                <button type="button" className="sm-it sm-salir" style={{ '--i': 14 }} onClick={() => { cerrarMenu(); logout(); }}>
                  <Ico>{I.salir}</Ico><span>Salir</span>
                </button>
              </nav>
              <div className={'sm-nuevo' + (menuNuevo ? ' abierto' : '')} aria-hidden={!menuNuevo}>
                {NUEVO.map((n, k) => (
                  <button key={n.to} type="button" className="sm-nv" style={{ '--k': k }} tabIndex={menuNuevo ? 0 : -1}
                    onClick={() => { cerrarMenu(); navigate(n.to); }}>
                    <Ico>{n.icon}</Ico>{n.label}
                  </button>
                ))}
              </div>
              <div className="sm-pie">
                <NavLink to="/ajustes" className="sm-circ" onClick={cerrarMenu} aria-label="Ajustes" data-nav="/ajustes"><Ico>{I.ajustes}</Ico></NavLink>
                <button type="button" className={'sm-quick' + (menuNuevo ? ' on' : '')} onClick={() => setMenuNuevo((v) => !v)} aria-expanded={menuNuevo}>
                  <Ico>{I.plus}</Ico>Nuevo
                </button>
                <button type="button" className="sm-circ" onClick={cerrarMenu} aria-label="Cerrar menú"><Ico>{I.cerrar}</Ico></button>
              </div>
            </div>
          )}
      </>
    </div>
  );
}

// Avisos push del panel (notificación del sistema aunque el panel esté cerrado).
// El service worker está en /x/sw-avisos.js (admin-app/public/sw-avisos.js).
// Solo en el panel de verdad (/x/<slug>); en las pruebas locales (/x/static/)
// no se registra nada.
import { api } from '../api.js';

export const enPanelReal = () => {
  const p = location.pathname;
  return p.startsWith('/x/') && !p.startsWith('/x/static');
};
export const soportaPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const esIPhone = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
export const instalada = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

let registro = null;
export async function registrarSW() {
  if (!('serviceWorker' in navigator) || !enPanelReal()) return null;
  if (registro) return registro;
  try {
    registro = await navigator.serviceWorker.register('/x/sw-avisos.js', { scope: '/x/' });
    return registro;
  } catch (_) {
    return null;
  }
}

export async function estado() {
  if (!soportaPush() || !enPanelReal()) return { soportado: false, activo: false, permiso: 'default' };
  const reg = await registrarSW();
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  return { soportado: !!reg, activo: !!sub, permiso: Notification.permission };
}

const aBytes = (b64) => {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4));
  return Uint8Array.from(s, (ch) => ch.charCodeAt(0));
};
function nombreAparato() {
  const ua = navigator.userAgent;
  const so = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Otro';
  const nav = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '';
  return [so, nav].filter(Boolean).join(' · ');
}

/** Pide permiso y suscribe este aparato. Lanza un Error con el motivo en español si no se puede. */
export async function activar() {
  if (!soportaPush()) {
    if (esIPhone() && !instalada()) throw new Error('En iPhone primero agrega el panel a tu pantalla de inicio (Safari → Compartir → "Agregar a inicio") y ábrelo desde ese ícono.');
    throw new Error('Este navegador no permite avisos.');
  }
  const reg = await registrarSW();
  if (!reg) throw new Error('No se pudo preparar los avisos en este navegador.');
  const permiso = await Notification.requestPermission();
  if (permiso !== 'granted') throw new Error('No se dio permiso para los avisos. Puedes darlo en los ajustes del navegador (Notificaciones).');
  const { clave } = await api('/avisos/push/clave');
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(clave) });
  await api('/avisos/push/suscribir', { method: 'POST', body: { suscripcion: sub.toJSON(), aparato: nombreAparato() } });
  return true;
}

export async function desactivar() {
  const reg = await registrarSW();
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  if (sub) {
    try { await api('/avisos/push/quitar', { method: 'POST', body: { endpoint: sub.endpoint } }); } catch (_) { /* igual se quita aquí */ }
    await sub.unsubscribe();
  }
}

export const probar = () => api('/avisos/push/probar', { method: 'POST' });

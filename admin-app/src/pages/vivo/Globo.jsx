import { useEffect, useRef, useState } from 'react';
import { PASO, LAT_MAX, FILAS, BITS } from './tierra.js';

/* Globo de puntitos de la página "En vivo" (como el de Shopify), dibujado a
   mano en <canvas> — el panel no usa librerías de mapas.

   - La tierra son ~6,000 puntitos de una malla hexagonal (tierra.js, sale
     de Natural Earth con admin-app/scripts/generar-tierra.py).
   - Proyección ortográfica: se ve la mitad del mundo como una esfera.
   - Marcas: visitantes de ahora (dorado, con un anillo que late), compras de
     hoy y tu tienda. De la tienda sale un ARCO dorado a cada compra; cada
     tanto lo recorre un cometa de luz. Las luces se suman (modo "lighter")
     para que brillen sobre el negro.
   - VENTA NUEVA (llega con la página abierta) — "lluvia de chispas", opción
     5 del dueño (2026-12-06): la cámara se acomoda sola para ver tienda y
     ciudad juntas, el cometa viaja por el arco soltando una lluvia de
     chispas doradas y al llegar estalla en polvo dorado que cae, titila y se
     apaga; la marca aparece con un rebote y la cámara vuelve a donde estaba.
   - Se gira arrastrando (con inercia), se acerca con la rueda o con + / −;
     "Centrar" vuelve a los visitantes. Si nadie lo toca, se mece despacio.
     Si lo tocas mientras la cámara se mueve sola, se detiene y te lo deja.
   - `foco` lo hace volar a una ciudad y `resaltado` ilumina una marca.
   - margenIzq: pixeles tapados por tarjetas a la izquierda; el globo se
     centra en lo que queda libre.
   - Con prefers-reduced-motion: sin giro de entrada, latido, vaivén, cámara,
     cometas ni chispas (las ventas nuevas solo aparecen). */

const RAD = Math.PI / 180;
const ORO = '200,162,75';
const LUZ = '255,236,190';
const INICIO = { lon: -90, lat: 33 };     // EE. UU. al centro
const ZOOM_MIN = 0.85;
const ZOOM_MAX = 5;
const REPOSO_MS = 7000;                   // sin tocarlo 7 s → se mece
const VIAJE_MS = 1600;                    // lo que tarda el cometa de la tienda a la venta nueva
const LLEGADA_MS = 2600;                  // estallido de chispas (la cámara espera y luego vuelve)
const MAX_CHISPAS = 420;

// Colores del globo (negro, puntitos grises y dorado del logo).
const T = {
  halo: [`rgba(${ORO},0.22)`, `rgba(${ORO},0.07)`, `rgba(${ORO},0)`],
  esfera: ['#25252b', '#131317', '#0a0a0c'], borde: 'rgba(255,255,255,0.07)',
  tonos: ['rgba(150,150,160,0.26)', 'rgba(165,165,175,0.42)', 'rgba(182,182,192,0.6)', 'rgba(200,200,208,0.8)'],
  filo: '#0b0b0e', compra: '#ffffff', compraHalo: 'rgba(255,255,255,0.12)', texto: '#ffffff', textoBorde: '#0b0b0e',
};

// La malla de tierra se arma una sola vez.
let MALLA = null;
function malla() {
  if (MALLA) return MALLA;
  const bytes = Uint8Array.from(atob(BITS), (c) => c.charCodeAt(0));
  const sinLat = []; const cosLat = []; const lon = [];
  let k = 0;
  FILAS.forEach((n, i) => {
    const la = (-LAT_MAX + i * PASO) * RAD;
    const dlon = 360 / n;
    for (let j = 0; j < n; j += 1, k += 1) {
      if (!(bytes[k >> 3] & (1 << (k & 7)))) continue;
      sinLat.push(Math.sin(la)); cosLat.push(Math.cos(la));
      lon.push((-180 + (j + (i % 2 ? 0.5 : 0)) * dlon) * RAD);
    }
  });
  MALLA = { n: lon.length, sinLat: Float32Array.from(sinLat), cosLat: Float32Array.from(cosLat), lon: Float32Array.from(lon) };
  return MALLA;
}

const quieto = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const suave = (t) => 1 - Math.pow(1 - t, 3);
const suaveIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
// Rebote suave al final (como un resorte).
const rebote = (t) => { const c1 = 1.70158; const c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const lim = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
// Diferencia de longitudes en (-180, 180].
const difLon = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;
// Vector unitario de una lat/lon (y de vuelta).
const vec = (lat, lon) => { const a = lat * RAD; const o = lon * RAD; return [Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)]; };
const latLon = (P) => { const r = Math.hypot(P[0], P[1], P[2]) || 1; return { lat: Math.asin(P[2] / r) / RAD, lon: Math.atan2(P[1], P[0]) / RAD }; };

// Puntos de un arco de la tienda a una compra: gran círculo que se levanta
// sobre la esfera (más alto cuanto más lejos).
function puntosArco(a, b, n = 72) {
  const A = vec(a.lat, a.lon); const B = vec(b.lat, b.lon);
  const ang = Math.acos(lim(A[0] * B[0] + A[1] * B[1] + A[2] * B[2], -1, 1));
  if (ang < 1e-3) return [];
  const alto = Math.min(0.38, 0.08 + ang * 0.45);
  const out = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const s1 = Math.sin((1 - t) * ang) / Math.sin(ang); const s2 = Math.sin(t * ang) / Math.sin(ang);
    const r = 1 + alto * Math.sin(Math.PI * t);
    out.push([(A[0] * s1 + B[0] * s2) * r, (A[1] * s1 + B[1] * s2) * r, (A[2] * s1 + B[2] * s2) * r]);
  }
  return out;
}

export default function Globo({ marcas = [], centro = null, tienda = null, foco = null, resaltado = null, margenIzq = 0 }) {
  const caja = useRef(null);
  const lienzo = useRef(null);
  const st = useRef(null);
  const [tip, setTip] = useState(null);
  const [lleno, setLleno] = useState(false);

  if (!st.current) {
    const sinMov = quieto();
    // En el teléfono arranca más cerca para que EE. UU. llene el globo.
    const z0 = typeof window !== 'undefined' && window.innerWidth < 600 ? 1.3 : 1;
    const ahora = performance.now();
    st.current = {
      rot: sinMov ? { ...INICIO } : { lon: INICIO.lon + 75, lat: INICIO.lat - 12 },
      zoom: sinMov ? z0 : z0 * 0.9,
      z0,
      meta: sinMov ? null : { de: { lon: INICIO.lon + 75, lat: INICIO.lat - 12, zoom: z0 * 0.9 }, a: { ...INICIO, zoom: z0 }, t0: ahora + 150, ms: 2400, io: true },
      volver: null,          // { lon, lat, zoom, at } la cámara regresa tras una venta
      vel: { lon: 0, lat: 0 },
      arrastre: null,
      marcas: new Map(),     // id → { ...marca, a (aparición 0..1), fuera }
      chispas: [],           // partículas de luz (en pixeles de la pantalla)
      t0: ahora,
      tocado: ahora,         // última vez que alguien lo movió
      reposo: null,          // { lon, t } desde cuándo se mece
      w: 0, h: 0, dpr: 1,
      sinMov, margenIzq, tienda, resaltado, cargo: false,
    };
  }
  Object.assign(st.current, { margenIzq, tienda, resaltado });

  // Venta nueva: la cámara encuadra tienda y ciudad juntas, un poco más
  // cerca, y después vuelve a donde estaba (si nadie la tocó).
  const encuadrar = (x) => {
    const s = st.current;
    if (s.arrastre) return;
    const ahora = performance.now();
    const A = vec(s.tienda.lat, s.tienda.lon); const B = vec(x.lat, x.lon);
    const medio = latLon([A[0] + B[0], A[1] + B[1], A[2] + B[2]]);
    s.vel = { lon: 0, lat: 0 }; s.reposo = null;
    s.volver = { lon: s.rot.lon, lat: s.rot.lat, zoom: s.zoom, at: ahora + VIAJE_MS + LLEGADA_MS };
    s.meta = {
      de: { ...s.rot, zoom: s.zoom },
      a: { lon: medio.lon, lat: lim(medio.lat, -40, 60), zoom: Math.min(ZOOM_MAX, Math.max(s.zoom, s.z0) * 1.15) },
      t0: ahora, ms: 1400, io: true,
    };
  };

  // Las marcas nuevas entran (a: 0 → 1); las que ya no vienen salen (→ 0).
  useEffect(() => {
    const s = st.current; const m = s.marcas;
    // Lo que ya estaba al abrir la página entra normal; lo que llega después
    // (una venta nueva) hace su "estreno": cometa con chispas + estallido.
    const primera = !s.cargo;
    if (marcas.length) s.cargo = true;
    const vivas = new Set();
    for (const x of marcas) {
      if (!Number.isFinite(x.lat) || !Number.isFinite(x.lon)) continue;
      vivas.add(x.id);
      const prev = m.get(x.id);
      const estreno = prev ? prev.estreno : !primera && x.tipo === 'compra' && !s.sinMov && !!s.tienda;
      m.set(x.id, {
        ...x, a: prev ? prev.a : 0, fuera: false, nace: prev ? prev.nace : performance.now(),
        estreno, arco: prev ? prev.arco : null, estallo: prev ? prev.estallo : false,
      });
      if (!prev && estreno) encuadrar(x);
    }
    for (const [id, x] of m) if (!vivas.has(id)) x.fuera = true;
  }, [marcas]); // eslint-disable-line react-hooks/exhaustive-deps

  // Volar a una ciudad (al tocar a alguien en la lista).
  useEffect(() => {
    if (!foco || !Number.isFinite(foco.lat)) return;
    const s = st.current;
    s.vel = { lon: 0, lat: 0 }; s.reposo = null; s.volver = null; s.tocado = performance.now();
    s.meta = {
      de: { ...s.rot, zoom: s.zoom },
      a: { lon: foco.lon, lat: lim(foco.lat, -40, 60), zoom: Math.max(s.zoom, s.z0 * 1.5) },
      t0: performance.now(), ms: s.sinMov ? 1 : 1100, io: true,
    };
    setTip(null);
  }, [foco]);

  // Tamaño del lienzo (nítido en pantallas retina).
  useEffect(() => {
    const el = caja.current; const cv = lienzo.current;
    const ajustar = () => {
      const r = el.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      Object.assign(st.current, { w: r.width, h: r.height, dpr });
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    };
    ajustar();
    const ro = new ResizeObserver(ajustar);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Pantalla completa (si el navegador la tiene).
  useEffect(() => {
    const f = () => setLleno(document.fullscreenElement === caja.current);
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  }, []);

  // Bucle de dibujo.
  useEffect(() => {
    const cv = lienzo.current;
    const ctx = cv.getContext('2d');
    const M = malla();
    let raf = 0;
    let ultimo = performance.now();

    function cuadro(ahora) {
      raf = requestAnimationFrame(cuadro);
      if (document.hidden) return;
      const s = st.current;
      const dt = Math.min(64, ahora - ultimo); ultimo = ahora;
      if (!s.w || !s.h) return;

      // Cámara: giro animado (entrada / Centrar / foco / venta), regreso tras
      // una venta, inercia tras soltar, o vaivén en reposo.
      if (!s.meta && s.volver && ahora >= s.volver.at && !s.arrastre) {
        s.meta = { de: { ...s.rot, zoom: s.zoom }, a: { lon: s.volver.lon, lat: s.volver.lat, zoom: s.volver.zoom }, t0: ahora, ms: 1700, io: true };
        s.volver = null;
      }
      if (s.meta) {
        const t = lim((ahora - s.meta.t0) / s.meta.ms);
        const e = s.meta.io ? suaveIO(t) : suave(t);
        s.rot.lon = s.meta.de.lon + difLon(s.meta.a.lon, s.meta.de.lon) * e;
        s.rot.lat = s.meta.de.lat + (s.meta.a.lat - s.meta.de.lat) * e;
        if (s.meta.a.zoom != null) s.zoom = s.meta.de.zoom + (s.meta.a.zoom - s.meta.de.zoom) * e;
        if (t >= 1) { s.meta = null; s.tocado = ahora; }
        s.reposo = null;
      } else if (!s.arrastre && (Math.abs(s.vel.lon) > 0.001 || Math.abs(s.vel.lat) > 0.001)) {
        s.rot.lon -= s.vel.lon * dt; s.rot.lat = lim(s.rot.lat + s.vel.lat * dt, -60, 75);
        const f = Math.pow(0.92, dt / 16); s.vel.lon *= f; s.vel.lat *= f;
        s.tocado = ahora; s.reposo = null;
      } else if (!s.arrastre && !s.sinMov && !s.volver && ahora - s.tocado > REPOSO_MS) {
        // Vaivén lento alrededor de donde quedó (no se lleva a EE. UU. lejos).
        if (!s.reposo) s.reposo = { lon: s.rot.lon, t: ahora };
        const k = (ahora - s.reposo.t) / 1000;
        s.rot.lon = s.reposo.lon + 9 * Math.sin(k * 0.16) * Math.min(1, k / 4);
      }

      const { w, h, dpr } = s;
      const libre = Math.max(200, w - s.margenIzq);
      const R = Math.min(libre, h) * 0.44 * s.zoom;
      const cx = s.margenIzq + libre / 2; const cy = h / 2;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, w, h);

      // Entrada: todo aparece con fundido.
      const entrada = s.sinMov ? 1 : Math.min(1, (ahora - s.t0) / 900);
      ctx.globalAlpha = entrada;

      // Halo y esfera.
      const halo = ctx.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.24);
      halo.addColorStop(0, T.halo[0]); halo.addColorStop(0.35, T.halo[1]); halo.addColorStop(1, T.halo[2]);
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.24, 0, Math.PI * 2); ctx.fill();
      const esfera = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
      esfera.addColorStop(0, T.esfera[0]); esfera.addColorStop(0.6, T.esfera[1]); esfera.addColorStop(1, T.esfera[2]);
      ctx.fillStyle = esfera;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = T.borde; ctx.lineWidth = 1; ctx.stroke();

      // Rotación actual (para proyectar).
      const l0 = s.rot.lon * RAD; const p0 = s.rot.lat * RAD;
      const sp0 = Math.sin(p0); const cp0 = Math.cos(p0); const sl0 = Math.sin(l0); const cl0 = Math.cos(l0);
      // Proyecta un punto 3D (x, y, z del mundo) → pantalla + profundidad.
      const proy = (P) => {
        const xr = -P[0] * sl0 + P[1] * cl0;                         // este
        const dx = P[0] * cl0 + P[1] * sl0;                           // hacia el meridiano central
        const zr = sp0 * P[2] + cp0 * dx;                             // hacia quien mira
        const yr = cp0 * P[2] - sp0 * dx;                             // norte
        return [cx + R * xr, cy - R * yr, zr, xr * xr + yr * yr];
      };
      const vis = (q) => q[2] > 0 || q[3] > 1;                       // de frente, o por fuera del borde

      // Puntitos de tierra, en 4 tonos según qué tan de frente quedan.
      // Al acercar, los puntitos crecen solo hasta 3 px (se ven como malla, no como bolitas).
      const rPunto = Math.max(0.7, Math.min(3, R * PASO * RAD * 0.3));
      const capas = [[], [], [], []];
      for (let i = 0; i < M.n; i += 1) {
        const dl = M.lon[i] - l0;
        const cdl = Math.cos(dl);
        const z = sp0 * M.sinLat[i] + cp0 * M.cosLat[i] * cdl;
        if (z <= 0.02) continue;
        const x = M.cosLat[i] * Math.sin(dl);
        const y = cp0 * M.sinLat[i] - sp0 * M.cosLat[i] * cdl;
        capas[z > 0.75 ? 3 : z > 0.5 ? 2 : z > 0.25 ? 1 : 0].push(cx + R * x, cy - R * y, rPunto * (0.55 + 0.45 * z));
      }
      capas.forEach((c, k) => {
        ctx.fillStyle = T.tonos[k];
        ctx.beginPath();
        for (let i = 0; i < c.length; i += 3) { ctx.moveTo(c[i] + c[i + 2], c[i + 1]); ctx.arc(c[i], c[i + 1], c[i + 2], 0, Math.PI * 2); }
        ctx.fill();
      });

      const seg = (ahora - s.t0) / 1000;

      // Marcas: aparición/salida.
      for (const [id, m] of s.marcas) {
        m.a += ((m.fuera ? 0 : 1) - m.a) * Math.min(1, dt / 160);
        if (m.fuera && m.a < 0.02) s.marcas.delete(id);
      }

      // Cometa: estela que se afina y se apaga hacia atrás + cabeza brillante.
      // Devuelve dónde quedó la cabeza (para soltar chispas desde ahí).
      const cometa = (pp, cab, largo, alfa, grosor) => {
        const ini = Math.max(0, cab - largo);
        for (let i = Math.floor(ini); i < Math.min(pp.length - 1, Math.ceil(cab)); i += 1) {
          const a = pp[i]; const b = pp[i + 1];
          if (!vis(a) || !vis(b)) continue;
          const f = lim((i + 1 - ini) / Math.max(1, cab - ini));
          ctx.strokeStyle = `rgba(${LUZ},${Math.pow(f, 1.6) * alfa})`;
          ctx.lineWidth = 0.6 + f * grosor;
          ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        }
        const i0 = Math.min(pp.length - 1, Math.floor(cab)); const i1 = Math.min(pp.length - 1, i0 + 1); const fr = cab - i0;
        const q = [pp[i0][0] + (pp[i1][0] - pp[i0][0]) * fr, pp[i0][1] + (pp[i1][1] - pp[i0][1]) * fr, vis(pp[i0])];
        if (q[2]) {
          const g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], 7 + grosor * 4);
          g.addColorStop(0, `rgba(255,248,225,${alfa})`); g.addColorStop(0.35, `rgba(${ORO},${alfa * 0.55})`); g.addColorStop(1, `rgba(${ORO},0)`);
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q[0], q[1], 7 + grosor * 4, 0, Math.PI * 2); ctx.fill();
        }
        return q;
      };
      // Chispas: nacen en (x, y) y se van con su velocidad, se frenan y caen un poco.
      const chispa = (x, y, vx, vy, vida, r, caer) => {
        if (s.chispas.length < MAX_CHISPAS) s.chispas.push({ x, y, vx, vy, vida, edad: 0, r, caer, blanca: Math.random() < 0.35, fase: Math.random() * 6 });
      };

      // Arcos dorados de la tienda a cada compra (las luces se suman).
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      if (s.tienda) {
        for (const m of s.marcas.values()) {
          if (m.tipo !== 'compra') continue;
          if (!m.arco) m.arco = puntosArco(s.tienda, m);
          const pts = m.arco; if (!pts.length) continue;
          const n = pts.length - 1;
          const pp = pts.map(proy);
          const viaje = m.estreno ? lim((ahora - m.nace) / VIAJE_MS) : lim((ahora - m.nace) / 1400);
          const hasta = (m.estreno ? suaveIO(viaje) : suave(viaje)) * n;
          // El arco en sí: fino y tenue (ya recorrido).
          ctx.lineWidth = 1.3;
          for (let i = 0; i < Math.floor(hasta); i += 1) {
            const a = pp[i]; const b = pp[i + 1];
            if (!vis(a) || !vis(b)) continue;
            ctx.strokeStyle = `rgba(${ORO},${0.34 * m.a * entrada})`;
            ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
          }
          if (s.sinMov) continue;
          if (viaje < 1) {
            if (m.estreno) {
              // Venta nueva: el cometa va soltando una lluvia de chispas que caen detrás.
              const q = cometa(pp, hasta, n * 0.22, entrada, 2.6);
              if (q[2]) {
                for (let k = 0; k < Math.round(dt / 4); k += 1) {
                  const a = Math.random() * Math.PI * 2; const v = 20 + Math.random() * 70;
                  chispa(q[0], q[1], Math.cos(a) * v, Math.sin(a) * v - 15, 700 + Math.random() * 700, 1 + Math.random() * 1.8, 70);
                }
              }
            } else cometa(pp, hasta, n * 0.25, 0.8 * entrada, 2);
          } else {
            // Ya llegó: cada tanto la recorre un cometa chico.
            const f = ((seg + (m.semilla || 0)) % 3.4) / 3.4;
            if (f < 0.75) cometa(pp, suaveIO(f / 0.75) * n, n * 0.22, 0.75 * m.a * entrada, 1.8);
          }
        }
      }

      // Llegada de una venta nueva: estalla en polvo dorado + destello suave.
      for (const m of s.marcas.values()) {
        if (m.tipo !== 'compra' || !m.estreno) continue;
        const t = ahora - m.nace - VIAJE_MS;
        if (t < 0 || t > 900) continue;
        const q = proy(vec(m.lat, m.lon));
        if (q[2] <= 0) continue;
        if (!m.estallo) {
          m.estallo = true;
          for (let k = 0; k < 170; k += 1) {
            const a = Math.random() * Math.PI * 2; const v = 60 + Math.pow(Math.random(), 0.55) * 320;
            chispa(q[0], q[1], Math.cos(a) * v, Math.sin(a) * v * 0.85 - 40, 1000 + Math.random() * 1300, 1.2 + Math.random() * 2.2, 60);
          }
        }
        const rr = 10 + suave(t / 900) * 46;
        const g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], rr);
        g.addColorStop(0, `rgba(${LUZ},${0.7 * (1 - t / 900)})`); g.addColorStop(1, `rgba(${ORO},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q[0], q[1], rr, 0, Math.PI * 2); ctx.fill();
      }

      // Chispas: se mueven, se frenan, caen un poco, titilan y se apagan.
      if (s.chispas.length) {
        const fr = Math.pow(0.9, dt / 16);
        let k = 0;
        for (const c of s.chispas) {
          c.edad += dt;
          if (c.edad >= c.vida) continue;
          c.vx *= fr; c.vy = c.vy * fr + c.caer * (dt / 1000);
          c.x += c.vx * (dt / 1000); c.y += c.vy * (dt / 1000);
          const vida = 1 - c.edad / c.vida;
          const tit = 0.75 + 0.25 * Math.sin(c.fase + c.edad / 55);
          ctx.fillStyle = c.blanca ? `rgba(255,248,230,${Math.pow(vida, 1.2) * tit})` : `rgba(232,196,112,${Math.pow(vida, 1.2) * tit})`;
          ctx.beginPath(); ctx.arc(c.x, c.y, c.r * (0.5 + 0.5 * vida), 0, Math.PI * 2); ctx.fill();
          s.chispas[k] = c; k += 1;
        }
        s.chispas.length = k;
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = entrada;

      // Posición de cada marca (y de la tienda).
      const visibles = [];
      s.tiendaPos = null;
      const lista = [...s.marcas.values()];
      if (s.tienda) lista.push({ id: '__tienda', tipo: 'tienda', lat: s.tienda.lat, lon: s.tienda.lon, a: 1, titulo: 'Tu tienda', detalle: s.tienda.detalle || '' });
      for (const m of lista) {
        const [px, py, z] = proy(vec(m.lat, m.lon));
        if (z <= 0) { m.vis = 0; continue; }
        const vi = Math.min(1, z * 5) * m.a * entrada;
        visibles.push({ m, px, py, vis: vi });
      }
      // Tienda y compras debajo; visitantes encima; la resaltada al final.
      const orden = (x) => (x.m.id === s.resaltado ? 3 : x.m.tipo === 'visita' ? 2 : x.m.tipo === 'compra' ? 1 : 0);
      visibles.sort((a, b) => orden(a) - orden(b));
      for (const { m, px, py, vis: vi } of visibles) {
        ctx.globalAlpha = vi;
        const luz = m.id === s.resaltado;
        if (m.tipo === 'tienda') {
          // Rombo dorado con anillo: tu tienda.
          ctx.strokeStyle = `rgba(${ORO},0.5)`; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(px, py, 11, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = `rgb(${ORO})`;
          ctx.beginPath(); ctx.moveTo(px, py - 6.5); ctx.lineTo(px + 6.5, py); ctx.lineTo(px, py + 6.5); ctx.lineTo(px - 6.5, py); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = T.filo; ctx.lineWidth = 1.4; ctx.stroke();
        } else if (m.tipo === 'compra') {
          let esc = 1;
          if (m.estreno) {
            const t = ahora - m.nace - VIAJE_MS;
            if (t < 0) { m.vis = 0; continue; }                  // todavía viaja el cometa
            esc = t < 700 ? rebote(t / 700) : 1;                    // aparece con un rebote suave
          }
          ctx.save(); ctx.translate(px, py); ctx.scale(esc, esc); ctx.translate(-px, -py);
          ctx.fillStyle = T.compraHalo;
          ctx.beginPath(); ctx.arc(px, py, 11, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = T.compra;
          ctx.beginPath(); ctx.arc(px, py, 5.2, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = `rgb(${ORO})`; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(px, py, 7.4, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        } else {
          if (!s.sinMov) {
            // Anillo que late (cada marca a su ritmo para que no laten juntas).
            const fase = ((seg + (m.semilla || 0)) % 2.2) / 2.2;
            ctx.strokeStyle = `rgba(${ORO},${(1 - fase) * 0.75})`;
            ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.arc(px, py, 6 + suave(fase) * (luz ? 30 : 18), 0, Math.PI * 2); ctx.stroke();
          }
          ctx.fillStyle = `rgba(${ORO},${luz ? 0.35 : 0.22})`;
          ctx.beginPath(); ctx.arc(px, py, luz ? 14 : 9.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = `rgb(${ORO})`;
          ctx.beginPath(); ctx.arc(px, py, (luz ? 7 : 5.4) * (0.6 + 0.4 * m.a), 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = luz ? '#ffffff' : T.filo; ctx.lineWidth = luz ? 2.2 : 1.5; ctx.stroke();
        }
        if (m.n > 1) {
          // Cuántas personas hay en esa ciudad (con borde para leerse).
          ctx.font = '600 12px Inter, system-ui, sans-serif';
          ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
          ctx.strokeStyle = T.textoBorde; ctx.lineWidth = 3.5;
          ctx.strokeText(String(m.n), px + 11, py - 11);
          ctx.fillStyle = T.texto;
          ctx.fillText(String(m.n), px + 11, py - 11);
        }
        m.px = px; m.py = py; m.vis = vi;
        if (m.tipo === 'tienda') s.tiendaPos = m;
      }
      ctx.globalAlpha = 1;
    }
    raf = requestAnimationFrame(cuadro);
    return () => cancelAnimationFrame(raf);
  }, []);

  // ---- Interacción ----
  const marcaCerca = (x, y) => {
    let mejor = null; let dist = 18;
    const todas = [...st.current.marcas.values()];
    if (st.current.tiendaPos) todas.push(st.current.tiendaPos);
    for (const m of todas) {
      if (!m.vis || m.vis < 0.3 || m.fuera) continue;
      const d = Math.hypot(m.px - x, m.py - y);
      if (d < dist) { dist = d; mejor = m; }
    }
    return mejor;
  };
  const punto = (e) => {
    const r = caja.current.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const radioAhora = () => { const s = st.current; return Math.min(Math.max(200, s.w - s.margenIzq), s.h) * 0.44 * s.zoom; };
  const abajo = (e) => {
    if (e.button !== 0) return;
    const s = st.current;
    s.meta = null; s.volver = null; s.vel = { lon: 0, lat: 0 }; s.reposo = null;
    s.arrastre = { ...punto(e), t: performance.now(), movio: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const mover = (e) => {
    const s = st.current; const p = punto(e);
    if (s.arrastre) {
      const R = radioAhora();
      const dx = p.x - s.arrastre.x; const dy = p.y - s.arrastre.y;
      if (Math.abs(dx) + Math.abs(dy) > 2) s.arrastre.movio = true;
      const now = performance.now(); const dt = Math.max(1, now - s.arrastre.t);
      const dLon = (dx / R) / RAD; const dLat = (dy / R) / RAD;
      s.rot.lon -= dLon;
      s.rot.lat = lim(s.rot.lat + dLat, -60, 75);
      s.vel = { lon: dLon / dt, lat: dLat / dt };
      s.tocado = now;
      Object.assign(s.arrastre, p, { t: now });
      if (tip) setTip(null);
      return;
    }
    if (e.pointerType === 'mouse') {
      const m = marcaCerca(p.x, p.y);
      setTip(m ? { x: m.px, y: m.py, m } : null);
    }
  };
  const arriba = (e) => {
    const s = st.current; const a = s.arrastre;
    s.arrastre = null; s.tocado = performance.now();
    if (a && performance.now() - a.t > 80) s.vel = { lon: 0, lat: 0 };
    if (a && !a.movio) {
      const p = punto(e);
      const m = marcaCerca(p.x, p.y);
      setTip(m ? { x: m.px, y: m.py, m } : null);
    }
  };
  const zoomA = (z) => {
    const s = st.current;
    const a = lim(z, ZOOM_MIN, ZOOM_MAX);
    s.volver = null;
    s.meta = { de: { ...s.rot, zoom: s.zoom }, a: { ...s.rot, zoom: a }, t0: performance.now(), ms: 520, io: true };
    setTip(null);
  };
  useEffect(() => {
    const el = caja.current;
    const rueda = (e) => {
      e.preventDefault();
      const s = st.current;
      s.meta = null; s.volver = null; s.reposo = null; s.tocado = performance.now();
      s.zoom = lim(s.zoom * Math.exp(-e.deltaY * 0.0015), ZOOM_MIN, ZOOM_MAX);
      setTip(null);
    };
    el.addEventListener('wheel', rueda, { passive: false });
    return () => el.removeEventListener('wheel', rueda);
  }, []);
  const centrar = () => {
    const s = st.current;
    const a = centro && Number.isFinite(centro.lat) ? { lon: centro.lon, lat: lim(centro.lat, -40, 60) } : INICIO;
    s.vel = { lon: 0, lat: 0 }; s.volver = null;
    s.meta = { de: { ...s.rot, zoom: s.zoom }, a: { ...a, zoom: s.z0 }, t0: performance.now(), ms: s.sinMov ? 1 : 1000, io: true };
    setTip(null);
  };
  const pantalla = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else caja.current.requestFullscreen?.().catch(() => {});
  };
  const puedeLleno = typeof document !== 'undefined' && !!document.fullscreenEnabled;

  return (
    <div ref={caja} className={'viv-globo' + (lleno ? ' lleno' : '')}>
      <canvas ref={lienzo} className="viv-lienzo" aria-label="Globo con los visitantes de ahora, las compras de hoy y tu tienda"
        role="img" onPointerDown={abajo} onPointerMove={mover} onPointerUp={arriba} onPointerCancel={arriba}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse' && !st.current.arrastre) setTip(null); }} />

      {tip && (
        <div className="viv-tip" style={{ left: tip.x, top: tip.y }}>
          <div className="viv-tip-t">{tip.m.titulo}</div>
          {tip.m.detalle && <div className="viv-tip-d">{tip.m.detalle}</div>}
        </div>
      )}

      <div className="viv-g-btns">
        <button type="button" className="viv-g-btn" onClick={centrar} title="Centrar en los visitantes" aria-label="Centrar">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2.2" className="dot" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" /></svg>
        </button>
        {puedeLleno && (
          <button type="button" className="viv-g-btn" onClick={pantalla} title={lleno ? 'Salir de pantalla completa' : 'Pantalla completa'} aria-label="Pantalla completa">
            {lleno
              ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3.5V9H3.5M15 3.5V9h5.5M9 20.5V15H3.5M15 20.5V15h5.5" /></svg>
              : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 9V3.5H9M20.5 9V3.5H15M3.5 15v5.5H9M20.5 15v5.5H15" /></svg>}
          </button>
        )}
      </div>
      <div className="viv-g-zoom">
        <button type="button" className="viv-g-btn" onClick={() => zoomA(st.current.zoom * 1.5)} aria-label="Acercar">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </button>
        <button type="button" className="viv-g-btn" onClick={() => zoomA(st.current.zoom / 1.5)} aria-label="Alejar">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg>
        </button>
      </div>
      <div className="viv-g-ley" aria-hidden="true">
        <span><i className="viv-ley-vis" />Visitantes ahora</span>
        <span><i className="viv-ley-com" />Compras de hoy</span>
        {tienda && <span><i className="viv-ley-tie" />Tu tienda</span>}
      </div>
    </div>
  );
}

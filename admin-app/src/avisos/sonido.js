// Sonido de "dinero" para los avisos de venta (dueño 2026-12-07: "con sonido de
// dinero", como Shopify). Hecho aquí con Web Audio (no es el de Shopify): el
// cajón de la caja registradora (dos golpecitos), la campanita "ching" y unas
// monedas. Los navegadores no dejan sonar nada hasta que la persona toca la
// página una vez: `preparar()` se llama en el primer toque o tecla.
const CLAVE = 'est_avisos_sonido';
let ctx = null;

export function sonidoActivo() {
  try { return localStorage.getItem(CLAVE) !== 'no'; } catch (_) { return true; }
}
export function ponerSonido(si) {
  try { localStorage.setItem(CLAVE, si ? 'si' : 'no'); } catch (_) { /* nada */ }
}

export function preparar() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
export const audioListo = () => !!ctx && ctx.state === 'running';

export function chaChing(volumen = 0.85) {
  const c = preparar();
  if (!c) return;
  const t0 = c.currentTime + 0.03;
  const salida = c.createGain();
  salida.gain.value = volumen;
  // Un poco de compresión: que suene lleno pero sin saturar en el teléfono.
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4;
  salida.connect(comp); comp.connect(c.destination);

  // 1) El cajón: dos golpecitos metálicos (ruido filtrado) y un golpe grave.
  const golpe = (t, dur, frec, q, g) => {
    const n = Math.max(1, Math.floor(c.sampleRate * dur));
    const b = c.createBuffer(1, n, c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
    const s = c.createBufferSource(); s.buffer = b;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = frec; f.Q.value = q;
    const gn = c.createGain(); gn.gain.value = g;
    s.connect(f); f.connect(gn); gn.connect(salida);
    s.start(t);
  };
  golpe(t0, 0.045, 2600, 1.4, 0.9);
  golpe(t0 + 0.075, 0.07, 1700, 1.1, 0.85);
  const bajo = c.createOscillator(); bajo.type = 'sine';
  bajo.frequency.setValueAtTime(150, t0 + 0.07);
  bajo.frequency.exponentialRampToValueAtTime(55, t0 + 0.24);
  const gb = c.createGain();
  gb.gain.setValueAtTime(0.0001, t0 + 0.07);
  gb.gain.exponentialRampToValueAtTime(0.45, t0 + 0.085);
  gb.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
  bajo.connect(gb); gb.connect(salida);
  bajo.start(t0 + 0.07); bajo.stop(t0 + 0.32);

  // 2) "Ching": campanita con parciales inarmónicos (como una campana real), dos golpes.
  const campana = (t, base, g) => {
    [[1, 1], [2.76, 0.5], [5.4, 0.22], [8.93, 0.1]].forEach(([r, a]) => {
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = base * r;
      const gn = c.createGain();
      const cola = 1.5 / Math.sqrt(r);
      gn.gain.setValueAtTime(0.0001, t);
      gn.gain.exponentialRampToValueAtTime(g * a, t + 0.004);
      gn.gain.exponentialRampToValueAtTime(0.0001, t + cola);
      o.connect(gn); gn.connect(salida);
      o.start(t); o.stop(t + cola + 0.05);
    });
  };
  campana(t0 + 0.17, 1568, 0.32); // sol
  campana(t0 + 0.25, 2093, 0.28); // do, más agudo: "ching"

  // 3) Monedas: puntitos agudos que caen uno tras otro.
  for (let i = 0; i < 7; i += 1) {
    const t = t0 + 0.34 + i * 0.05 + Math.random() * 0.025;
    const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = 3600 + Math.random() * 2600;
    const gn = c.createGain();
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(0.06 * (1 - i / 9), t + 0.003);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(gn); gn.connect(salida);
    o.start(t); o.stop(t + 0.12);
  }
}

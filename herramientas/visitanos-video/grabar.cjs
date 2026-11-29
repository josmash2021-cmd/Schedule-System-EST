// Video a 60 cuadros por segundo de anim.html: cada cuadro se pinta con
// window.__pintar(t), se espera a que el mapa termine de dibujar y se toma la foto.
// Uso: node video.cjs <nombre> <ancho> <alto> <dpr> <tel 0|1> <segundos> [desde_cuadro hasta_cuadro]
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const DIR = __dirname;
const HTML = fs.readFileSync(path.join(DIR, 'anim.html'), 'utf8');
const SITIO = 'https://www.electronicservicetechnology.com';
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const [nombre, w, h, dpr, tel, seg, desde, hasta] = process.argv.slice(2);
const FPS = 60;

(async () => {
  const salida = path.join(DIR, 'cuadros', nombre);
  fs.mkdirSync(salida, { recursive: true });
  const b = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const ctx = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr, isMobile: tel === '1', hasTouch: tel === '1', locale: process.env.IDIOMA || 'en-US' });
  await ctx.route(SITIO + '/__anim/**', (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: HTML }));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('  error:', e.message));
  await p.goto(SITIO + '/__anim/anim.html' + (process.env.QS ? '?' + process.env.QS : ''));
  await p.waitForFunction(() => window.__listo === true, null, { timeout: 90000 });
  await p.waitForTimeout(1500);
  const total = Math.round(+seg * FPS);
  const i0 = desde ? +desde : 0, i1 = hasta ? +hasta : total;
  const t0 = Date.now();
  for (let i = i0; i < i1; i++) {
    await p.evaluate((t) => new Promise((res) => {
      const m = window.__map; let hecho = false;
      const fin = () => { if (!hecho) { hecho = true; requestAnimationFrame(() => requestAnimationFrame(res)); } };
      window.__pintar(t);
      m.once('idle', fin); m.triggerRepaint(); setTimeout(fin, 5000);
    }), (i * 1000) / FPS);
    await p.screenshot({ path: path.join(salida, 'f' + String(i).padStart(5, '0') + '.png') });
    if (i % 60 === 0) console.log('cuadro', i, '/', total, ((Date.now() - t0) / 1000).toFixed(0) + ' s');
  }
  await b.close();
  if (!desde && !process.env.SIN_VIDEO) {
    const mp4 = path.join(DIR, nombre + '.mp4');
    execFileSync(FFMPEG, ['-y', '-framerate', String(FPS), '-i', path.join(salida, 'f%05d.png'),
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '21', '-preset', 'slow', '-movflags', '+faststart', mp4], { stdio: 'ignore' });
    console.log('video', mp4, Math.round(fs.statSync(mp4).size / 1024) + ' KB');
  }
})();

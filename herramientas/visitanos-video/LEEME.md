# Videos del mapa de "Visítanos" (portada)

El mapa de la sección "Visítanos" de `index.html` es un **video grabado**, no un
mapa en vivo: el mapa 3D de Mapbox trababa la página (ver MEMORIA.md §3). Aquí
están las herramientas para volver a grabarlo si cambia la dirección o el diseño.

- `anim.html`: el mapa de Mapbox (Standard, noche a color) con la animación
  (la cámara baja, cae el punto, sube la luz, aparece la dirección, ondas y
  chispas). Todo depende del tiempo `t` (`window.__pintar(t)`), así se graba
  cuadro por cuadro a 60 fps sin importar qué tan rápido dibuje la computadora.
  `?solo=pc` / `?solo=tel` = solo el mapa, con la tienda en el lugar exacto del
  sitio (computadora: x = 1190 de 1920; teléfono: mapa de 390×380).
- `grabar.cjs`: abre `anim.html` con Chrome (Playwright) **bajo el dominio del
  sitio** (para que la llave pública de Mapbox funcione) y guarda los cuadros.

## Cómo regrabar

```bash
# En una carpeta aparte: npm i playwright   (usa el Chrome instalado)
QS=solo=pc  SIN_VIDEO=1 node grabar.cjs sitio-pc  1920 720 1 0 11
QS=solo=tel SIN_VIDEO=1 node grabar.cjs sitio-tel 390  380 2 1 11
```

Luego, con ffmpeg (en `cuadros/<nombre>/`):

```bash
# Entrada: cuadros 0–299 (5 s). Ciclo: 300–659 (6 s; su primer cuadro = el último de la entrada).
ffmpeg -framerate 60 -start_number 0   -i f%05d.png -frames:v 300 -c:v libx264 -pix_fmt yuv420p -crf 24 -preset slow -movflags +faststart -an visitanos-entrada-pc.mp4
ffmpeg -framerate 60 -start_number 300 -i f%05d.png -frames:v 360 -c:v libx264 -pix_fmt yuv420p -crf 25 -preset slow -movflags +faststart -an visitanos-bucle-pc.mp4
```

Van a `assets/video/`; las imágenes `inicio-*.jpg` (cuadro 0) y `final-*.jpg`
(cuadro 300) van a `assets/img/visitanos/`. El ciclo encaja sin salto porque
las ondas (3 s), las chispas (2 s) y la luz (3 s) repiten exacto en 6 s.
Después: `node server/scripts/copy-frontend.js`.

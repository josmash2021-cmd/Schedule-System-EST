# MEMORIA DEL PROYECTO — Schedule-System-EST (ElectronicST)

> Auditoría creada el 2026-07-18, actualizada el 2026-07-24. Memoria de trabajo
> NO genérica: describe lo que existe HOY en el código, con ubicaciones exactas.
> Actualizarla cuando cambie estructura, flujos o configuración.

---

## 1. El negocio (datos duros hardcodeados)

- **Nombre:** ElectronicST (Electronic Service Technology) — tienda de productos
  Apple (MacBook/iPhone) + servicio técnico, sitio 100% en español.
- **Dirección:** 3659 Lorna Rd Suite 157, Hoover, AL 35216.
- **Teléfono:** (205) 573-7840 → `tel:+12055737840`.
- **Horario:** Lunes a Sábado, 10:00 a.m. – 3:00 p.m. Domingos cerrado.
  Slots de 30 min. Zona horaria del negocio: `America/Chicago`.
- Estos datos están repetidos en: `index.html`, `productos.html`,
  `solicitud-servicio.html`, `server/notifications.js` (STORE_ADDRESS/STORE_PHONE),
  `netlify/functions/_lib/config.mjs`. No hay una fuente única.

## 2. Stack y despliegue (¡ambigüedad importante!)

- **Frontend:** HTML/CSS/JS estático, sin frameworks, sin bundler, sin tests,
  sin CI. Fuente Inter (Google Fonts).
- **Backend activo (producción):** Express + PostgreSQL (Railway). A partir del
  2026-07-19 el mismo backend Express sirve también el frontend estático desde
  `server/public/`, por lo que `schedule-system-est-production.up.railway.app`
  es ahora la URL única del sitio completo. El frontend sigue llamando a rutas
  relativas `/api/...`.
- **`server/public/`:** copia del frontend (HTML, assets, QR, logo) generada por
  `server/scripts/copy-frontend.js` y commiteada en el repo para que Railway la
  incluya en el deploy. El build script detecta si los archivos fuente no están
  disponibles (por ejemplo, en el contenedor de Railway) y conserva `public/`
  sin destruirlo.
- **Stack actual (2026-07-22, decisión del dueño): Vercel + Railway.**
  Vercel sirve el frontend estático (dominio personalizado) y proxifica
  `/api/*`, `/bot-qr*` y `/voz/*` → Railway (ver `vercel.json`). Railway
  corre el servidor Express (API, citas, bots de WhatsApp e Instagram,
  `/bot-qr`, `/voz/`). Se intentó migrar todo a Railway pero el DNS de
  Vercel no soltó la raíz (registro ALIAS por defecto imborrable), así
  que se restauró `vercel.json` y el dominio queda conectado al proyecto
  de Vercel. `netlify.toml` quedó obsoleto; `netlify/functions/` sigue
  siendo código alternativo no activo.
  **Los archivos HTML están en inglés** (`products.html`,
  `book-appointment.html`, `cart.html`, `terms.html`, `privacy.html`).
  Si se agregan/renombran rutas, hay que actualizar `server/index.js`
  y `copy-frontend.js`.
  `qr-cita.png` apuntaba a la URL vieja de Vercel; el QR debería
  regenerarse/apuntar a `https://electronicservicetechnology.com/book-appointment`
  si se usa material impreso.
- Hay dos `package.json` (raíz vacía; `server/` con express, pg, jsonwebtoken,
  twilio, cors, dotenv).

## 3. Mapa del frontend

### `index.html` — landing oscura estilo Apple (usa `assets/site-v3.css`)
Hero a pantalla completa con parallax (`data-parallax="0.28"`), entrada
escalonada (`.h-in-1..4`), sin indicador de scroll (`.scroll-cue` eliminado).
**Fondo del hero = video (2026-11-27):** `assets/video/hero-home.mp4` (el
video que dio el dueño — 5 s, 1440×546, fondo negro puro; venía en AV1, que
muchos iPhone no reproducen, así que se convirtió a H.264 sin audio con
`ffmpeg-static` de `server/node_modules`, con fundido a negro de 0.4 s al
inicio y al final). `<video autoplay muted playsinline>` SIN `loop` y sin
poster (entra desde negro): **se reproduce UNA sola vez** y se queda en el
último cuadro (decisión final del dueño, 2026-11-27; antes fue loop y luego
"cada 10 s" con espera en negro — ambas descartadas: "que no se quede oscuro").
Por eso el MP4 (`?v=2` en el src) lleva fundido desde negro SOLO al inicio; el
final no se funde. `play()` no hace nada si `v.ended`. `hero-home-still.jpg`
(menos movimiento) es ese mismo último cuadro.
**Orden del inicio (2026-11-27, pedido del dueño):** el título ya NO va
encima de la laptop (sobre la pantalla blanca del último cuadro no se leía):
`.hero-content` lleva en fila h1 → `.hero-media` (el video) → `.sub` →
`.hero-ctas`. El video es más ancho que el texto con
`margin-left: calc(50% - var(--hero-video-w) / 2)`; `--hero-video-w` (en
`.hero`) = `min(100vw, max(560px, (100svh - 470px) * 2.637))` para que título +
video + descripción + botones quepan en la pantalla (2.637 = 1440/546), y
`145vw` en teléfono (≤720px) para que la laptop ocupe casi todo el ancho;
`aspect-ratio: 1440/546` le reserva el alto. La `.sub` sube un 10 % del alto
del video sobre su orilla de abajo (teclado oscuro). Ya no hay parallax en el
video (`data-parallax` quitado); el fundido al bajar de `site.js` mueve todo
`.hero-content`, video incluido. **Secuencia:** un script al inicio de la
sección pone `.hero-espera` (antes de pintar, sin parpadeo) y
`.hero-espera .h-in { animation: none; opacity: 0 }`; el script del final la
quita cuando al video le faltan 0.7 s (`timeupdate`), en `ended`/`error`, a
los 3.5 s si no arrancó (bajo consumo, red lenta) y siempre a los 6 s; al
quitarla corren las entradas `heroUp` escalonadas (título → descripción →
botones). Con `prefers-reduced-motion` no se esconde nada y queda la imagen
fija. `.hero-media` lleva `background-color:#000` porque sin él asoma el
fondo de `body::before`; si el teléfono bloquea el autoplay arranca al primer
toque y se pausa fuera de pantalla. La foto anterior (`hero-macbook.jpg`)
sigue en el repo pero ya no se usa.
**Fondo negro puro en la portada (2026-11-27):** `<body class="fondo-negro">`
solo en `index.html` quita la seda (`body::before`) y el resplandor gris
difuminado de los capítulos (`.chapter-figure .glow`). Las demás páginas
siguen con la seda; para ponerlo en todo el sitio basta agregar la clase al
`<body>` de cada página.
**Quitado a pedido del dueño (2026-11-27):** la sección "laptop que se abre
al bajar" (`#lapShow`, laptop CSS 3D + "Original. Verificada. Tuya." +
cajita "Desde $150") — estuvo publicada en f566a74, se borró completa
(HTML, CSS, script y `laptop-pantalla-1..4.jpg`); recuperable de ese commit.
También se quitó la capa oscura del hero (`.hero::after`): el video va sin
oscurecer y el texto se lee por su `text-shadow` (más fuerte en `.sub`).
No reintroducir ninguna de las dos sin pedirlo.
**Reseñas de Google (2026-11-27):** el dueño eligió la opción 3 de la página
de muestra: reseñas de Google en vez de "Verified by Trustpilot" (la etiqueta
no se podía sostener: las 15 reseñas estaban escritas a mano en el HTML desde
julio, sin origen comprobado). Ahora viven en `assets/resenas-datos.js` y las
pinta `assets/resenas.js` en la franja del inicio y en `/reviews`
(`reviews.html`, ruta en `server/index.js` y en `copy-frontend.js`). El botón
"Ver todas las reseñas" lleva a esa página del sitio, NO al perfil de Google
(decisión del dueño); el perfil solo se abre desde "Déjanos tu reseña en
Google", que se esconde sin `googleUrl` (site-v3 no trae `[hidden]`, por eso
`.res-dejar [hidden]`). Iniciales sin círculo, solo texto dorado (decisión del
dueño). Al cargar reseñas reales: texto tal cual, nombre como en Google y sus
estrellas reales (4 se ve con una apagada y cuenta en el promedio).
**Franja del inicio sin tira gigante (fix 2026-11-27):** la primera versión
duplicaba la lista (30 tarjetas, una tira de ~10 000 px deslizándose) con fotos
de producto de ~1200×1400 a 46 px, y el dueño la veía **en negro** en su
teléfono (en Chrome y WebKit de escritorio sí salía: es la memoria de capas del
iPhone, con el mapa 3D y el video en la misma página). Ahora cada tarjeta va en
una `.res-pieza` de **ancho fijo** (340 / 300 px), todas en la misma celda de
la grilla `.res-franja`, y cada una se mueve sola con `resGiro` desfasada `--i`
piezas (keyframes escritas por `resenas.js` con la distancia exacta: `var()`
dentro de `@keyframes` falla en Safari viejos). Sin ancho fijo Safari calcula
mal el ancho de la pieza (780 px) y el giro deja huecos. Menos de 10 reseñas →
se repite la lista. Con `prefers-reduced-motion` la franja pasa a fila que se
desliza con el dedo (sin eso las piezas quedarían encimadas). Las fotos de
producto de las reseñas son **miniaturas de 144 px** en
`assets/img/resenas/productos/<clave>.jpg` (no la foto grande del catálogo) y
en la franja cargan sin `lazy`. `.testimonials-track` normal sigue para la tira
fija de `macbook-air-13.html`.
Cada reseña lleva **un retrato fotográfico real de stock** de Unsplash,
guardado como JPG de 256×256 en `assets/img/resenas/` (40 px redondo; `alt` y
`title` dicen que es una foto ilustrativa y no el cliente; sin foto quedan
iniciales) y **un producto del catálogo** (foto + nombre, enlaza a su página;
en la franja con `tabindex="-1"` porque es `aria-hidden`). El dueño pidió
fotos reales y autorizó asignar los productos de la misma página a las 15
reseñas antiguas. **No son fotos de los clientes ni compras verificadas**.
Las 15 reseñas conservan `fuente: ""` → sin la palabra "Google" en la tarjeta,
títulos "Reseñas" (no "Reseñas en Google") y resumen "Promedio de N reseñas".
Al llegar reseñas reales hay que sustituir textos, retratos y productos por los
datos comprobados. La etiqueta "Google" solo se pone en reseñas copiadas del
perfil real (`fuente: "google"`); el resumen dice "en Google" solo si todas lo
son.
**Visor interactivo del capítulo Laptops (2026-11-27):** el bloque
`.chapter-figure-feature` reemplaza la foto `macbook-pro.jpg` y los badges de
M3 Pro/batería por `#featureViewer` (7 opciones, imágenes, selector Space
Black/Silver, flechas, cierre/reapertura y gestos móviles). CSS/JS compartidos:
`assets/product-viewer.css` y `assets/product-viewer.js`; medios en
`assets/img/product-viewer/` y `assets/video/product-viewer/` (versiones large
y small). **Empieza sin ninguna opción abierta** (pedido del dueño
2026-11-27): estado `INICIO = 'inicio'` en el JS, figura `data-media="inicio"`
con la foto CLARA `hero.avif` / `hero-small.avif` (la foto 2 que eligió el
dueño; NO usar el oscuro `display-poster`); flecha ↑ deshabilitada ahí, ↓ abre
la primera opción; cerrar con la X y reabrir vuelve a ese inicio. Cada vez que
se abre Display o Touch su video arranca desde 0 y se reproduce UNA vez; al
terminar se queda en el ÚLTIMO cuadro (no se resetea a 0 ni reaparece el
poster: "no se deben repetir"). Tocar el video ya terminado no lo repite; solo
el botón Play lo vuelve a reproducir a mano. Con `prefers-reduced-motion` no hay reproducción
automática, pero el usuario puede iniciarla manualmente. La capa
`.closed-state picture/img` lleva `pointer-events:none` para que no intercepte
el botón de reapertura. `preview/macbook-pro/` es una preview local que usa los
mismos CSS/JS/assets y no se copia a `server/public/`.
Gradiente superior reforzado (`assets/site-v3.css:194`) para oscurecer también
la zona justo debajo del menú (`rgba(0,0,0,.85)` → `.25` → `.55` → `#000`),
marquee infinito, 2 "capítulos" (MacBook desde
$1,099 / iPhone desde $799) con glow de color, 4 valores, y panel de reserva
final (`.cta-banner`): fondo transparente para mostrar la seda de la página;
luz blanca animada (`@keyframes ctaLight` en `::before`) y campo de puntos
(`::after`) por encima. `.cta-card` de vidrio más translúcido
(`backdrop-filter: blur(18px)`) con botones + QR de citas (`qr-cita.png`).
Sección **"Visítanos"** (`#visitanos`, 2026-11-29) — reemplazó a "Dónde
operamos" (MapLibre + Carto, con Alabama/Sur de Florida, flechita y leyenda;
ese código y sus notas se borraron). El dueño eligió el **diseño B**: mapa de Mapbox
en vivo a lo ancho (noche a color, 3D, gira) con una tarjeta oscura encima. Archivos: `assets/cobertura.css|js` (prefijo `cb-`).
- **Historia del mapa (todo el 2026-11-29) y por qué quedó así:**
  1) Mapbox en vivo con el estilo **Standard** (luces, sombras, modelos 3D) →
  el dueño: "se queda pegada la página". Medido con tarjeta de video real
  (Intel Iris Plus): al armarse congelaba ~2.6 s y girando iba a 15–19
  cuadros/s con el procesador al 100 %. 2) Se cambió a **video grabado** del
  mapa → fluido, pero el dueño: "se ve pixelado", "quiero que gire" y "que
  aparezca cuando llega, no precargado". 3) **Quedó: Mapbox en vivo con el
  estilo clásico `dark-v11`** recoloreado de noche + edificios 3D sencillos
  (`fill-extrusion` sobre `composite/building`), sin luces ni sombras: armado
  ~0.25–0.5 s (mientras el mapa aún es invisible) y girando ~54–58 cuadros/s
  sin tareas largas. NO volver al estilo Standard en la portada.
- **Colores (`colorear()` en cobertura.js, ~4 ms):** fondo `#1b2134`, agua
  `#173452`, parques `#1f3d2d`, calles `#434d72`/`#5d6892`/autopistas
  `#7f8bb8`, bordes `#141927`, edificios `#2c3453`; se ocultan las etiquetas de
  negocios (`poi`), transporte y aeropuertos.
- **Cuándo aparece:** el archivo de Mapbox (JS+CSS) se baja en un rato libre a
  1200 px de la sección; el MAPA se crea solo cuando el 60 % de `#cbMapa` está
  a la vista y aparece con un fundido (`.cb-mapa-listo`) al primer `idle`.
- **Animación:** la cámara baja de zoom 13.2 a 16 (15.4 en teléfono) e inclina
  a 60° en 3 s, **cuadro por cuadro** (`bajar()` + `enLaBajada(x)`: zoom e
  inclinación con la curva suave; el giro con una curva que empieza quieta y
  termina girando a 4°/s) mientras las animaciones CSS (`.cb-anim`) hacen caer
  el punto, subir la luz y aparecer la dirección; al terminar sigue el giro
  lento **en el mismo sentido y sin pausa** (bearing bajando 4°/s), redibujando
  el mapa a 30 por segundo (la página sigue a 60). Fuera de pantalla
  (`.cb-fuera`) se pausa el giro y las animaciones; al volver sigue donde iba.
  Reducir movimiento: se crea ya en la vista final, quieto (`.cb-quieto`), sin giro.
- **Arreglado 2026-12-01 (dueño: "cuando se está acomodando la cámara se
  ralentiza o se pone un segundo lento"):** antes la bajada era un `easeTo` que
  frenaba hasta parar y el giro arrancaba de cero (1.5 s) hacia el lado
  contrario: ~1–2 s de cámara casi quieta. Medido en el sitio real con Intel
  Iris Plus. Queda pendiente un trabón de ~0.2–0.5 s a la mitad de la bajada
  (zoom ~15, inclinación ~45°): llegan de golpe las teselas de cerca y los
  edificios 3D (`cb-edificios`, minzoom 14). Probado: visitar el camino de la
  bajada mientras el mapa es invisible lo quita, pero el mapa aparecía 1.7 s
  más tarde y traba la página mientras se prepara (no se publicó).
- **Medir el mapa:** las teselas de Mapbox solo cargan desde el dominio (la
  llave está limitada: desde 127.0.0.1 dan 403). Se mide en el sitio real con
  Chrome por CDP, cambiando solo en ese Chrome `assets/cobertura.js` por la
  versión local (Fetch.fulfillRequest, como las "local overrides"); con la
  emulación de teléfono de CDP el mapa no carga: usar una ventana angosta.
- **Bug arreglado 2026-11-30 (dueño: "en teléfono cuando se sigue scroleando
  como que se detiene la cámara"):** al hacer scroll en el teléfono la barra
  de direcciones se esconde/aparece → `resize` de solo ALTO → el handler hacía
  `mapa.jumpTo({padding})`, y `jumpTo` llama `stop()`: la bajada quedaba a
  medias (zoom 13.6, inclinación 11°) y empezaba a girar desde ahí, con salto
  de ángulo. Ahora: el handler ignora cambios de solo alto, no toca la cámara
  mientras baja (`margenPendiente`), `bajar()` retoma si algo la interrumpe
  y el giro arranca desde `mapa.getBearing()`. Prueba: `pw/mapa-scroll.cjs`
  (cambia el alto de la ventana a mitad de la bajada). Cualquier `jumpTo`/
  `setPadding`/`easeTo` nuevo durante la bajada la interrumpe igual.
- OJO: Mapbox GL JS 3.9.4 **ignora la opción `pixelRatio`** (siempre usa el
  `devicePixelRatio` de la pantalla): en Retina dibuja a 2x, se ve nítido.
- Si Mapbox no carga: `.cb-sin-mapa` + la foto `assets/img/visitanos/
  final-{pc,tel}.jpg` (se descarga solo en ese caso).
- La tarjeta no usa `backdrop-filter` (difuminar el mapa que gira es caro).
- **Tarjeta (bilingüe con `data-en`, inglés por defecto):** "Visítanos ·
  Estamos en Hoover.", dirección, horario Lun–Sáb 10 a.m.–3 p.m. con
  **abierto/cerrado en vivo** (hora de America/Chicago, `#cbEstado`), el
  número **(385) 461-2042 "Solo mensajes"** (`sms:`; pedido del dueño — el
  resto del sitio sigue con el (205) 573-7840 hasta que diga), "Envío a todo
  EE. UU. o recoge gratis", botones **Cómo llegar** (Apple Maps en
  iPhone/iPad, Google Maps en lo demás) y **Agenda tu visita**. Sin
  `backdrop-filter` (caro). Ya NO menciona el sur de Florida (pendiente de que
  el dueño confirme si atiende allá).
- **Marca de la tienda (el dueño rechazó la burbuja con logo y la píldora con
  el nombre):** ondas doradas en el piso, un punto, una **luz dorada** que sube
  con chispas y la **dirección arriba** de la luz en texto suelto, sin cuadro
  (marcadores HTML de Mapbox con animaciones CSS; no poner `position` en
  `.cb-ondas`/`.cb-faro`).
Footer con datos de la tienda.

### `productos.html` — catálogo (misma hoja oscura)
Hoy el catálogo tiene **1 solo producto** hardcodeado: MacBook Air 13"
(desde $150 hasta $250 según condición, `data-cat="macos"`, link a
`/macbook-air-13`). Filtros con píldora animada (`site.js`, genéricos por
`data-cat`): Todos / MacOS / **Windows** / Tablet / iPhone — la categoría
"Windows" reemplazó a "iOS" el 2026-07-20; las categorías sin productos
simplemente muestran el grid vacío. Cada tarjeta lleva a
`/solicitud-servicio`.
**Filtro predeterminado MacOS (2026-09-04):** el catálogo abre con MacOS
seleccionado (las tarjetas de otras categorías traen `hidden` +
`.hide` en el HTML para que no parpadeen antes del JS; `site.js` aplica el
filtro inicial sin animación). La píldora blanca se recoloca con
`document.fonts.ready` y `window load` — sin eso medía los botones con la
fuente de respaldo y quedaba más ancha/corrida que el botón activo.
**Badges de estado sin caja (2026-09-04):** "Vendido/Sold"
(`.card-badge-sold`, texto ROJO a la izquierda) y "Queda 1 / 1 Left"
(`.card-badge-hot`, texto dorado a la derecha) ya no son píldoras: solo
texto con sombra sobre la foto (petición del dueño). "Disponible/Available"
conserva su píldora oscura. Los mismos textos los escribe `stock-sync.js`
según el stock del panel. **MacBook Neo 2026 marcada como vendida**
(tarjeta del catálogo + página de detalle: badge sold, botón deshabilitado,
nota "vendido"); ojo: si en el panel el SKU `macbook-neo-2026` (invId 38)
sigue con stock ≥1, `stock-sync.js` la volverá a mostrar como "Queda 1" —
poner el stock en 0 en Inventario.

### `macbook-air-13.html` — página del producto (misma hoja oscura)
Detalle (foto + info + precio), sección "Componentes" con 4 tarjetas
(Processor i5 / Memory 8GB / Storage 256GB / Graphics HD 6000), cada una
con icono SVG propio en caja redondeada (`.component-icon`, 2026-07-20) y
entrada escalonada (`transition-delay` por `:nth-child` sobre el reveal
individual de cada tarjeta; el hover resetea el delay). Galería de 2
fotos, carrusel de reseñas (marquee infinito) y CTA de cita.
En las acciones del producto: botón "Agendar visita" + **"Agregar al
carrito"** (`#addToCart` con `data-id/name/desc/price/cond/img`; reemplazó al
botón "Llamar" el 2026-07-20 — el "Llamar" del banner CTA sigue).
Selector de condición (2026-07-20): 3 opciones **Bueno $150 / Muy bueno
$200 / Excelente $250** (`.condition-option`, radio group) — al elegir,
el precio grande (`#priceAmount`) y la nota (`#priceNote`) se actualizan
y el item del carrito guarda `cond` (id `macbook-air-13-<cond>`: cada
condición es una línea separada del carrito, con badge dorado
`.cart-item-cond` en la página del carrito).
(HISTORIAL — se reemplazó el 2026-11-30 por la opción A, ver "Páginas de
producto rehechas"; `flyToCart`/`restoreBtn` ya no existen.)
Animación coreografiada al agregar (WAAPI, `flyToCart` en cart.js): el
botón se morfa a un círculo y la bolsa SE DIBUJA trazo a trazo
(stroke-dash draw-on: cuerpo → línea media → asa, ~500/150/230 ms), la
foto del producto cae dentro (rebote de la bolsa al recibir), un clon de
la bolsa vuela en arco hasta el icono del carrito del nav y ahí el icono
da un golpe + sube el contador (el item se guarda al LLEGAR, no al hacer
clic; total ~2.6 s). Al terminar, el botón VUELVE con animación fluida
(`restoreBtn`: la bolsa se retira con el botón aún oculto — evita el
flash de bolsa visible — y el botón se expande desde opacidad 0 a su
forma original con resorte suave `cubic-bezier(.3,1.25,.4,1)` y la
etiqueta aparece al final, ~530 ms). Si el icono no es visible (menú
móvil cerrado) la bolsa sale con fade local; con
`prefers-reduced-motion` se agrega directo sin animación.

### `carrito.html` — carrito de compras (2026-07-20, SIN backend)
- `assets/cart.js` (IIFE): store en `localStorage['est_cart']`
  (`[{id,name,desc,price,img,qty}]`), inyecta enlace Carrito + contador
  dorado `.nav-cart-count` en `.nav-links` (antes de `.nav-cta`; visible
  en index/productos/macbook/carrito — `solicitud-servicio` no usa ese
  nav). Se carga ANTES de `site.js` en esas páginas para que la píldora
  del nav lo incluya. En móvil el enlace muestra la etiqueta "Carrito".
- Página: grid items + resumen sticky; cada item con foto, specs, stepper
  de cantidad (−/+), total por línea y quitar; subtotal/total; CTA
  "Agendar visita" → `/solicitud-servicio` (no hay pago en línea: la
  compra se cierra en tienda). Estado vacío con icono y link a productos.
  Precio guardado: $150 ("desde"; nota de precio final según condición).
  Impuestos: `TAX_RATE = 0.08` en cart.js (2026-09-01, antes 10%) — el
  resumen muestra Subtotal, Impuestos (SIN porcentaje visible, petición del
  dueño), Envío y Total (subtotal + tax + envío); `money()`
  formatea con 2 decimales solo cuando hacen falta. Envío flat $16
  (`SHIPPING` en cart.js = `SHIPPING_FLAT` en `server/routes/checkout.js`,
  línea aparte en Stripe, fuera de la base del impuesto).
  **Código de descuento (2026-09-01):** campo "¿Tienes un código de
  descuento?" en el resumen del carrito y en el mini-carrito. `welcome26`
  (PROMO_* en cart.js = `server/routes/checkout.js`): la Victus
  (`victus-gaming-excelente`) baja de $450 a $420 y el envío sale gratis;
  el server lo valida y aplica el precio especial al crear la sesión de
  Stripe (código desconocido o sin la Victus en el carrito → 400). El tax
  se calcula sobre el subtotal YA descontado. Envío gratis también por
  producto: items con `data-ship="0"` (Alienware) → envío $0 si TODOS los
  items del carrito lo tienen (`freeShip` en `server/catalog.js`).
  Entrada fluida (2026-07-20): items en cascada (90 ms entre cada uno,
  `@keyframes cartIn`) y resumen con retraso, SOLO en la primera carga —
  los re-renders por cantidad/quitar no reaniman.
- Ruta limpia `/carrito` en `server/index.js` y `carrito.html` incluido
  en `copy-frontend.js`.

### `solicitud-servicio.html` — reserva de cita (TEMA OSCURO, CSS inline propio)
Wizard de 3 pasos: (1) calendario mensual, (2) slots, (3) formulario.

- **Tema visual (2026-07-18/19):** fondo negro con la misma imagen de seda que
  la home (`assets/img/background-auth.webp`) aplicada en `body::before` y
  overlay oscuro fijo de 280px en `body::after` para la zona del header. En
  móvil (≤720px) la posición del fondo se desplaza a `85% 20%`, igual que en
  `site-v3.css`, para mostrar la zona iluminada de la seda. Card principal con
  glassmorphism (`backdrop-filter: blur(22px) saturate(1.5)`), bordes sutiles y
  tipografía blanca.
- **Calendario:** máx. 3 meses adelante, domingos deshabilitados. **El día
  actual ES reservable desde 2026-07-20, con 1 hora de anticipación**
  (regla del dueño: a las 10:00 ya no se puede 10:00, sí 11:00). Hoy solo
  se deshabilita cuando ya no queda ningún slot con esa anticipación
  (`todaySinTiempo` en `renderCalendar`). "Hoy" se calcula en la TZ del
  negocio con `businessNow()` (Intl, America/Chicago) tanto en frontend
  como en Express. Al cargar y al cambiar de mes se
  **auto-selecciona el primer día disponible** (`autoSelectFirstAvailable()`),
  selector `.cal-cell.available:not(.disabled)` (puede ser hoy). Además
  `selectDate()` valida nuevamente que la fecha no sea pasada o domingo
  antes de guardarla como seleccionada, y `renderCalendar()` solo aplica
  la clase `.selected` sobre celdas `.available`.
- **Estilo del día actual (2026-07-19):** se reemplazó el borde blanco interior
  (`box-shadow`) que lo hacía parecer seleccionado por un pequeño punto sutil
  (`::after`), para que no compita visualmente con el día realmente
  seleccionado.
- **Horarios:** grid de **3 columnas iguales** (`slots-grid` en `:157`),
  botones de alto fijo 54px para evitar tamaños desiguales. Slots 10:00 a.m. –
  3:00 p.m. cada 30 min (viene del backend Express).
- **Formulario:** nombre*, teléfono* (autoformato `(205) 555-1234`), correo
  opcional, servicio* (tarjetas: Consulta / Mantenimiento / Reparacion — sin
  tilde en el valor), honeypot `bot-field`, 2 checkboxes obligatorios: términos y
  consentimiento SMS (texto TCPA: STOP/HELP, hasta 3 msg por cita).
- **Footer completo** añadido el 2026-07-18 con logo, links legales y datos de
  la tienda.
- POST a `/api/appointments`. Pantalla de éxito con **factura unificada**
  (2026-07-20): UN solo documento con encabezado (logo + ElectronicST +
  número `#EST-<fecha>-<hora>`, SIN la palabra "Factura"), filas de Fecha /
  Hora / Servicio, "Tu información" (nombre, teléfono clicable, correo),
  líneas de items (en pickup: productos con precio, subtotal, impuestos 10%
  y total; en servicios: "Por confirmar"), la información de la tienda
  (dirección con link a mapas y teléfono) y borde troquelado de recibo.
  Se eliminaron las tarjetas separadas de calendario, reloj digital,
  servicio, carnet y el bloque `.store-info`. Para que la factura de
  pickup tenga los items, el carrito se vacía DESPUÉS de `showSuccess`.
  Si el error contiene "ocupado", recarga los slots.
- **Modo pickup** (2026-07-20, `?pickup=1` desde el carrito): si hay items en
  `localStorage['est_cart']`, muestra el resumen del pedido en el formulario
  (foto, condición, cantidad, subtotal, impuestos 10% y total, `.pickup-box`),
  deja solo la tarjeta de servicio "Pickup" preseleccionada y envía el campo
  `servicio` compuesto: `Pickup: <nombre> (<cond>) x<qty> $<linea>; ... |
  Total: $<con tax>` (así el admin y el SMS ven el pedido completo). Al
  confirmar con éxito, VACÍA el carrito. Sin `?pickup=1` o sin items, la
  página funciona igual que antes (la tarjeta Pickup queda oculta).

### ~~`admin.html`~~ — panel de citas (**ELIMINADO 2026-07-24**)
El panel viejo de citas (login con contraseña única → `POST /api/auth/login`)
se eliminó por completo: la gestión de citas ya vive en el back-office nuevo
(`/x/<slug>`, sección Citas, que usa `/api/appointments` con el JWT
del panel). Se borró `admin.html` (raíz y `server/public/`), la ruta `/admin`
de `htmlRoutes` en `server/index.js`, su entrada en `copy-frontend.js` y el
enlace "Login / Register" del menú móvil en `assets/site.js` (y su copia en
`server/public/assets/site.js`). OJO: el endpoint `POST /api/auth/login`
(authRouter) sigue montado en `server/index.js` aunque ya no tiene frontend;
`GET/PATCH/DELETE /api/appointments` se siguen usando (panel nuevo + bots).

**Rutas del panel ofuscadas (2026-07-24):** todo lo del back-office dejó
`/api/admin/*` y ahora vive bajo `/x/*` para que el enlace no diga "admin" ni
"api": página en `/x/<slug>` (slug en env `ADMIN_PATH`, timingSafeEqual, slug
incorrecto → 404 genérico), assets en `/x/static/` (base de Vite) y API del
panel en `/x/s/*` (auth, users, time, tasks, live, repairs, inventory). El
proxy de Vercel reenvía `/x/:path*` a Railway igual que `/api/*`. La API
pública del sitio (`/api/appointments`, `/api/slots`, etc.) NO cambió.

### Back-office (`admin-app/`, React + Vite) — composición interna
Build: `cd admin-app && npm run build` → `server/admin-dist/` (commiteado;
obligatorio tras cada cambio). Páginas en `admin-app/src/pages/`, hoja única
de estilos `admin-app/src/styles.css` (tema oscuro, tarjetas blancas).
Cliente HTTP en `src/api.js`: `api()` → `/x/s/*`, `apiRoot()` → `/api/*`.
**Dashboard (2026-07-24):** layout `.dash-layout` — contenido a la izquierda
y 3 tarjetas verticales a la derecha (<900px apila). Tarjetas = enlaces a su
página: Trabajadores (rol `worker`), Reparaciones esta semana (tickets por
`created_at`), Total de inventario (suma de `stock`). Se eliminaron las
tarjetas de Administradores y Cuentas activas (petición del dueño). Gráficos
de barras SVG propios, sin dependencias (`BarChart`): Ventas de la semana
(tickets `entregado`, suma de `final_price` — llega como string, convertir
con `Number()` — por `delivered_at`) y Citas de la semana (por `fecha`).
Semana lunes–domingo en `America/Chicago` (`currentWeekKeys`, aritmética en
UTC); el día actual se resalta. Barras clicables (2026-07-24): ventas →
`/reparaciones?entregado=YYYY-MM-DD` (chip "Entregadas el …" + botón para
quitar el filtro) y citas → `/citas?fecha=YYYY-MM-DD`; ambas páginas leen el
query param con `useSearchParams`. Tabla "Citas de hoy" conservada. Todo el
dashboard SIN negrillas (`.dashboard * { font-weight: 400 !important }`,
petición del dueño). OJO: al convertir tarjetas en `<Link>`, la regla global
`a { color: inherit }` dejó los números blancos sobre blanco — no poner
`color: inherit` en la clase del enlace (bug resuelto 2026-07-24).
**QA visual:** `admin-app/.visual-test/run.cjs` (local, gitignored) sirve
`admin-dist`, mockea toda la API y captura todas las vistas con Chrome real
(puppeteer-core del `node_modules` raíz); shots en `.visual-test/shots/`.
Los mocks usan fechas relativas (`iso()`/`dayKey()`). Verificar con captura
todo cambio de UI antes de commit.
**Reparaciones (2026-08-17):** `repair_tickets` ganó `device_type`
(telefono/tablet/laptop) y `service_type` (revision/reparacion/mantenimiento)
— `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` en `db.js`, enums exportados en
`models/repairs.js` (`DEVICE_TYPES`/`SERVICE_TYPES`) y validados en la ruta
(`validEnums`). ACTUALIZADO (2026-09-10): la página dejó el kanban y ahora
usa el MISMO diseño que Órdenes — fila + detalle siempre abierto
(`.order-detail`) y barra de progreso animada (`.shipbar.s4`, 4 pasos) con
las etapas Recibido → En revisión → En laboratorio de reparación y
mantenimiento → Listo para recoger (entregado = barra completa); DEBAJO de
ella, cuando hay tracking, la barra de estatus del envío del repuesto
(`PartShipBar`, los 5 pasos de Órdenes); las
etiquetas de `REPAIR_STATUS` cambiaron acorde (diagnostico="En revisión",
reparacion="En laboratorio", listo="Listo para recoger"). En móvil la barra
se ancla a la izquierda con max-width:84vw (la tabla es más ancha que la
pantalla y el detalle hereda ese ancho). Lo anterior: pills de categoría de
equipo (Todos/Teléfonos/Tablets/Laptops) y borrado por selección se
mantienen. El formulario
(`RepairDetail.jsx`) tiene selects de Tipo de equipo y Servicio; constantes
compartidas `DEVICE_TYPES`/`SERVICE_TYPES` + `deviceTypeLabel`/
`serviceTypeLabel` exportadas ahí.
**Citas (2026-08-17):** `appointments` ganó `origen` (`web` por defecto /
`whatsapp` / `instagram` — los bots lo mandan en el POST público — /
`mostrador` — creada desde el panel, `adminAppointments.js`). La página se
rehizo estilo Ventas: carga TODAS las citas una vez y filtra en cliente;
KPIs con count-up (Hoy/Semana/Mes/Año, sin canceladas), pills de período
(Hoy + selector de fecha, Semana actual lun–dom, Mes + selector de mes/año,
Año + selector de año con los años presentes en los datos) y pills de estado
(Activas = pendiente+confirmada / Completadas = atendida / Todas). Gráfica
`BarChart` por período: hoy → por hora (8–20h), semana → por día, mes → por
semana del mes (Sem 1 = días 1–7…), año → por mes; las barras bajan al
detalle (semana/mes → día, año → mes). Lista y gráfica salen del mismo
conjunto filtrado (sincronizadas); cada fila muestra badge de origen.
**Inventario — fixes (2026-08-18):** las especificaciones no reaparecían al
reabrir un producto (parseDescription guardaba claves en español pero los
campos usan claves en inglés) — ahora `SPEC_KEYMAP` mapea
almacenamiento→storage, garantía→warranty, etc. La "Cantidad" no se guardaba
al editar (el PATCH ignoraba `stock`) — `models/inventory.update()` acepta
`stock` y la ruta lo valida. La ficha del producto va en 2 columnas en
escritorio (`.inv-form` + `.inv-c1/.inv-c2/.inv-full`, FormPage max 1080)
para que quepa sin apenas scroll. `assets/stock-sync.js` (mismo día): la web
marca "Vendido" SOLA cuando el producto llega a stock 0 en el panel —
`GET /api/stock` público (sku/name/stock de activos, no-store) y cada
tarjeta/ficha lleva `data-inv` = el SKU del panel (macbook-air-13,
iphone-15-pro, macbook-neo-2026, ipad-air-1); si no hay coincidencia, la
página no se toca. Solo marca vendido, nunca reactiva (el iPhone vendido a
mano se queda así).
**Inventario (2026-08-17):** la lista solo muestra productos CON stock
(`stock > 0`); los de `stock <= 0` no aparecen. Cuarta tarjeta del stat-grid:
"Fuera de stock" con el conteo (`.stat-card-btn`, clicable) — al tocarla la
tabla muestra solo los sin stock (para reabastecerlos) con aviso y botón
para volver. Los totales (productos/unidades/valor) cuentan solo los que
tienen stock. Tarjetas extra (mismo filtro con stock): "Valor de inversión"
(Σ stock × costo) y "Ganancia potencial" (valor venta − inversión, con el %
de margen sobre el precio de venta = "costo vs venta").
**Ventas (2026-08-17):** `sale_items` ganó `cost` (foto del costo del
producto al vender; NULL en conceptos libres y ventas viejas). La tarjeta
"Ganancia" ahora es ingresos − costo de lo vendido − gastos del período
(las reparaciones entregadas cuentan con costo 0); se eliminó la tarjeta
"Margen" (petición del dueño). Al arrancar, `db.js` rellena el `cost` NULL
de ventas viejas con el costo ACTUAL del inventario (UPDATE ... WHERE cost
IS NULL), para que la ganancia histórica también descuente el costo. La
tarjeta "Ganancia" es clicable (`GananciaCard`) y rota al tocarla:
semanal → mensual → anual; con flechitas ‹ › se navega a la
semana/mes/año anterior o siguiente (sin ir al futuro; al rotar vuelve
al período actual).
**Ventas — semana dentro del mes (2026-09-04):** "Esta semana" (KPI,
gráfica, filtro Semana, Ingresos/Gastos y Ganancia semanal) solo cuenta
los días de la semana lun–dom que caen en el mes en curso: cada día
pertenece a su propio mes (si la semana empieza el 31 de agosto, ese día
suma a agosto, no a septiembre). En la Ganancia con flechitas, una semana
pasada pertenece al mes de su jueves (convención ISO).
**Fix (2026-09-30):** la Ganancia semanal TAMBIÉN anclaba la semana en
curso al mes de su jueves — al final de un mes con el jueves en el mes
siguiente (ej. mié 30-sep, jue 1-oct) la tarjeta solo miraba días futuros
y marcaba $0. Ahora la semana en curso (offset 0) se ancla al mes de HOY,
igual que el KPI; las semanas pasadas siguen con la regla del jueves.

**Ventas — fila única de KPIs (2026-09-04):** las 6 tarjetas van en una
sola fila a todo lo ancho (`.sales-page .stat-grid`): Hoy → Esta semana →
Este mes → Gastos → Ganancia → Este año. Se eliminó la tarjeta "Ingresos"
(petición del dueño; el total del período sigue en "Total ventas: …").

### Páginas legales: `terms.html`, `repair-terms.html`, `privacy.html` (rehechas 2026-11-30)
Antes eran 2 páginas cortas (julio 2026) que solo hablaban de citas, decían "NO
devoluciones, solo garantía del fabricante" (contradecía la "Garantía de 30
días" de los productos), prometían SMS automáticos que el sistema no manda y
tenían la casilla de SMS OBLIGATORIA en citas. Ahora son 3, con el diseño del
sitio (`assets/legal.css|js`, prefijo `lg-`: "En corto" con línea dorada,
índice fijo a la izquierda en PC que marca la sección leída, plegable en el
teléfono, pestañas entre los 3 documentos). **Se GENERAN con un script**
`server/scripts/legal/contenido.py` (todo el texto, es + en) +
`armar.py` (`python server/scripts/legal/armar.py`, luego copy-frontend). Cambia
el texto ahí, no en el HTML (se sobrescribe), y actualiza `FECHA`.
- **Decisiones del dueño (2026-11-30):** equipos vendidos = garantía limitada
  de 30 días (reparar → cambiar → reembolsar; no cubre golpes/líquidos/mal uso;
  "no es como se describe" = reembolso completo; sin devoluciones por cambio
  de opinión); reparaciones = 30 días en pieza y mano de obra; diagnóstico
  GRATIS; equipo no recogido = abandonado a los 60 días tras avisar 2 veces.
- **Puestos por mí (default razonable, el dueño puede cambiarlos):** reclamos
  de envío en 48 h; nosotros pagamos el envío de ida y vuelta en garantías
  cubiertas; presupuesto válido 7 días; abono devuelto completo si se cancela
  antes de pedir la pieza; citas/reparaciones se guardan hasta 3 años y
  facturas hasta 7; respuesta a pedidos de datos en 30 días.
- **Privacidad** nombra a los proveedores reales: Stripe, PayPal, Gmail, Google
  Fonts, USPS/paqueterías/AfterShip, Mapbox (recibe la dirección de envío en
  `/track`), IA del chat/WhatsApp/Instagram (Moonshot AI · Kimi, puede ser
  fuera de EE. UU.; notas de voz con Groq), Meta, CallMeBot (avisos al dueño),
  Vercel y Railway. Si cambias de proveedor (p. ej. `OPENAI_BASE_URL`),
  actualiza esa línea. Lo guardado en el navegador: `est_cart`, `est_promo`,
  `est_chat_v1` (24 h), `est_chat_saludo`. Sin analítica ni cookies propias.
- **Mensajes:** `/terms#sms` (ancla que usa la casilla de citas). La casilla
  `smsConsent` de `book-appointment.html` es OPCIONAL (no se guarda en el
  servidor; solo informa). La de términos sigue obligatoria y enlaza los 3.
- El chat (`server/ig-bot/src/ai.js`, bloque `esWeb`) ya explica la garantía
  de 30 días y remite a `/terms` y `/repair-terms` sin decidir casos.
- `/repair-terms` está en `htmlRoutes` y en `copy-frontend.js`; el footer de
  todas las páginas enlaza Términos · Servicio técnico · Privacidad.
- Falta del dueño: nombre legal si hay LLC (hoy dice solo "ElectronicST") y
  que un abogado de Alabama le dé una revisada.

### Assets JS
- **Rutas/URLs en INGLÉS desde 2026-07-20** (petición del dueño):
  `/products`, `/book-appointment`, `/cart`, `/terms`, `/privacy`
  (`/macbook-air-13`, `/admin` y `/` ya estaban en inglés). Las rutas
  antiguas en español (`/productos`, `/solicitud-servicio`, `/carrito`,
  `/terminos`, `/politicas`) siguen vivas como **redirect 301** en
  `server/index.js` (el QR impreso de citas sigue funcionando). Todos los
  enlaces internos actualizados. El TEXTO del menú quedó en español
  (una traducción anterior a "Home/Products" fue revertida el mismo día).
- `assets/img/logo-cruise.png`: logo con fondo transparente (410×193 tras
  recortar con `sharp.trim()`, letras EST blancas + icono dorado). Se usa
  arriba del título "¿Tu equipo necesita reparación?" en `.cta-copy` de
  `index.html` a 320px de ancho en PC y 190px en móvil, centrado (clase
  `.cta-logo`), con 48px de separación del título debajo (34px en móvil). También
  se usa en el footer de las páginas oscuras (`index.html`, `productos.html`).
  El nav de esas páginas usa el nuevo `logo-cruise.png` tanto en PC
  (25px de alto, `.logo-desktop`) como en móvil (28px de alto,
  `.logo-mobile`). El archivo `logo.jpg` sigue usándose en
  `solicitud-servicio.html`, `terminos.html` y `politicas.html` (y en el
  back-office nuevo, `admin-app/public/img/logo.jpg`). Enlaces `.map-link` abren Apple Maps en iOS/iPadOS y Google
  Maps en el resto.
- `assets/site.js` (IIFE ES5): nav (cápsula flotante con estado `.scrolled`,
  píldora deslizante `.nav-pill` que sigue al hover y descansa en el activo,
  menú móvil a pantalla completa con entrada escalonada vía `--d`, contacto
  inyectado `.nav-meta` con teléfono y dirección como `.map-link`
  (el enlace "Login / Register" → `/admin` se quitó el 2026-07-24 al
  eliminar el panel viejo), cierre con
  ESC y scroll-lock del body), reveals por IntersectionObserver, parallax/fade
  del hero, filtros del catálogo, y listeners `.map-link` que abren Apple Maps
  en iOS/iPadOS y Google Maps en otros. Respeta `prefers-reduced-motion`. OJO:
  todo vive en un mismo IIFE — no redeclarar `pill`/`movePill` (son de los
  filtros); lo del nav usa prefijo `nav*`.
- `assets/transitions.js`: se carga en TODAS las páginas. Fade de entrada/salida
  entre páginas internas, prefetch al hover, ripple en `.btn`,
  `@view-transition`, fix bfcache.
- `assets/site-v3.css`: sistema de diseño oscuro (tokens: `--black #000`,
  `--panel #0c0c0f`, radio 999px en botones). Tema MONOCROMO blanco/negro desde
  2026-07-18: se eliminaron los tokens azules (`--blue`, `--blue-h`, `--link`);
  `.btn-blue` ahora es botón blanco con texto negro puro `#000`,
  y todos los acentos (eyebrow, iconos, link-arrow, marquee, badge `.new`,
  glows de capítulos) usan blancos/grises. No reintroducir color sin pedirlo.
  Tarjetas `.value` (2026-07-19): fondo de vidrio translúcido con blur, borde
  sutil, icono envuelto en `.value-icon` con caja redondeada, campo de puntos
  radial centrado (máscara para que no llegue de lado a lado) y elevación +
  brillo en hover. Grid `.values-grid` con `max-width: 960px` y centrada para
  que no ocupe todo el ancho en pantallas grandes.
  Fondo de seda (2026-07-18): imagen real descargada del sitio de Resend,
  guardada como `assets/img/background-auth.webp`. Servida fija vía
  `body::before` (z-index -1) con `center / cover no-repeat`. En escritorio
  se muestra centrada; en móvil (≤720px) se desplaza a `85% 20%` para mostrar
  la zona iluminada de la seda y evitar que se vea solo el centro negro.
  **Este mismo fondo se replica ahora en `solicitud-servicio.html`**
  (`solicitud-servicio.html:60-67`), unificando la experiencia visual entre
  la home y el flujo de citas.
  Overlay superior (2026-07-19): `body::after` con un degradado negro fijo
  de 280px de alto sobre el fondo de seda (`#000 0%, #000 30%, ...`), para
  oscurecer la zona que queda detrás del menú translúcido. Hero con negro
  sólido solo en el top 8%, gradiente muy suave (`rgba(0,0,0,.42)` →
  `.32`) e imagen de la laptop a opacidad `1`, para que la foto se note
  mucho más.
  Sustituye a las imágenes generadas previamente (`bg-silk.jpg` /
  `bg-silk-m.jpg`), que fueron eliminadas junto con `tools/generar_fondo_seda.py`.
  Footer (2026-07-18): fondo semitransparente (`rgba(0,0,0,.25)`) con
  `backdrop-filter: blur(14px)` para que la seda se extienda borrosa hasta el
  final de la página.
  Nav (2026-07-18): cápsula flotante sticky — `.nav` es wrapper con
  `pointer-events:none`; el fondo/blur va en `.nav-inner::before` (si se pone en
  `.nav-inner`, el menú móvil `fixed` dejaría de ser relativo al viewport).
  Capas: brand/burger z2 > `.nav-links` z1 > fondo cápsula z0. `.brand` tiene
  `gap: 5px` para que el texto quede pegado al logo. Hero usa
  `calc(100svh - 70px)` porque la cápsula ocupa 70px en flujo.
  Fondo de la cápsula oscurecido (2026-07-19): doble capa en
  `.nav-inner::before` — un gradiente negro encima tipo overlay de hero
  (`rgba(0,0,0,.78)` → `.45` → `.15`) sobre el fondo oscuro de la cápsula
  (`rgba(6,6,8,.88)`), y versión scrolled (`rgba(0,0,0,.55)` → `.15` sobre
  `rgba(4,4,6,.96)`). Así el header tiene un overlay oscuro similar al del
  hero. Hero ajustado a un gradiente más suave (`rgba(0,0,0,.88)` → `.75`
  → `.2` → `.5` → `#000`) que se extiende un 30% por encima del hero;
  imagen de la laptop a opacidad `.9`.

### ⚠️ Sistemas de diseño coexisten
- Oscuro cinematográfico: `index.html`, `productos.html` y ahora
  `solicitud-servicio.html`.
- Claro "slate": `terminos.html`, `politicas.html` — cada uno con
  su propio `<style>` inline que duplica los mismos tokens (`--bg #f8fafc`,
  `--accent #111827`, mismos keyframes…). Cambiar algo del tema claro implica
  editar 2 archivos.
- `solicitud-servicio.html` sigue teniendo todo su CSS inline (no usa
  `site-v3.css`), por lo que aunque visualmente coincide con la home, los
  cambios de estilo deben mantenerse en dos lugares: `site-v3.css` y el
  `<style>` de `solicitud-servicio.html`.

### Carrusel de productos de la portada (2026-11-29)
El dueño pidió quitar el capítulo "Titanio. Cámara Pro. Pura potencia." (iPhone
16 Pro / A18 Pro, `assets/img/iphone-chapter.jpg` ya sin uso) y poner un
carrusel moderno de los productos. Está en `index.html` (`#carrusel`, sección
"Disponibles hoy · Listos para llevar.") con `assets/carrusel.css|js`, prefijo
`pc-`.
- **Datos:** las 12 tarjetas se generaron desde `products.html` (foto, alt,
  nombre, frase, etiqueta, precio, "Envío gratis") — si cambia un producto
  allá, hay que cambiarlo también aquí. El iPhone 15 Pro (vendido) no está.
- **Inventario:** `carrusel.js` lee `/api/stock` con el mismo cruce que
  `stock-sync.js` (`data-inv` = SKU, o nombre): stock 0 → la tarjeta se oculta;
  stock 1 → "Queda 1". Si todo saliera agotado o falla la conexión, se ven
  todas. Hoy (2026-11-29) quedan 6: MacBook Pro 2020, MacBook Pro 2019, iPad
  2025, AirPods Max, Alienware y HP Pentium.
- **Teléfono:** tarjetas centradas (78vw), la del centro resalta (`--k` =
  distancia al centro → escala/opacidad). **Computadora (≥641px):** la fila va
  casi de borde a borde (margen `clamp(20px, 2.5vw, 44px)`; antes empezaba en el
  borde del contenido de 1180px y el dueño vio un hueco negro a la izquierda en
  pantallas anchas), con `scroll-snap-align: start` y sin efecto de centro.
  Flechas y avance automático usan `paso()`: se mueven un ancho de tarjeta y
  al llegar al final vuelven al inicio (y al revés).
- **Movimiento:** entrada escalonada al verse; avanza solo cada 5 s (el punto
  activo se llena) solo mientras se ve y sin el mouse encima; se detiene para
  siempre al tocar, arrastrar, rueda horizontal, flechas o puntos. Arrastre con
  mouse: la captura del puntero se pide solo al moverse >5px (si no, el clic no
  llega al enlace) y el clic tras arrastrar se cancela. Reduce motion: sin
  avance solo ni entrada.

### Footer de todas las páginas (2026-11-30, opción B del dueño)
El footer viejo (logo + frase, 4 enlaces en fila, (205) 573-7840 para llamar)
se cambió en las 22 páginas por `<footer class="pie">` con
`assets/pie.css|js` (prefijo `pie-`). Se eligió entre 3 opciones (A columnas
útiles, B nombre gigante, C centrado mínimo) en la página de muestra.
- **Contenido:** enlaces grandes Productos · Mi pedido · Reseñas · Reservar
  cita; a la derecha la dirección (Google Maps; `pie.js` la cambia a Apple Maps
  en iOS), "Lun–sáb · 10 a.m.–3 p.m. · ● Abierto ahora/Cerrado" en vivo (hora
  de Hoover, mismo horario que Visítanos) y "(385) 461-2042 · Solo mensajes"
  (`sms:`); "ElectronicST" gigante (15.4vw, `aria-hidden`, degradado blanco →
  dorado → transparente); abajo © año (lo pone `pie.js`) · Términos ·
  Privacidad y "Pago seguro con tarjeta o PayPal · Envío a todo EE. UU.".
- **Autocontenido:** `book-appointment.html`, `terms.html` y `privacy.html` NO
  cargan `site-v3.css`, por eso `pie.css` trae su propio ancho (`.pie-in`,
  1180px), colores y letra, y gana a los `footer {}` de cada página con
  `footer.pie`. En `book-appointment.html` el footer se sacó de `.page` (máx.
  920px) y lleva `body footer.pie { margin: 0 -24px -24px }` por el padding del
  body. Las reglas viejas `.footer-inner/.footer-brand/.footer-links/
  .footer-bottom` quedaron sin uso.
- **Entrada:** al verse, enlaces y datos suben y el nombre gigante sube
  despacio (`.pie-anim` → `.pie-visto`); sin JS o con reduce motion se ve quieto.
- **Teléfono:** enlaces 2×2, datos a la izquierda, `padding-bottom: 96px` para
  que el botón del chat no tape el texto. En `track.html` en PC el footer sigue
  oculto (página sin scroll).
- OJO: el menú del teléfono (`nav-meta` en `site.js`) y la `.cta-banner` de las
  páginas de cada producto siguen con el (205) 573-7840.

### Impuestos de las compras en línea (2026-11-30, por destino)
Antes: 8% fijo a TODOS (`TAX_RATE` de config, que es la tasa del programa SSUT
de Alabama — solo para vendedores de fuera del estado; a ElectronicST no le
aplica porque tiene tienda en Hoover). Ahora `server/lib/impuestos.js`:
- **Envío DENTRO de Hoover → 9.5%** (env `TAX_RATE_HOOVER`, pedido del dueño
  2026-11-30). **Resto de Alabama → 4%** del estado (env `TAX_RATE_AL`, por defecto 0.04);
  lo local de otra ciudad no se cobra (envío por paquetería sin presencia
  allá, regla 810-6-5-.04.02). **Otro estado → 0%.** En la tienda se cobra la
  tasa completa de Hoover (~9.5%) desde el panel (el campo Impuesto % de la
  factura empieza en 0: se pone a mano).
- **Stripe (tarjeta):** el hosted Checkout NO puede cambiar el impuesto con la
  dirección sin Stripe Tax: `dynamic_tax_rates` fue retirado ("unknown
  parameter … deprecated", probado el 2026-11-30 también con apiVersion
  2024-06-20; quedó una Tax Rate "Sales tax 4% AL" sin uso en la cuenta,
  `metadata.est = 'al-estado'`). Hubo unas horas con botones "¿A dónde lo
  enviamos?" en el carrito, pero el dueño los quitó ("al poner su dirección se
  calculan"). **Decisión del dueño: con tarjeta 4% fijo a TODOS** (línea
  "Impuestos") hasta que active **Stripe Tax**; `stripeTaxActivo()` revisa
  `stripe.tax.settings` cada 10 min y, si está "active", el checkout usa
  `automatic_tax` (precios `tax_behavior: 'exclusive'`, envío con
  `tax_code txcd_92010001`); si Stripe lo rechaza, vuelve a la línea fija.
  Sin probar con Stripe Tax real: probarlo cuando el dueño lo active.
  `lineasDeStripe` (precio sin impuesto + línea de impuesto aparte) sirve
  para webhook y sync en los dos casos. Stripe va en `es-419` (precios
  "USD 378.00"; con `es` salían "378,00 US$").
- **PayPal:** la orden se crea con impuesto 0 y `onShippingAddressChange` (en
  `cart.js`) llama a `POST /api/paypal/shipping-change` (país, estado y
  ciudad), que recalcula y hace PATCH al monto; Hoover = ciudad "Hoover"
  (OJO: muchas direcciones de Hoover dicen "Birmingham" → salen con 4%); solo
  EE. UU. (422 → PayPal rechaza la dirección). Se quitó
  el botón de tarjeta de PayPal (`disable-funding=card`: las tarjetas van por
  Stripe y ese botón podía saltarse el cálculo). `soft_descriptor:
  'ELECTRONICST'` → en el banco sale "PAYPAL *ELECTRONICST".
- **Carrito:** Impuestos = "Al pagar" y "Total antes de impuestos" (sin notas abajo, pedido del dueño).
- **Marca en la página de pago (2026-11-30):** `crearSesion()` en
  `checkout.js` manda `branding_settings` (display_name "ElectronicST", fondo
  #0b0b0e, botón #c8a24b, logo `logo-cruise.png`, ícono `logo-avatar.png`)
  con `apiVersion` 2025-09-30.clover SOLO en esa llamada (stripe-node 17.7 no
  lo trae). Si Stripe lo rechaza, crea la sesión sin marca y reintenta en 1 h;
  `GET /api/checkout/marca` dice si funcionó. Lo que NO cambia desde el código
  (lo hace el dueño en el Dashboard de Stripe): el nombre en el banco
  ("ELECTRONIC SERVICE"), el teléfono de soporte (205), el sitio
  pbsolutionusa.com, los recibos de Stripe y apagar Banco/Cripto.
- Falta del dueño: confirmar con su contador; lo de arriba en el Dashboard.

### Carrito nuevo (2026-11-30, opción C del dueño)
Se eligió entre A (claro y con confianza), B (estilo Apple) y C (A +
sugerencias) en la página de muestra. Ver AGENTS.md ("Carrito"). Detalles:
- Antes: precio dos veces, "Condición: Excelente" en recuadro, 5 botones
  iguales, nada de confianza, código de descuento siempre abierto, en el
  teléfono las tarjetas tocaban el borde derecho y había que bajar todo
  para pagar; fondo de seda.
- `.carrito .cart-item` pisa el estilo de tarjeta de `site-v3.css` (sin
  borde ni fondo, solo línea abajo); el cajón (`cd-`) no cambió.
- Las sugerencias leen `/products` con `DOMParser` (una vez por visita) y
  reusan los `data-*` del botón `.add-cart-card`; si cambia el HTML de
  `products.html`, revisar `cargarSugerencias()` en `cart.js`.
- Los logos de pago: el dueño pidió logos en vez de los nombres. Las
  tarjetas eran un recorte borroso de Stripe; ahora todo es un SVG propio.
- **Movimiento (2026-11-30, "que abra suave, no de golpe ni parpadee"):**
  la primera vez entran en orden (título → equipos → confianza → resumen,
  clase `ca-entra` 1.3 s); PayPal tiene su espacio apartado (`min-height:
  101px`, `pp-no` si no hay PayPal) y aparece con fundido; las fotos se
  funden al cargar y las ya vistas salen fijas (`fotosVistas`). Al volver a
  pintar NO se usa innerHTML: `reconciliar()` reusa los nodos de equipos y
  sugerencias que no cambiaron (si no, las fotos se apagaban un instante);
  solo lo nuevo se anima (`ca-nuevo`) y lo que se quita se cierra suave
  (`ca-sale`, alto → 0). En el teléfono la barra de "Pagar" sube al entrar.

### Cambio de página sin pasar por negro (2026-11-30)
`transitions.js` antes interceptaba cada clic: apagaba la página a negro
(`pt-out`) y la nueva aparecía desde negro (`html.pt body {opacity:0}`) — el
dueño lo veía como parpadeo. Ahora, si el navegador tiene transiciones de
vista entre páginas (`'onpagereveal' in window`: Chrome/Edge 126+, Safari
18.2+), no se intercepta nada y el navegador funde las páginas
(`@view-transition { navigation: auto }` + `::view-transition-old/new(root)`
en `site-v3.css`; `book-appointment.html` lo trae inline porque no carga
site-v3). El menú (`.nav`) y el botón del chat tienen `view-transition-name`
y no se mueven al cambiar de página. Los demás navegadores siguen con el
fundido viejo.

### Navidad (2026-12-01, opción "A + C" + arbolito)
El dueño pidió un diseño navideño moderno; se le mostraron A (nieve dorada),
B (luces cálidas + moños dorados en las fotos) y C (guía de regalos) en la
página de muestra, y eligió A + C con un arbolito en "ElectronicST" y "todo
debe aparecer con animación, fluida y super smooth". Ver AGENTS.md.
- navidad.js va en el `<head>` sin defer para poner `html.navidad` ANTES de
  pintar (el arbolito es CSS y no aparece de golpe; con las transiciones de
  página el menú no parpadea). Lo de la portada y la guía se arma en
  DOMContentLoaded. La portada se detecta por `.hero .hero-media` (con
  "reducir movimiento" la portada QUITA su `.hero-video`: se probó).
- Ceja y aviso van en absoluto dentro del `h1` y de `.hero-ctas`: entran con
  las letras (`h-in`) y no mueven el video (probado: 0 px).
- Prueba completa: `pw/navidad-prueba.cjs` (portada, nieve, guía, filtro,
  inglés, reducir movimiento, fuera de temporada); cámara lenta:
  `pw/navidad-lento.cjs`.
- Nieve en todas las páginas (mismo día): lienzo fijo a pantalla completa en
  vez del de la portada; los copos de seis puntas se dibujan UNA vez en un
  lienzo pequeño (blanco y dorado) y se reusan con drawImage. Medido: 61
  cuadros/s en computadora y teléfono; los clics pasan (se abrió el
  mini-carrito con la nieve encima). Prueba: `pw/nieve-prueba.cjs` (8
  páginas; en la 1a página de la visita la nieve tarda 2.4 s en aparecer).
- **2026-12-05: el dueño la quiere SOLO en la página de inicio.** navidad.js
  crea el lienzo solo si hay portada (`.hero .hero-media`); se quitó
  navidad.css|js de `book-appointment.html` (solo lo cargaba por la nieve).
  `pw/nieve-prueba.cjs` ahora revisa nieve en `/` y ninguna en las otras 7.
- Pendiente del dueño: qué servicio de USPS usa (la fecha límite asume Ground
  Advantage), horario de fiestas y si extiende devoluciones de regalos.

### La foto que viaja: esquinas, etiquetas y "atrás" (2026-12-01)
Quejas del dueño: la foto "abre cuadrada y después se le ponen las esquinas"
y "cuando se hace atrás la página se reinicia, en vez de una reversa fluida".
- **Esquinas:** la transición copia el `<img>` SIN el recorte redondo de su
  tarjeta (el recorte es de un padre) → volaba cuadrada. Ahora el recorte
  va en `::view-transition-image-pair(*.producto)` con `overflow: clip` y la
  animación `vtEsquinas` (de `--vt-esq-ini` a `--vt-esq-fin`, en `<html>`
  porque de ahí cuelgan los pseudo-elementos; las pone la página que
  llega: lista 26/20 px arriba, carrusel 28 px arriba, producto 26 px).
- **Etiquetas que aparecían de golpe:** con TODAS las fotos nombradas, cada
  una subía a su capa durante el cambio y tapaba su etiqueta ("Nuevo",
  "Queda 1") y el degradado → reaparecían al final. `assets/vt.js` (en el
  `<head>`, sin defer: con defer el `pagereveal` de una página nueva ya
  había pasado — probado) en `pageswap`/`pagereveal` deja el nombre solo a
  la foto que viaja y se lo pasa a su caja; luego lo devuelve. De dónde
  vienes: `sessionStorage['est_vt_desde']` (lo escribe `pageswap`), si no
  `navigation.activation.from`; a dónde vas: `e.activation.entry.url` o el
  último enlace tocado (Safari).
- **"Atrás":** con la caché de atrás (bfcache) Chrome SÍ devuelve la lista
  tal cual y en su lugar (probado activándola en Playwright con
  `ignoreDefaultArgs: ['--disable-back-forward-cache']` — Playwright la apaga
  por defecto, por eso antes parecía que recargaba). Lo que "reiniciaba" era
  el enlace "← Productos" (página nueva desde arriba, y la cuadrícula
  escondida hasta 1.2 s esperando el inventario). Ahora ese enlace hace
  `history.back()` si la entrada anterior es /products, y la lista se arma
  al instante si hay inventario guardado en la visita.
- **Segunda vuelta (mismo día, dueño: "lo hace de golpe, no super smooth, y al
  revertir tiene esquinas puntiagudas"):** la curva `cubic-bezier(.22,1,.36,1)`
  hacía el 90 % del viaje en 0.17 s (salto) → ahora `.45,0,.15,1` en 0.7 s;
  las esquinas se quedan redondas todo el viaje (`vtEsquinas` con
  `--vt-esq-medio` del 20 % al 82 %) y solo al asentarse toman la forma de
  la tarjeta; y ya no se mezclan las dos copias (tarjeta y producto, con
  recortes distintos = borde doble y dos etiquetas): manda la del producto
  (muestra más foto) — al ir aparece enseguida, al volver se queda hasta el
  final (`vtFotoSale/Entra`, reglas con `html:has(body.producto)`).
  Probado también con **WebKit de Playwright** (motor de Safari, ya
  instalado: `pw/vt-motor.cjs webkit …`; ahí la lista se recarga al volver,
  sin bfcache, y un cuadro negro al cambiar de página es de la captura).
- OJO al revisar videos de Playwright: al volver de bfcache el video repite
  ~200 ms el último cuadro guardado de la lista ANTES de la animación; NO
  pasa en la pantalla real (una ráfaga de capturas lo confirma:
  `pw/vt-rafaga-atras.cjs`, con la animación a 1/4 de velocidad vía CDP
  `Animation.setPlaybackRate`).

### Páginas de producto rehechas (2026-11-30, opción A del dueño)
Antes: "Agendar visita" era el botón principal, una sola foto arriba (las
otras 3 hasta abajo), 8 cajas de Características/Condiciones con datos
repetidos, la `.cta-banner` vieja con el (205) y fondo de seda. Se eligió la
A ("Compra clara") entre A/B (estilo Apple)/C (pestañas). Ver AGENTS.md.
- `rehacer.py` usa regex sobre la plantilla vieja (no hay bs4); los ids que
  usan otros scripts se conservan: `#addToCart` (cart.js, stock-sync.js),
  `#priceAmount`/`#priceNote` (selector de condición y stock-sync),
  `.condition-options` (MacBook Air 13), `.card-badge` y `data-inv`.
- **Animación al agregar (opción A del dueño, entre Hoy/A/B/C):** "✓ Agregado"
  dorado + fotito que vuela al carrito (~0.7 s; el equipo se guarda al
  LLEGAR, las pruebas esperan ~1 s). B era solo la confirmación y C la foto
  grande encogiéndose; se descartaron. OJO: en el teléfono `.nav-cart` está
  dentro de `.nav-links` cerrado (opacidad 0, pero con tamaño): por eso
  `rectVisible()` revisa la opacidad de los padres y si no se ve vuela a
  `.burger` (la vieja volaba a un punto invisible). Si se toca la barra del
  teléfono con el botón fuera de pantalla, la foto sale de la barra.
  Pruebas con Playwright: PayPal abre marcos about:blank del mismo origen y un
  `addInitScript` que borre `est_cart` corre también ahí y vacía el carrito —
  limitarlo a `window.top === window`.
- **Salidas suaves (dueño: "cierra de golpe… así como creas la animación al
  inicio debe tener una para cerrar").** Lo que se encontró con video cuadro
  por cuadro: (1) el fondo del mini-carrito (`backdrop-filter: blur` + negro)
  se animaba con `opacity` y el blur se quitaba de golpe al primer cuadro
  (PC) o a media salida (teléfono) → ahora se animan el color y el blur
  mismos y `visibility` lo saca al final; (2) el panel salía en .38 s con
  curva acelerada → .5 s `cubic-bezier(.4,0,.2,1)` + el contenido se
  desvanece (`cdItemOut`); (3) `body{overflow:hidden}` quitaba la barra de
  scroll de Windows y la página se corría ~15 px al abrir y al cerrar →
  `bloquearScroll()` pone `scrollbar-gutter: stable` solo si hay barra.
  Además: el código en el cajón ya no redibuja todo (antes repetía la
  entrada y recargaba PayPal); en `/cart` el código se despliega/pliega con
  altura, totales y cuenta cambian con `cambiarSuave` (en la primera pintada
  van directo: `textoDirecto`), la sugerencia agregada se desvanece y las
  otras se deslizan (`moverSuave`), al quitar el último equipo todo se
  desvanece antes del "carrito vacío" y la barra del teléfono baja (`.sale`,
  aparte de `.fuera` porque esa la maneja el IntersectionObserver).
- La barra del teléfono (`#ppBarra`) solo toca el botón real; se esconde si
  el equipo está vendido (MutationObserver sobre `.pp-acc`).

### MacBook Air y Pro 2019–2026 (alta de 12 modelos, 2026-12-05)

- Se conservaron sin cambios las páginas existentes `macbook-pro-2019.html` y
  `macbook-pro-2020.html`. Se agregaron Air 2019, Air 2020 M1, Air 2022 M2,
  Pro 2022 13" M2, Air 2023 15" M2, Pro 2023 14" M3, Air 2024 M3, Pro 2024
  14" M4, Air 2025 M4, Pro 2025 14" M5, Air 2026 M5 y Pro 2026 14" M6. Hay
  25 páginas de producto en total y las 12 nuevas están primero en
  `/products`, de la más reciente a la más antigua; el inicio solo destaca las
  dos 2026 para no alargar demasiado el carrusel.
- **Fuente de datos y regeneración:** `server/scripts/producto/agregar_macbooks.py`.
  `MODELOS` contiene descripción ES/EN, especificaciones, fuente oficial de
  Apple y precios. `python server/scripts/producto/agregar_macbooks.py` reusa
  las imágenes; con `--imagenes` vuelve a descargar los originales oficiales de
  Apple Support/Newsroom, recorta el espacio vacío y genera JPG de 1200×1200
  con Pillow en `assets/img/macbooks/`. El script actualiza los bloques
  `MACBOOKS_NUEVAS_*` de `products.html`, `server/index.js`,
  `server/scripts/copy-frontend.js` y `server/catalog.js`, y
  `MACBOOKS_DESTACADAS_*` de `index.html`. Después hay que ejecutar
  `node server/scripts/copy-frontend.js`.
- **Precios Bueno / Muy bueno / Excelente (USD):** Air 2019 i5/8/256 =
  250/300/350; Air 2020 M1/8/256 = 375/450/525; Air 2022 M2/8/256 =
  500/575/650; Pro 2022 M2/8/256 = 525/600/675; Air 2023 M2/8/256 =
  625/700/775; Pro 2023 M3/16/512 = 800/900/1000; Air 2024 M3/16/256 =
  700/775/850; Pro 2024 M4/16/512 = 1050/1175/1300; Air 2025 M4/16/256 =
  825/900/975; Pro 2025 M5/16/512 = 1250/1375/1500; Air 2026 M5/16/512 =
  950/1025/1100; Pro 2026 M6/16/1 TB = 1600/1750/1900. Todas incluyen
  cargador, envío gratis con rastreo y garantía de 90 días. Las condiciones se
  explican como desgaste visible / marcas leves / estado estético sobresaliente;
  todas se describen como revisadas y funcionales.
- Los 36 ids de cobro son `<slug>-bueno`, `<slug>-muybueno` y
  `<slug>-excelente`, iguales que genera `cart.js`; sus precios están también
  en el catálogo server-side. El selector usa `money()` para mostrar separador
  de miles. No se hicieron cargos reales en la verificación.
- **Las fotos son ilustrativas, no de la unidad usada que recibirá el cliente.**
  Cada tarjeta nueva lleva `.pr-ilustrativa`/`.pc-ilustrativa` y cada página
  `.pp-foto-nota`; el color y los detalles estéticos dependen de la unidad y la
  condición. Los colores del producto en las imágenes no cambian el tema
  monocromo del sitio.
- **Inventario pendiente:** las 36 variantes nuevas NO tienen `invId` y no se
  crearon unidades/SKU en el panel. Se pueden agregar al carrito y cobrar, pero
  la venta no descontará stock y su costo contable será 0 hasta crear los
  productos en Inventario y agregar sus ids reales en `server/catalog.js`.
  `data-inv="<slug>"` permite el cruce por SKU solo si ese SKU existe.
- Verificación local sobre `server/public` con Chrome real y `/api/stock`
  simulado: las 12 páginas cargan foto y tres condiciones; agregado rápido de
  Air 2026 ($950); Pro 2026 cambia $1,600/$1,750/$1,900 y conserva Excelente a
  $1,900 con envío gratis tras recargar `/cart`; Air 2019 Muy bueno a $300 en
  teléfono; sin desbordes horizontales ni errores JS/HTTP locales.
- **2026-12-06 — MacBook Pro táctil (pantalla PROLED XDR), 14" y 16":** el
  dueño pidió agregar como producto la MacBook del visor de la portada (la
  primera Mac con Touch, anunciada el 28 oct. 2026). Dos modelos más en
  `MODELOS`, puestos ANTES de la Pro M6 para que salgan primero:
  `macbook-pro-14-touch-2026` (M5 Pro, CPU 15 / GPU 16, 24 GB, 1 TB, 14.2")
  = 2300/2525/2750 y `macbook-pro-16-touch-2026` (M5 Pro, CPU 18 / GPU 20,
  24 GB, 1 TB, 16.3") = 2725/2975/3225. Precio: la misma proporción que la
  Pro M6 contra su precio de nueva (≈80 % / 87.5 % / 95 % de $2,899 y
  $3,399), elegida por el dueño. Datos de la nota de prensa de Apple y de
  MacRumors (la configuración base no está en la nota de Apple). La foto es
  `assets/img/product-viewer/hero.avif` (fondo negro): el modelo lleva
  `'fondo': (0, 0, 0)` y la foto se escala entera sin recortar (recortada, el
  reflejo del piso quedaba cortado en seco). `--imagenes=slug1,slug2` arma
  solo esas fotos. El carrusel del inicio destaca ahora las cuatro 2026. Hay
  39 páginas de producto y 42 ids de MacBook; siguen sin `invId`.

### iPad 2019–2026 (alta de 12 modelos, 2026-12-05)

- La empezó Kimi (dejó `agregar_ipads.py` sin correr) y la terminó Claude el
  mismo día. Mismo sistema que las MacBook: plantilla `macbook-pro-2020.html`,
  páginas `ipad-*.html`, tarjetas en el bloque `IPADS_NUEVAS_*` de
  `products.html` (tras `MACBOOKS_NUEVAS_FIN`, de la más reciente a la más
  antigua), rutas en `server/index.js` y `copy-frontend.js`, y 36 ids
  `<slug>-bueno|muybueno|excelente` en `server/catalog.js`. No se tocaron
  `ipad-10-2022`, `ipad-2025-a16` ni `ipad-air-1`.
- Modelos y precios Bueno/Muy bueno/Excelente (USD): iPad 2019 A10/32 GB =
  110/140/170; iPad 2020 A12/32 = 140/175/210; iPad 2021 A13/64 = 180/225/270;
  Air 2020 A14/64 = 250/300/350; Air 2022 M1/64 = 325/375/425; Air 2024
  M2/128 = 375/425/475; Air 2025 M3/128 = 425/475/525; Air 2026 M4/128 =
  475/525/575; Pro 2021 M1/128 = 375/450/525; Pro 2022 M2/128 = 450/525/600;
  Pro 2024 M4/256 = 650/725/800; Pro 2025 M5/256 = 750/825/900. Todas Wi-Fi,
  cargador y cable incluidos, envío gratis, garantía 90 días.
- **Fotos:** PNG oficiales de Apple Support con fondo transparente, puestas en
  1200×1200 sobre gris claro (igual que las MacBook) y marcadas como
  ilustrativas. Las primeras fuentes de iPad 2019/2020 (tres iPad diminutos
  en fila) y Pro M1 (JPG de Newsroom con fondo negro) se veían mal en la
  tarjeta cuadrada → se cambiaron por las de "Identify your iPad model"
  (support.apple.com/108043): `ipad-7th-gen.png`, `ipad-8th-gen-colors.png`,
  `2021-ipad-pro-11-colors.png`.
- **Inventario pendiente, igual que las MacBook:** sin `invId` ni SKU en el
  panel; se cobran bien pero no descuentan stock y el costo queda en 0.
- Verificado (Chrome real, PC y teléfono): las 12 páginas cargan foto, precio
  "desde", 3 condiciones y 10 filas de "Lo que tiene"; Pro M5 Excelente →
  $900 en el carrito con id `ipad-pro-m5-2025-excelente`; `/products` muestra
  "iPad 13" (12 nuevas + 1 existente disponible); nombres de transición
  únicos. Prueba: `pw/ipads-prueba.cjs`.

## 4. Backend Express (`server/`) — el vivo

- `index.js`: CORS (`CORS_ORIGIN`, default `*`), JSON, `/api/health`, monta
  routers, manejador 500, `initDb()` antes de `listen`.
- `db.js`: `pg.Pool` con `DATABASE_URL` (SSL laxo en producción). Tabla
  `appointments(id SERIAL, nombre, telefono, correo, direccion, servicio, fecha
  DATE, hora TIME, estado DEFAULT 'pendiente', created_at, UNIQUE(fecha, hora))`
  + índice por fecha. Se crea sola al arrancar.
- `routes/slots.js` GET: valida fecha y devuelve `{abierto:true, date, slots}`
  solo con slots LIBRES (`{hora, disponible:true}`); ocupado = existe cita con
  estado != 'cancelada'. Desde 2026-07-20 filtra además los slots de HOY con
  poca anticipación (`isSlotBookable`; la anticipación era 1 h y desde
  2026-09-10 es 30 min, petición del dueño).
- `routes/appointments.js`:
  - POST público: valida campos + fecha + hora; INSERT con
    `ON CONFLICT (fecha,hora) DO NOTHING` → 409 "Este horario ya está ocupado…";
    dispara SMS (no bloqueantes) y responde 201.
  - GET (auth): lista todas o `?date=YYYY-MM-DD`, orden fecha/hora DESC.
  - PATCH (auth): cambia estado por (fecha,hora); estados válidos: pendiente,
    confirmada, atendida, cancelada.
  - DELETE (auth): borra TODAS las citas.
  - PATCH `/:id` (auth, 2026-07-24): edita cualquier subconjunto de campos
    (nombre, telefono, correo, servicio, fecha, hora, estado). Solo valida
    FORMATO de fecha/hora — NO las reglas de reserva (pasado/domingo/slots),
    porque la cita ya existe (ese fue el bug del primer intento).
    409 si la nueva (fecha,hora) choca con otra cita (índice único parcial).
  - DELETE `/:id` (auth, 2026-07-24): borra una cita individual.
    La página Citas del panel tiene Editar (página completa, no modal) y
    Eliminar por fila.
- `routes/auth.js` POST /login: rate limit en memoria por IP (5 intentos / 15
  min, limpieza cada 60s), compara contra `ADMIN_PASSWORD`, emite JWT
  `{role:'admin'}` 8h con `JWT_SECRET`. Responde `remainingAttempts`.
- `utils.js`: slots 10:00–15:00 cada 30 min **incluyendo 15:00** (11 slots,
  `m <= totalMinutes`), validaciones de fecha (formato, no pasada, no domingo),
  middleware `requireAuth` (JWT, role admin). Desde 2026-07-20: `businessNow()`
  (fecha+minutos en America/Chicago vía Intl), `isSlotBookable(fecha, hora)`
  (mismo día exige anticipación: `LEAD_MINUTES=60` hasta el 2026-09-10, cuando
  el dueño lo bajó a **30 min**) y `isPastDate` usa la
  fecha del negocio, no la UTC del servidor. El POST de citas también valida
  `isSlotBookable` (no se puede saltar la regla con un POST directo).
- `validation.js`: solo campos obligatorios (nombre, telefono, servicio, fecha,
  hora). NO valida formato de teléfono ni que la hora de hoy ya haya pasado.
- `notifications.js`: notificaciones al crear cita (3 canales, no bloqueantes):
  SMS Twilio al dueño (`OWNER_PHONE`), **WhatsApp al dueño vía CallMeBot**
  (`sendOwnerWhatsAppNotification`, 2026-07-20 — mismo texto con *negritas*,
  GET `api.callmebot.com/whatsapp.php?phone/text/apikey`; requiere que el
  número destino haya activado el bot de CallMeBot alguna vez) y SMS de
  confirmación al cliente con dirección, STOP/HELP. `toE164` asume EE.UU. (+1).
  Si faltan credenciales, solo loguea y sigue.
  **Diagnóstico 2026-07-20:** las 4 vars Twilio están en Railway y las
  credenciales son VÁLIDAS (cuenta + número `+12052094654` verificados vía
  API), pero un SMS de prueba al dueño fue BLOQUEADO con **error 30034 (A2P
  10DLC)** — las operadoras de EE.UU. exigen registrar marca+campaña A2P
  para entregar SMS desde números locales. Mientras tanto el canal que SÍ
  llega es WhatsApp (prueba real encolada y aceptada el mismo día).
- `config.js`: env vars. Default inseguro `ADMIN_PASSWORD='admin123'`;
  `JWT_SECRET` obligatorio en producción (sale con error si falta);
  `CALLMEBOT_API_KEY` y `OWNER_PHONE` presentes pero **CallMeBot ya no se usa**
  (residuo de una integración anterior a Twilio).
- **Órdenes online conectadas al panel (2026-09-01):** la sesión de Stripe
  pide dirección de envío US (`shipping_address_collection`) y el webhook de
  `routes/checkout.js` guarda cada pago en la tabla `online_orders`
  (`stripe_session_id` UNIQUE como dedupe persistente, `items` JSONB, email,
  teléfono, dirección en una línea) vía `models/orders.js` — antes solo se
  mandaba SMS/WhatsApp y no quedaba registro. El panel las lee con
  `GET /x/s/orders` (`routes/adminOrders.js`, solo admin, solo lectura:
  los reembolsos se hacen en Stripe). El GET sincroniza automáticamente con
  Stripe antes de responder (máx. 1 vez por minuto, últimas 100 sesiones):
  auto-importa los pagos que falten con su fecha real de pago, así compras
  anteriores al webhook también aparecen sin intervención del usuario.
  **Órdenes/Envíos (2026-09-01, segunda fase):** la misma tabla aloja órdenes
  manuales de FB Marketplace (`stripe_session_id` pasa a nullable; `origen`
  website/fb_marketplace; `ship_status` pendiente→enviado→entregado;
  `tracking_number`/`carrier`/`tracking_id`). POST `/x/s/orders` crea la
  orden manual (total server-side); PATCH `/:id` guarda tracking (→ 'enviado'
  automático) o marca 'entregado' manual. `server/lib/tracking.js` integra
  AfterShip (plan gratis,
  aftership.com; **desde 2026-09-03 la API nueva 2025-07**: llaves `asat_*`
  con header `as-api-key` — la v4 vieja ya no las acepta; órdenes viejas sin
  `tracking_id` se auto-registran en el job y un tag nunca hace retroceder el
  estado): registra el tracking y un job cada 15 min en `index.js`
  marca 'entregado' cuando el paquete llega; sin key todo funciona igual pero
  el 'entregado' es manual. **Regla 24 h (2026-09-03):** sin proveedor (o
  mientras no reporta tag), el job marca 'InTransit' SOLO 24 h después de
  cargar el tracking (`online_orders.shipped_at`, sellado en
  `updateTracking` la primera vez); el correo de tránsito sale con la misma
  pasada. OutForDelivery/Delivered los pone el dueño a mano. **Correo de entrega manual (2026-09-14):** marcar 'entregado' a mano en el panel también dispara `sendDeliveredEmail` (mismo flag `email_delivered` — nunca duplica con el de la paquetería). Nueva página del panel `/ordenes`
  (`pages/Orders.jsx`): lista de envíos con badges de origen/estado y detalle
  siempre abierto con formulario de tracking — desde 2026-09-10 cada orden es
  su propia TARJETA (`.order-block`, borde+sombra+16px de separación; antes
  era una tabla de pares de filas y se veían pegadas una tras otra,
  queja del dueño) — formulario de nueva orden FB,
  polling de 30 s para reflejar cambios en tiempo real. Las FB también
  cuentan en Ventas/Dashboard (badge "FB Marketplace", costo 0). Facturas:
  el formulario ahora muestra el documento en vivo al lado (layout
  `.inv-editor`, sticky; `.inv-editor-form` se oculta en `@media print`).
  **Seguimiento público + correos (2026-09-01, tercera fase):** cada orden
  tiene `track_token` (48 hex, es la credencial del cliente). Página pública
  `track.html?t=<token>` (raíz; CSS inline propio — define `.hidden` porque
  `site-v3.css` no la tiene, y el bloque de tracking NO lleva `data-en`
  porque `i18n.js` pisaría el contenido dinámico): consulta
  `GET /api/track/:token` (`routes/track.js`, rate limit, sin email/teléfono)
  cada 30 s y muestra número de orden (`EST-{1000+id}`, derivado del id, sin
  columna), productos, total, dirección, progreso y carrusel de productos.
  Correos por Gmail SMTP (`server/lib/email.js`, nodemailer; env
  `GMAIL_USER`, `GMAIL_APP_PASSWORD` — contraseña de aplicación de Google —,
  `EMAIL_FROM`, `OWNER_EMAIL`; envía desde electronicservicetechnology@gmail.com
  que tiene el logo como foto de perfil → Gmail se la muestra al cliente):
  nuevo pedido (dueño +
  confirmación al cliente con el link), "va en camino" al guardar tracking,
  "en tránsito" y "entregado" (job AfterShip; flags `email_shipped/transit/
  delivered` para no reenviar). **Diseño de los correos (2026-09-02): van en
  INGLÉS, fondo blanco y logo negro** `assets/img/logo-black.png` (derivado de
  `logo-cruise.png` recolorando lo blanco a negro, el brazo dorado intacto;
  servido desde el sitio público). La confirmación lleva cada producto con
  foto y descripción (`catalog.enrichLineItems` agrega `img`/`desc` en inglés
  al JSONB de items en el webhook y en el sync de adminOrders) y el desglose
  Subtotal/Tax/Shipping/Total paid (las líneas Impuestos/Envío de Stripe se
  separan por nombre en `email.splitItems`). La confirmación adjunta el
  recibo PDF automáticamente (`autoInvoice` ahora
  se espera con `await` antes de mandar correos; el PDF sale de
  `invoices.createFromOrder` + `buildInvoicePdf`, y si falla el PDF el correo
  sale igual sin adjunto). Teléfono del pie de los correos: (385) 461-2042.
  (Historial: hasta 2026-05 se usó Resend; se eliminó porque no puede enviar
  como @gmail.com y Gmail SMTP muestra la foto de perfil del remitente.)
  **Facturas automáticas + PDF (2026-09-02):** cada orden nueva (web o FB)
  genera su factura sola (`invoices.order_id`, `createFromOrder`: buyer con
  nombre/email/teléfono/dirección de la orden, items tal cual — incluidas las
  líneas Impuestos/Envío —, tax_rate 0, payment 'tarjeta' web / 'otro' FB,
  fecha-hora America/Chicago, garantía 90 días, seller ElectronicST). El PDF
  del Bill of Sale se dibuja server-side con pdfkit
  (`server/lib/invoicePdf.js`, réplica del diseño del panel; logo
  `public/assets/img/logo-receipt.png` (2026-09-15: logo EST negro + brazo
  dorado de ChatGPT, recortado y limpiado con PIL) medido por cabecera PNG
  para no solapar; las cajas Service Provider / Client Information
  identifican cada dato con su etiqueta gris (NAME / PHONE NUMBER / ADDRESS /
  EMAIL) en grilla 2×2, y lo que no cabe en media columna (dirección/correo
  largos) baja a fila completa — mismo criterio en el InvoiceDoc del panel;
  SIN bloque de firmas ni Tax Rate, hora en 12h, y cada artículo con título en
  negrita + `desc` del catálogo debajo — `createFromOrder` guarda `desc` en
  los items de la factura), `GET /x/s/invoices/:id/pdf` lo descarga
  (botón "Descargar PDF" en la vista de factura) y
  `POST /x/s/orders/:id/send-invoice` lo adjunta en un correo al
  cliente (botón "Enviar factura por correo" en el detalle de la orden; las
  órdenes viejas crean su factura al vuelo aquí). Ventas y Dashboard suman 3 fuentes
  (reparaciones entregadas + mostrador + online; costo 0 en online porque el
  catálogo web no está ligado al inventario). En la tabla de Ventas, cada
  orden online tiene badge "online" y botón Detalle que expande cliente,
  email, teléfono, dirección de envío y artículos.

## 5. Backend Netlify (`netlify/functions/`) — legado/paralelo

- Storage: Netlify Blobs, store `appointments`, llave `fecha/hora`.
- `_lib/config.mjs`: timezone `America/Chicago`, openDays [1..6], 10:00–15:00,
  slotMinutes 30, y una lista de 14 servicios (incluye Consulta, Mantenimiento,
  Reparacion y otros como Factura, Pedido…).
- `slots.mjs`: devuelve TODOS los slots con flag `disponible` + `abierto`;
  filtra horas pasadas de hoy usando la TZ del negocio.
- `appointments-create.mjs`: honeypot, validación con regex de teléfono US,
  servicio contra lista, 409 si ocupado (cancelada libera el slot).
- `appointments-list.mjs` / `appointments-update.mjs`: auth por header
  `Bearer <ADMIN_TOKEN>` estático (`_lib/auth.mjs`). Sin login, sin JWT,
  sin rate limit, sin SMS, sin DELETE-all.
- `@netlify/blobs` NO está declarado en ningún package.json (raíz está vacío).

## 6. Divergencias Express vs Netlify (mismo frontend, dos lógicas)

| Aspecto | Express (Railway, vivo) | Netlify Functions (legado) |
|---|---|---|
| Último slot | **15:00** incluido (11 slots) | 14:30 (10 slots, excluye cierre) |
| "Hoy/pasado" | Hora local del servidor (Railway = UTC) | America/Chicago correcto |
| Hora pasada hoy | NO se bloquea (se puede reservar en el pasado de hoy) | Sí se bloquea |
| Slots response | solo libres | todos con `disponible` + `abierto` |
| Servicios | cualquier string | lista cerrada de 14 |
| Teléfono | sin formato | regex US |
| Auth admin | JWT 8h + rate limit | token estático |
| SMS | Twilio (dueño + cliente) | ninguno |
| DB | Postgres | Blobs |

El frontend funciona con ambos (usa `data.abierto` y filtra `s.disponible`;
los mensajes de "ocupado" coinciden), pero solo Express tiene `/api/auth/login`.

## 7. Variables de entorno

`server/.env.example`: `DATABASE_URL`, `ADMIN_PASSWORD`, `CORS_ORIGIN=*`,
`PORT=3000`, `CALLMEBOT_API_KEY=1367816` (¡parece una key real commiteada!),
`OWNER_PHONE=12055737840`, `TWILIO_ACCOUNT_SID/AUTH_TOKEN/SMS_FROM`.
`.gitignore` cubre `.env` y `node_modules` en ambos niveles.

## 8. Hallazgos de auditoría (candidatos a mejora)

1. **Doble backend y doble hosting config** (§2, §6): mantener dos lógicas
   divergentes es riesgo; hay que decidir una y borrar/congelar la otra.
2. **~~Bug de zona horaria en Express~~** (RESUELTO 2026-07-20): "hoy" se
   calculaba en la TZ del servidor (UTC en Railway) y se podía reservar una
   hora de hoy ya pasada. Ahora `businessNow()` usa America/Chicago en
   `isPastDate` y en la regla de anticipación (`isSlotBookable`, hoy 30 min),
   tanto en slots GET como en el POST. El frontend usa la misma TZ.
   OJO: el Netlify legacy (`slots.mjs`) sigue con su propia lógica vieja.
3. **Slot de cierre reservable:** Express permite reservar 15:00, la hora exacta
   de cierre (`server/utils.js:11`). Netlify no. Inconsistente con el horario
   publicado.
4. **Sin límite de anticipación en servidor:** el tope de 3 meses es solo
   client-side; POST directo acepta cualquier fecha futura.
5. **Campo `direccion` muerto:** existe en la tabla y en el SELECT del admin,
   pero el formulario nunca lo captura ni el INSERT lo guarda.
6. **Citas sin id estable:** PATCH usa (fecha,hora) como identidad; si se
   quisiera editar/reagendar habría que cambiar el modelo.
7. **Credenciales/secretos en repo:** `.env.example` incluye lo que parece una
   API key real de CallMeBot (`1367816`) y el teléfono del dueño; default
   `admin123`. Sin uso actual de CallMeBot → limpiar.
8. **Duplicación de CSS/tokens** en las 4 páginas claras (§3) y datos del
   negocio repetidos en 5+ lugares (§1): cualquier cambio de horario/teléfono
   exige tocar muchos archivos.
9. **Imagen pesada:** `assets/img/iphone-chapter.jpg` pesa ~613 KB (las demás
   27–165 KB). No hay optimización ni formatos modernos (webp/avif).
10. **Sin metraje SEO/social completo:** solo `description` en index/productos;
    sin Open Graph, sin favicon declarado, sin sitemap/robots (admin sí tiene
    `noindex`).
11. **Sin tests ni lint ni CI** en ninguna parte del repo.
12. **CORS `*` por defecto** y sin cabeceras de seguridad (CSP, etc.).
13. Detalles menores: `@netlify/blobs` sin declarar; `slots.js` de Express
    siempre responde `abierto:true`; teléfono del SMS del dueño sin formato.

## 9. Estado del repo y despliegue

- Rama `master`, working tree limpio.
- **A partir del 2026-07-19 el sitio completo se sirve desde Railway.** El
  backend Express en `schedule-system-est-production.up.railway.app` entrega
  el frontend estático desde `server/public/` y las APIs desde `/api/*`.
- Últimos commits relevantes:
  - `90bbdc3` — build script defensivo para `server/public/`.
  - `943a47d` — inclusión de `server/public/` en el repo para Railway.
  - `ac248bb` — iconos SVG en tarjetas de servicio.
  - `293686e` — fondo de citas ajustado en móvil.
  - `0bd0eb4` — Express sirve frontend completo.
- Vercel se retiró del stack (2026-07-22): `vercel.json` eliminado y Railway
  sirve frontend + API + bots. Falta mover el DNS del dominio a Railway.
- URL de producción:
  `https://schedule-system-est-production.up.railway.app`.

## 10. Preguntas abiertas para el dueño del proyecto

- ¿Retiramos también `netlify/functions/` y `netlify.toml` (ya obsoletos)?
- ¿El horario real es hasta las 3:00 p.m. (última cita 2:30) o se atiende a
  las 3:00?
- ¿Se quiere unificar el tema visual (todo oscuro estilo Apple o todo claro)?
- ¿~~Twilio está activo en producción o los SMS solo se loguean?~~ RESUELTO
  (2026-07-20): credenciales válidas y configuradas, pero los SMS se bloquean
  por falta de registro **A2P 10DLC** (error 30034). Falta registrar marca y
  campaña en Twilio Console para que entreguen.

## 11. Facturas (Bill of Sale) — 2026-08-29

- Nueva sección **Facturas** del panel (`/facturas`):
  `admin-app/src/pages/Invoices.jsx`.
- Tabla `invoices` en `server/db.js`: ligada a `sale_id` (venta de mostrador)
  o `repair_id` (reparación entregada), ambas con `ON DELETE SET NULL`;
  `items` es JSONB (foto de las líneas al emitir); el número se autogenera
  `EST-0001…` si no se da uno.
- Modelo `server/models/invoices.js` y rutas `server/routes/adminInvoices.js`
  (solo admin), montadas en `/x/s/invoices`.
- Desde `/ventas`, cada fila del detalle tiene botón **Facturar** que navega a
  `/facturas?venta=N` o `/facturas?reparacion=N` y prellena el formulario.
- El PDF es la **impresión nativa del navegador** (decisión del dueño, sin
  jsPDF ni dependencias nuevas): `.invoice-doc` + `@media print` en
  `styles.css` ocultan el shell y dejan solo el documento en tamaño carta.
  "Compartir" usa Web Share API si existe; si no, cae al diálogo de imprimir.
- Los datos del vendedor se recuerdan en `localStorage['est_invoice_seller']`
  para no reescribirlos en cada factura.

---

## 12. Seguimiento de reparaciones con número de rastreo — 2026-09-09

- El número de rastreo de una reparación es el del **repuesto en camino hacia
  el taller** (no del equipo de vuelta): columnas nuevas
  en `repair_tickets` (`server/db.js`): `customer_email`, `tracking_number`,
  `carrier` y `track_token` (48 hex; backfill automático con md5 en tickets
  viejos, mismo patrón que `online_orders`).
- Ficha del panel (`RepairDetail.jsx`): campo de correo del cliente y sección
  "Seguimiento del repuesto" (número + paquetería) con dos botones que
  GUARDAN la ficha antes de enviar:
  - **Correo:** `POST /x/s/repairs/:id/send-tracking` → plantilla
    `sendRepairTrackingEmail` en `server/lib/email.js` (inglés, mismo diseño
    premium; dice "the replacement part your <equipo> needs is on its way to
    us… track the package and the status of your repair", botón
    "Track my repair").
  - **WhatsApp:** wa.me con mensaje en español ya escrito (repuesto en camino,
    número de rastreo + link), sin backend.
- El link es `track.html?t=<track_token>` del ticket: `server/routes/track.js`
  ahora busca también en `repair_tickets` (por token y por número en
  `lookup/:number`) y devuelve el payload con `kind:'repair'` — mismo shape
  que una orden (el "producto" es el equipo, sin dirección → el mapa se
  oculta solo). En track.html la reparación cambia el título a "Seguimiento
  de reparación" y el texto del paso 0 ("tu equipo está en el taller; en
  cuanto el repuesto esté en camino…"). La vista de reparación mantiene el
  camión de entrada, pero la columna del centro cambia: en vez del mapa y la
  dirección de envío, una tarjeta "Tu reparación" (`#rpCard`) con la FOTO
  REAL del banco de trabajo del taller (`assets/img/repair-mat.png` — foto
  propia del dueño, ya venía con fondo transparente; PNG recortado al
  contenido con PIL). Y ENCIMA de la foto, una animación CSS en loop de 16 s
  (mismo día, petición del dueño): un destornillador BAKU BK-3332 dorado a
  escala real (foto del dueño, ya con fondo transparente; rotada 135° a
  vertical punta-abajo con PIL). NO gira (decisión final del dueño): se
  queda inclinado (rotate 20°) sobre cada tornillo y solo viaja de tornillo
  a tornillo; el movimiento lo dan los tornillos (giran, saltan y vuelan en
  arco al puñito de la esquina). Cada
  tornillo es foto REAL recortada del puñito del propio tapete,
  `assets/img/screw.png`.
  salta y vuela en arco hasta el puñito de tornillos de la esquina superior
  derecha del tapete, donde se apilan hasta el reset con fundido. Capa
  `.rp-stage` (inline-block pegado al tamaño renderizado de la foto, todo en
  % para alinear con la foto en cualquier pantalla); keyframes `rpDrv` +
  `rpS1-4`; `prefers-reduced-motion` = escena estática. NOTA HISTÓRICA:
  antes era una ANIMACIÓN de un iPhone
  al que le quitaban la pantalla (tornillos pentalobe, rotateY 3D, internos
  reales CC BY-SA) — el dueño la reemplazó por la foto real (2026-09-10) y
  se borraron sus assets (`iphone-repair*.png`, `iphone-internals.png`); resumen sin
  Subtotal/Shipping. ACTUALIZADO (diseño final del dueño): la IZQUIERDA
  queda la curva del estatus de la pieza para reparar (como en pedidos) y a
  la DERECHA va
  el ESTADO DE LA REPARACIÓN con el MISMO diseño de curva serpenteante
  (`#repairCurve`, `drawCurve` genérica con `points`; en móvil, barra
  horizontal) con las 5 etapas (de `repair_status` del payload): Recibido →
  En revisión → **Esperando el repuesto** → En laboratorio → Listo para
  recoger. La etapa del repuesto NO es manual: se deriva del rastreo de la
  pieza — con `tracking_number` cargado y `ship_tag` distinto de Delivered,
  la pieza va en camino (etapa actual 2); cuando la paquetería marca
  Delivered, la espera termina (etapa 3+). (Etiqueta corta "En laboratorio":
  la larga se cortaba en la curva SVG.) — SIN caja
  de fondo (`.track-side-repair-status` con `background: transparent; border: 0;
  padding: 0`, flota como la curva de la pieza) —, luego
  REPAIR SUMMARY (equipo + Abonado por el cliente + Restante por pagar, de
  `amount_paid` del payload) y TRACKING (número + link de paquetería).
  AUTO-TRACKING DEL REPUESTO (2026-09-10, petición del dueño): el estado de
  la pieza se actualiza SOLO por el número de rastreo — `repair_tickets`
  ganó `ship_tag`/`expected_delivery`/`shipped_at`/`tracking_id` (mismo
  vocabulario que `online_orders`); el PATCH del panel sella `shipped_at` y
  registra con USPS/AfterShip al cargar/cambiar el tracking; el job de 15
  min (`checkDeliveries`) también recorre `repairs.listPartsInTransit()` y
  aplica `tracking.applyRepairUpdate`; el webhook de AfterShip cubre tickets
  (`repairs.findByTrackingId`/`findByTrackingNumber`) y el SSE emite con id
  namespaced `rep:<id>` para no chocar con ids de órdenes. Sin keys aplica
  la misma regla de 24 h → 'InTransit'. CORREOS NUEVOS (mismo día): al
  cliente le llega "The part for your repair REP-1xxx has arrived" cuando la
  paquetería marca la pieza como Delivered (en `applyRepairUpdate`, flag
  `email_part_arrived`) y "Your repair REP-1xxx is ready for pickup" cuando
  el ticket pasa a 'listo' en el PATCH del panel (flag `email_ready`;
  incluye saldo pendiente y dirección/horario). Ese correo lleva botón
  "Book pickup appointment" → `book-appointment.html?pickup=repair&rep=REP-1xxx`
  (modo recogida: solo la tarjeta Pickup preseleccionada y caja con la
  referencia; la recogida es CON CITA, decisión del dueño) + link discreto al
  tracking. Además TODA cita nueva manda correo de confirmación al dueño
  (`email.sendNewAppointmentOwnerEmail` → OWNER_EMAIL, además del WhatsApp de
  siempre) y la anticipación mínima bajó de 1 h a 30 min
  (`LEAD_MINUTES` en utils.js, mismo cambio en el calendario del wizard y en
  los prompts de los bots). Preview verificado por el
  dueño: `server/scripts/send-repair-emails-preview.js` con `railway run`
  (la DATABASE_URL de Railway es interna — el script usa ticket de muestra).
  `.track-grid.repair` va DESPUÉS de la regla móvil base en el CSS porque
  empata en especificidad con `.track-grid.no-map` (las reparaciones siempre
  llevan .no-map: sin dirección) y la cascada la decide el orden.
- OJO (bug previo resuelto el mismo día): el `if (!token) return;` de
  track.html va AL FINAL del script; arriba dejaba `SVGNS`/`CARRIER_URLS` sin
  definir y la búsqueda por número salía con la página vacía.

---

## 13. Factura de reparación: ver y reenviar (correo/WhatsApp) — 2026-09-10

- En el detalle de cada reparación (página Reparaciones) hay 3 botones:
  **Ver factura**, **✉ Factura por correo** y **Factura por WhatsApp**.
- Si la reparación no tiene factura (se crea manual desde Ventas), el server
  la crea AL VUELO con los datos del ticket: `invoices.createFromRepair`
  (equipo+servicio como artículo, cliente del ticket, total = final_price o
  quoted_price). `invoices.findByRepairId` la busca; `listAll` de repairs ya
  trae `invoice_number` por subconsulta.
- Correo: `POST /x/s/repairs/:id/send-invoice` (solo admin) → PDF con
  `invoicePdf` + `email.sendRepairInvoiceEmail` (adjunto, botón "Track my
  repair"). Requiere `customer_email`.
- WhatsApp: `POST /x/s/repairs/:id/invoice-link` asegura la factura y
  devuelve `/api/track/<track_token>/invoice.pdf` — PDF PÚBLICO protegido
  por el track_token del ticket (`GET .../invoice.pdf` en `routes/track.js`);
  el panel abre wa.me con ese link en el mensaje. "Ver factura" usa el mismo
  link público (así no hace falta descargar el PDF con JWT).

---

## 14. Abonos en reparaciones y factura vinculada — 2026-09-10

- `repair_tickets` ganó `amount_paid` (abonado por el cliente) e `invoice_id`
  (puntero EXPLÍCITO a la factura elegida; sin FK porque `invoices` se crea
  después en db.js). El abonado se edita en la ficha (campo "Abonado por el
  cliente") y el detalle de la lista muestra "Abonado: $X (N%) · Restante: $Y"
  (total = final_price o, sin él, quoted_price).
- **Factura vinculada:** el detalle tiene un selector con las facturas libres
  o las del ticket (`PATCH /x/s/repairs/:id { invoice_id }`, valida que
  exista). Sirve para corregir duplicadas (p. ej. una auto-creada cuando ya
  había una manual sin ligar). `createFromRepair` ahora: usa el puntero si
  existe → si no, busca por repair_id y sella el puntero → si no hay, crea y
  sella. `listAll` devuelve el número con COALESCE(puntero, subconsulta por
  repair_id).

## 15. Nota pública del envío (punto verde) y caso Beverly — 2026-09-10

- `online_orders` ganó `ship_note` (ES) y `ship_note_en` (EN, opcional): nota
  pública del envío que track.html muestra en paréntesis bajo la etiqueta del
  paso ACTUAL de la barra, pintando ese punto de VERDE (#34c759, pulso verde
  incluido). Pensada para avisos puntuales ("Pequeño retraso, en camino").
  Reglas: bilingüe (cae al ES si falta el EN), se oculta cuando el pedido
  llega a Entregado, y en la curva SVG de PC la nota se envuelve por palabras
  en líneas de ≤20 caracteres bajo la etiqueta (sin ella se salía de la
  tarjeta). Se escribe a mano por SQL (sin UI de panel por ahora):
  `UPDATE online_orders SET ship_note='…', ship_note_en='…' WHERE id=N`.
  El payload público la expone en `publicOrder` (routes/track.js); las
  columnas se autocrean en db.js como el resto.
- Caso origen: orden #11 (Beverly Aldridge) — el dueño la había marcado
  'entregado' a mano pero el paquete sigue en camino. Se corrigió por SQL:
  `ship_status='enviado'` (ship_tag ya era InTransit) + la nota de retraso.
  OJO: los flags de correo de esa orden están en false porque Gmail estaba
  bloqueado (error 535); el job de 15 min reintenta el correo de tránsito en
  cada corrida mientras email_transit=false — comportamiento preexistente.
- Cómo correr SQL contra producción: `railway run` NO sirve en local
  (DATABASE_URL apunta a postgres.railway.internal, solo resoluble dentro de
  Railway). Se usa `DATABASE_PUBLIC_URL` del servicio Postgres:
  `DB=$(railway variables --service Postgres --kv | grep '^DATABASE_PUBLIC_URL=' | cut -d= -f2-)`
  y luego `DATABASE_URL="$DB" NODE_ENV=production JWT_SECRET=x ADMIN_PASSWORD=x node server/scripts/run-sql.js "…"`
  (las vars JWT/ADMIN son dummy: config.js las exige en production aunque el
  script solo use la base).


## 16. AfterShip muerto + robot local USPS + fix flags de correo — 2026-09-11

- **AfterShip dejó de funcionar:** la cuenta (plan "Essentials 100") perdió el
  acceso a la API — todo GET devuelve 403 "upgrade to a Pro plan". La llave
  `asat_*` sigue en Railway (decisión del dueño, no quitarla) pero es inútil;
  el job de 15 min del servidor solo loguea el error y no aplica nada.
- **USPS API oficial:** el portal de developers funciona, pero las credenciales
  (Consumer Key/Secret) solo se sacan en el COP: cop.usps.com/cop-navigator?wf=API
  → "My Apps" → crear app → sección Credentials. El dueño aún no logra obtenerlas;
  cuando lleguen: ponerlas en Railway + QUITAR AFTERSHIP_API_KEY (si ambas están,
  gana AfterShip en `lib/tracking.js`) y borrar la tarea `EST-USPS-Tracker`.
- **Mientras tanto: robot local `server/scripts/usps-scraper.cjs`** en el PC del
  dueño. No puede correr en Railway (Akamai bloquea datacenter; desde la
  residencia pasa). Chrome real (headless 'new') + perfil persistente
  `server/scripts/.usps-profile/` (cookies ayudan contra el bloqueo; la 1ª
  corrida headless sin cookies dio página en blanco, con perfil ya funciona).
  URL directa: `tools.usps.com/tracking/?qtc_tLabels1=N`. Parseo:
  `.tb-step.current-step` (`.tb-status`/`.tb-status-detail` → tag) y
  `.expected_delivery` (`strong.date` + `.month_year` → fecha). Aplica
  `tracking.applyUpdate` / `applyRepairUpdate` directo contra la base de
  producción (`.env` local en la raíz con `DATABASE_URL` pública + Gmail —
  gitignored). Los correos se envían desde el PC (mismo Gmail SMTP); el SSE
  local no llega a Railway, pero track.html hace polling cada 30 s, así que se
  actualiza igual. OJO: el job del servidor y el robot pueden correr a la vez
  sin conflicto (applyUpdate es idempotente y el tag nunca retrocede).
- **Programación:** Programador de tareas de Windows, tarea `EST-USPS-Tracker`,
  gatillos diarios 9:00 y 16:00 con StartWhenAvailable (si el PC estaba
  apagado corre al encender). Re-registrar:
  `powershell -ExecutionPolicy Bypass -File server/scripts/registrar-usps-tracker.ps1`.
  Log: `server/scripts/usps-scraper.log` (gitignored).
- **Fix `server/lib/email.js`:** `sendTrackingEmail`, `sendTransitEmail` y
  `sendDeliveredEmail` hacían `await sendEmail(...)` SIN devolver el resultado
  → los callers (`tracking.applyUpdate`, PATCH adminOrders) nunca marcaban los
  flags `email_shipped/transit/delivered` → correos duplicados en cada corrida
  (el "comportamiento preexistente" de la §15 era ESTE bug, no Gmail). Ahora
  devuelven `sendEmail(...)`/`false` como los demás senders.
- **Orden #11 (Beverly) actualizada por el robot:** expected_delivery =
  2026-09-14 (eta real de USPS; el paquete sigue InTransit, último evento
  "USPS in possession of item" 11-sep Pelham AL). El correo de tránsito sí
  salió en la 1ª corrida del robot (sin log de error) → `email_transit` se
  marcó a mano para no duplicarlo. También se actualizó el repuesto del ticket
  #283 (eta 2026-09-16).

## 17. Panel: tracking del repuesto EN VIVO en Reparaciones — 2026-09-12

- **Antes:** la barra del repuesto en la lista de Reparaciones (`PartShipBar`
  en `admin-app/src/pages/Repairs.jsx`) ignoraba `ship_tag`: con número
  guardado se quedaba SIEMPRE en "Enviado" y solo cambiaba con F5.
- **Ahora:** `partStep()` mapea el tag igual que Órdenes (InTransit → En
  tránsito, OutForDelivery → En reparto, Delivered) y la página abre un
  **EventSource por reparación con tracking activo** contra el stream público
  `GET /api/track/:track_token/stream` (el mismo de track.html; el server
  emite `rep:<id>` desde `tracking.applyRepairUpdate`). Al llegar el aviso se
  recarga la lista al momento. Se cierra el stream cuando la pieza llega
  (Delivered) o la reparación se entrega, y queda un polling silencioso de
  30 s de respaldo (patrón de Órdenes). Cero cambios de backend.
- Arnés visual: el mock del ticket 1 trae `ship_tag: 'InTransit'` y la
  intercepción responde `text/event-stream` a `/api/track/*/stream` para no
  ensuciar la consola.

## 18. Factura hecha a mano = venta — 2026-11-25

- **Bug:** crear una factura en `/facturas` solo insertaba en `invoices`.
  Ventas/Dashboard suman 3 fuentes (reparaciones entregadas, `sales`,
  `online_orders`) y las facturas NO son una de ellas → la factura nunca
  aparecía como venta ni descontaba inventario (el dropdown de productos
  solo copiaba nombre y precio, sin `item_id`).
- **Ahora:** la factura LIBRE (sin `sale_id`/`repair_id`/`order_id`) trae la
  casilla **"Registrar como venta"** (marcada por defecto al crear; sin marcar
  al editar, para facturas viejas que quizá ya cuentan por otro lado). Al
  guardar, `invoices.createWithSale` crea en UNA transacción la factura + su
  venta de mostrador (`sales.create` con `opts.client`): líneas con `item_id`
  (elegidas del dropdown) descuentan stock y guardan costo; texto libre va como
  concepto; impuesto/envío como líneas libres (venta = total de la factura);
  fecha/hora de la venta = las de la factura en hora de Chicago (también el
  movimiento de inventario). Sin stock → 409 con pista y rollback completo.
- `invoices.sale_generated` (columna nueva) marca que la venta la creó la
  factura: **editar** la factura rehace la venta solo si cambió algo que la
  afecta (artículos, impuesto, fecha, hora, pago — `updateWithSale`);
  **eliminar** la factura anula la venta y repone stock. Facturas hechas DESDE
  una venta (botón Facturar) quedan `sale_generated = false`: esa venta manda
  y no se toca.
- Anular la venta desde Ventas deja la factura como "Libre (sin venta)" (FK
  `ON DELETE SET NULL`). Las reposiciones usan motivo `venta anulada` (que
  `purchasesByMonth` excluye) para no inflar "Inversión (compras)".
- Ventas: `sales.listAll` trae `invoice_id`/`invoice_number`/`invoice_buyer`;
  la fila muestra "Factura EST-xxxx · cliente" y **Ver factura**
  (`/facturas?ver=N`) en vez de Facturar, para no duplicar facturas.
- Lista de Facturas: el origen ahora distingue `Orden #N` (antes las facturas
  automáticas de órdenes salían como "Libre").
- `withTransaction(fn, outer)` en `server/db.js`: reutiliza un client ya en
  transacción. Probado contra Postgres real (PGlite) + arnés visual (pasos
  64–66: factura nueva → aparece en Ventas → Ver factura).
- Facturas libres creadas ANTES de este cambio siguen sin venta: para que
  cuenten, Editar → marcar "Registrar como venta" → Guardar.

## 19. Dashboard y menú rediseñados — 2026-11-26

- **Por qué:** el dashboard viejo mostraba datos que no llevaban a ninguna
  acción ("Trabajadores: 2", "Total de inventario: 12" en unidades, una dona
  que comparaba ventas con reparaciones en curso y salía toda negra, gráfica
  de citas casi siempre vacía) y dejaba media pantalla en blanco. El menú era
  una lista de 11 opciones sin grupos, "Equipo" y "Trabajadores" se
  confundían y "Plano 3D" ocupaba lugar con "PRONTO".
- **Dashboard nuevo** (detalle en AGENTS.md): saludo con resumen del día,
  tarjetas de dinero con sparkline/meta/margen, "Necesita atención" con
  pendientes accionables, camino de las reparaciones, órdenes, próximas
  citas, ventas por tipo y últimas ventas. Cero cambios de backend.
- **Menú nuevo:** grupos Taller/Tienda/Equipo, numeritos de pendientes,
  botón "+ Nuevo" (`?nueva=1` en Ventas/Facturas/Reparaciones/Citas),
  "Equipo" → "Asistencia", sin "Plano 3D", barra fija abajo en ≤820px.
- Íconos propios duotono sin cuadro (decisión del dueño: "modernos y sin
  cuadro encerrado"); sin librerías nuevas. Dorado `--oro: #c8a24b` (el de
  los correos) pasó a `:root`.
- Gotcha: `innerText` respeta `text-transform`: las etiquetas de grupo del
  menú salen "TALLER" (el arnés compara sin mayúsculas).
- Arnés visual: pruebas nuevas de "Necesita atención", próxima cita →
  `/citas?fecha=`, barra de ventas, grupos/numeritos del menú y
  "+ Nuevo → Factura". Se quitaron las de la dona y la gráfica de citas.

## 20. Las 10 páginas del menú rediseñadas — 2026-11-26

- El dueño aprobó unas pantallas de muestra (en la página de muestra) y pidió
  "hazlo todo y publica". Detalle de cada página en AGENTS.md ("Páginas del
  menú: diseño común"). Sin cambios de backend; todas las funciones de antes
  siguen, algunas cambiaron de lugar (al detalle o al ⋯).
- Etiquetas sin cuadro en TODO el panel (`.badge*`, `.trend`, "Urgente" del
  dashboard): solo texto de color.
- Se construyó en paralelo por páginas (cada una con su CSS y prefijo para no
  chocar); piezas comunes en `PageHead/Tabs/MoreMenu/fechas.js`.
- Arreglos de paso: en teléfono (≤560px) `.content` no dejaba espacio para
  la barra fija de abajo; `.lcards` crecía con textos largos (scroll
  lateral) → `grid-template-columns: minmax(0, 1fr)`; el mock de gastos del
  arnés atrapaba el POST.
- Cambios de comportamiento a recordar: Ventas abre en "Mes" (antes Semana);
  Inventario "Todos" ya incluye agotados; Órdenes "entregadas este mes" es
  aproximado (no hay fecha de entrega en `online_orders`); en Trabajadores el
  interruptor pide confirmación al desactivar.
- Arnés: pruebas nuevas de "Siguiente paso" (Reparaciones), agenda con
  botones (Citas), casilla (Tareas), pestaña Agotados (Inventario), pestaña
  "Por mes" (Ventas) y detalle al tocar (Órdenes, Ventas, Facturas).

## 21. Íconos de línea limpia y un solo menú en el teléfono — 2026-11-26

- **Íconos:** el dueño dijo que los duotono (relleno dorado al 32 %, que en
  blanco se ve beige) "se ven feos, como antiguos, y el color no me gusta".
  Se quitó el relleno `.duo` de TODOS los íconos (Dashboard y menú): ahora
  línea limpia de un color (trazo 1.75). En Órdenes el reloj de "En camino"
  se cambió: caja = por enviar, camión = en camino, palomita = entregados.
- **Teléfono:** había dos botones que abrían el mismo menú lateral (☰ arriba
  y "Más" abajo) y al abrirlo se veían los dos menús a la vez. Se le
  mostraron 3 opciones dibujadas (barra + hoja, barra con + dorado al centro,
  solo menú lateral) y eligió la 1 con los botones de "Crear nuevo" en
  BLANCO (no dorados). En ≤820px el menú lateral ya no se muestra
  (`display: none`), sin ☰; "Más" sube `.mas-sheet`. En la computadora no
  cambió.
- Gotcha de la hoja: se queda montada y se esconde con `transform` +
  `visibility` (con retraso al cerrar para que se vea la animación) e
  `inert` cuando está cerrada, para que el teclado no entre en sus botones.
- Arnés: pruebas nuevas en tableta (sin ☰ ni menú lateral) y teléfono (abre
  la hoja, 4 botones blancos + 9 páginas, Citas navega y la cierra, Crear
  nuevo → Venta, cierra con Escape y tocando el fondo). Ojo: el texto de un
  ítem con numerito incluye el número ("2Citas").

## 22. Seguimiento de PEDIDOS rediseñado (track.html, vista sv-) — 2026-11-26

- El dueño lo fue eligiendo en la página de muestra (videos a 60 fps): mapa
  **blanco** (Standard monocromo de día) con las **vías en gris medio (B1)**,
  ruta **L1** (dorada continua con sombra suave), pines "D mejorada" (tienda +
  paquetería en insignia doble, foto del producto en la casa), mapa **más de
  lado** (inclinado y en diagonal), **barra C** (un ícono por paso), tarjeta
  con el **logo oficial y el color** de cada paquetería (excepción pedida al
  monocromo del sitio, §3), recorrido con 3 paradas, todo con animación
  suave y **sin el camión grande** en pedidos. Las reparaciones NO cambiaron.
- Descartado en el camino: mapa negro, rayitas animadas (no le gustaron),
  relieve 3D/colores en el mapa claro ("mejor mantén el blanco"), GIFs para
  mostrar animaciones (se ven a ~16 fps: usar video MP4 a 60 fps con ffmpeg
  de imageio-ffmpeg, cuadros dibujados a mano con jumpTo/WAAPI).
- **Bug del mapa resuelto:** el código esperaba el evento `load` de Mapbox,
  que espera TODAS las teselas; si una se colgaba, no se dibujaba la ruta ni
  los pines (lo vimos en pruebas: "a veces no salen los pines"). Ahora se
  espera `style.load` (con `load` y `isStyleLoaded()` de respaldo).
- Gotchas de Mapbox Standard: las capas propias se ven oscuras con la luz
  del estilo si no llevan `line-emissive-strength: 1`; las capas de vías van
  con `slot: 'middle'`; `line-trim-offset` necesita `lineMetrics: true`; los
  marcadores HTML: estilos en un hijo (`.x-in`), nunca `position` en el raíz.
- La llave de Mapbox solo funciona en el dominio real (URL restringida): para
  probar sin publicar, abrir `https://electronicservicetechnology.com/track`
  en Chrome de prueba e interceptar el documento y `/assets/*` con los
  archivos locales + `/api/track/*` con un pedido inventado.
- Nuevo en el servidor: `shop_settings` (clave→JSON) con `dropoffs` (oficina
  de cada paquetería, Ajustes del panel), `online_orders.delivered_at`, y el
  payload público con `shipped_at`, `delivered_at` y `dropoff`.

## 23. Chat inteligente de la página (botón 24/7) — 2026-11-28

El dueño pidió que el botón flotante 24/7 fuera "un chatbot inteligente".
Antes solo abría un panel con WhatsApp / SMS / Reservar cita.

- **Mismo cerebro que Instagram** (`server/ig-bot/src/ai.js`) con un canal
  nuevo `canalTipo: 'web'`: misma IA (Kimi, `OPENAI_*` de Railway), mismas
  herramientas (consultar_disponibilidad, crear_cita reales en el sistema de
  citas, enviar_fotos, solicitar_humano por CallMeBot) y misma persona
  (Ángela o Alex). TODO lo del canal web va detrás de `esWeb` en
  `construirSystemPrompt`; se comprobó que el prompt de Instagram y WhatsApp
  sale idéntico al de antes. Diferencias del canal web:
  - catálogo de la PÁGINA (`server/web-chat/catalogoWeb.js`: sale de
    `server/catalog.js` con condición, precio, "envío gratis", enlace a su
    página y stock del inventario por `invId`, refrescado cada 5 min) en vez
    de `config/catalogo.json` del bot (que estaba viejo);
  - responde en el idioma en que escribe el cliente (o el de la página);
  - cada mensaje llega con la nota `[Página: /ruta · idioma de la página: …]`;
  - teléfono OBLIGATORIO para agendar (≥10 dígitos) y, para escalar al
    supervisor, pide nombre y teléfono (en la web no se le puede escribir
    después al cliente); remite a WhatsApp/Llamar debajo del chat;
  - compras: carrito + tarjeta/PayPal con envío en EE. UU. o recoger en
    tienda; pedidos → `/track`; devoluciones → `/terms` (no prometer nada);
  - la persona se elige por hash de la sesión (`personaDe`), sin guardar en
    `personas.json` (los visitantes anónimos lo inflarían);
  - los avisos al dueño dicen "(chat de la página web)".
- **Servidor:** `server/web-chat/router.js` (ESM, con su `package.json`
  `{"type":"module"}`), montado en `server/index.js` como `/api/chat` con
  `import()` (si falla, la web sigue). `POST /mensaje` deja el turno
  "pensando" y devuelve su número; `GET /respuesta` es long-poll de 15 s
  (Vercel proxifica `/api/*` y una respuesta de la IA puede tardar);
  `POST /reiniciar` olvida la conversación. Límites: 30 mensajes/hora y
  120/día por IP real (`x-vercel-forwarded-for`), 400/hora por IP del proxy,
  80/día por sesión, 2000/día en total, 8 respuestas a la vez (2 por IP).
- **Página:** `assets/chat.js` reescrito (estilos autocontenidos, lo cargan
  todas las páginas menos `track.html`). Saludo fijo + sugerencias (en una
  página de producto, primero "¿Este equipo sigue disponible?"),
  "escribiendo…", **UNA sola burbuja por respuesta** (decisión del dueño,
  2026-11-28: el prompt web dice "UNA SOLA BURBUJA, no uses |||", el router
  junta con salto de línea cualquier `|||` que la IA mande igual, y las fotos
  van en cuadrícula DENTRO de esa burbuja), enlaces del sitio cortos
  (`/macbook-air-13`) y en la misma pestaña, `*negritas*`.
  **Diseño de los mensajes = opción 3** (elegida por el dueño 2026-11-29
  entre 5 en la página de muestra): la IA SIN burbuja ni borde, con su logo
  (`assets/img/chat-avatar.jpg`) en `::before` de `.chat-bot` y de
  `.chat-escribiendo` (puntitos dorados); el cliente en burbuja gris
  `#26262b` redondeada 20 px; separación de 14 px entre mensajes. Encaja con
  la regla de "nada encerrado". La URL del logo es absoluta (`/assets/…`)
  porque el CSS se inyecta igual en todas las páginas.
  **Botón flotante (2026-11-29):** el dueño vio 5 diseños y una gota de agua
  negra con estrella que cambia de forma, y al final prefirió el botón blanco
  de siempre ("24/7" + punto verde) con un ícono de soporte moderno →
  audífonos con micrófono (`ICO_SOPORTE`; el encabezado del chat sigue con
  el globo `ICO_CHAT`). Luego pidió quitar el punto verde y el "24/7": el
  botón queda como círculo blanco solo con el ícono (27 px). De 6 íconos
  (audífonos, globo con puntitos, dos globos, persona con audífonos,
  destellos, salvavidas) eligió el **3, dos globos**. Eligió la
  opción 4, que suma el **saludo**: globito
  blanco arriba del botón a los 4 s, una vez por visita (`sessionStorage
  ['est_chat_saludo']`; sin storage no sale), se va solo a los 12 s, × lo
  cierra, tocarlo abre el chat, y no sale si ya hay conversación o el chat
  está abierto.
  La conversación vive en `localStorage['est_chat_v1']` 24 h: sigue al
  cambiar de página y retoma una respuesta en camino. Con el chat cerrado,
  numerito dorado de mensajes nuevos. ↺ = empezar de nuevo. Pie: "Asistente
  con IA, puede equivocarse" + WhatsApp · Llamar. En teléfono el panel ocupa
  la pantalla y el textarea va a 16 px (iOS no hace zoom).
- **Prueba local sin producción:** arnés con una IA falsa compatible con
  OpenAI (que pide herramientas de verdad) + slots falsos + el router real +
  el sitio de `server/public`; `DATA_DIR(_IG)` a una carpeta temporal y SIN
  claves de CallMeBot/ElevenLabs. NUNCA correr `server/index.js` local con el
  `.env` de producción: arrancaría el bot de WhatsApp y chocaría con el de
  Railway.

## 24. Protección contra reclamos y contracargos — 2026-12-05

El dueño preguntó cómo protegerse de reclamos/contracargos falsos, vio la
muestra y aprobó las 5 piezas con 3D Secure desde $300 ("si").

1. **Términos al pagar con tarjeta** (`server/routes/checkout.js`):
   `consent_collection.terms_of_service: 'required'` + `custom_text`
   (casilla con link a `/terms` en es/en, y bajo el botón "Garantía de 30
   días… (385) 461-2042"). **Stripe solo la deja poner si la cuenta tiene el
   link de los términos en Ajustes → Datos públicos** (tarea del dueño). Si
   lo rechaza, `crearSesion` reintenta sin la casilla (deja la garantía y el
   3DS) y no la vuelve a intentar en 1 h; `GET /api/checkout/marca` →
   `terminos: {ok, error}` dice si ya funciona. OJO: `crearConMarca` ya no
   apaga la marca cuando el error es de términos/3DS/impuesto
   (`noEsDeMarca`); antes cualquier error la apagaba 1 h.
2. **3D Secure desde $300** (`TRES_DS_DESDE`, total aprox. con 4% + envío):
   `payment_method_options.card.request_three_d_secure: 'any'`. El banco
   del cliente pide código/app; si es tarjeta robada, el contracargo lo paga
   el banco (liability shift). El panel usa el mismo umbral.
3. **Panel → Órdenes → detalle → "Protección contra reclamos"**
   (`admin-app/src/components/OrderProteccion.jsx`, estilos `orn2-pt-*`):
   filas con ✓/! y barra dorada "N de M listos" → "Lista para defender ✓".
   Stripe: términos, 3D Secure (Apple/Google Pay cuentan como verificados;
   Klarna/Affirm = el riesgo es de ellos), tarjeta (CVC, código postal,
   riesgo Radar). PayPal: protección al vendedor + rastreo enviado. Todas:
   número de serie/IMEI (sale en la factura), fotos (cámara del teléfono,
   `compressImage` de `RepairDetail.jsx`, máx. 12, × para quitar con
   fundido), firma (solo ≥ $750, casilla "Lo envié con firma") y entrega.
4. **Datos** (`online_orders`): `serie`, `fotos` JSONB `[{file, at}]`,
   `con_firma`, `proteccion` JSONB. `lib/proteccion.js`:
   `leerStripe(sessionId)` lee la sesión con `expand:
   ['payment_intent.latest_charge']` → `{revisado_at, metodo, pagado_at,
   terminos_at, tres_ds ('verificado'|'intentado'|'fallo'), wallet, tarjeta,
   pais_tarjeta, cvc, postal ('ok'|'fallo'|null), riesgo, cargo_id}`; lo
   llaman el webhook, el sync del panel y el PDF; `completarPendientes()`
   rellena órdenes Stripe viejas (≤120 días, 10 por sync). PayPal guarda en
   el capture `proteccion.paypal = {proteccion (seller_protection.status),
   capture_id, pagado_at}`; al guardar tracking, `subirRastreoPayPal` hace
   `POST /v2/checkout/orders/:id/track` (USPS/UPS/FEDEX/DHL,
   `notify_payer:false`), guarda `rastreo_at/rastreo_numero` o
   `rastreo_error` (botón Reintentar en el panel). Pedidos PayPal viejos sin
   `capture_id` lo buscan en PayPal. `markEmailSent` ahora también guarda la
   fecha de cada correo en `proteccion.correos` (en una 2ª consulta aparte:
   si fallara, el flag que evita reenviar ya quedó).
5. **Paquete de evidencia** (`GET /x/s/orders/:id/evidencia.pdf`,
   `server/lib/evidenciaPdf.js`, pdfkit): en INGLÉS (lo lee el banco),
   encabezado negro con `logo-email.png` + línea dorada; arriba "Summary for
   the reviewer" y luego Transaction, Payment verification (relee Stripe),
   Terms, Shipping and delivery (con el link de la paquetería y la oficina
   de Ajustes), The exact unit shipped (serie + fotos JPG/PNG incrustadas) y
   Messages sent. Solo hechos guardados: lo que falta se omite. Un título de
   sección nunca queda solo al pie de una página.
- **Recibo:** `invoicePdf.js` imprime "Serial / IMEI:" en Sale Information
  si la orden tiene serie (`serieDeOrden`; `invoices.listAll` trae
  `order_serie` para el documento del panel).
- **Pruebas sin producción** (scratchpad, no en el repo): PGlite (Postgres
  en memoria) con `initDb` real + rutas reales con token firmado; Stripe y
  PayPal simulados. Nada real se creó en Stripe ni PayPal.
- **Tareas del dueño:** link de términos en Stripe (Datos públicos),
  descriptor "ELECTRONICST" con teléfono, reglas de Radar (bloquear CVC o
  código postal incorrectos), etiqueta con firma desde $750, identificación
  al entregar en tienda. Nunca cambiar la dirección de envío por mensaje.

## 25. Píxel de Meta en la página — 2026-12-05

El dueño estaba creando un anuncio en Meta (el píxel `601034095793091` salía
gris: sin actividad) y preguntó cómo conectarlo. Se le explicó que la
política de privacidad prometía "no usamos cookies de publicidad" y aprobó
("si") instalarlo y cambiar la política.

- `assets/pixel.js`: código base oficial de Meta + `autoConfig` apagado
  (Meta no adivina botones ni lee la página) + `window.estPixel(ev, datos,
  opciones)` y `window.estPixelVisita()`. No carga en `/track*` ni `/x/*`
  (además `track.html` no lo incluye), ni con `navigator.globalPrivacyControl`
  ni con `localStorage['est_px_no'] === '1'`.
- Eventos: PageView; ViewContent (id = `data-id` + `-<condición>`, igual que
  el carrito); AddToCart en `addItem` (cubre página de equipo, tarjetas y
  sugerencias del carrito); InitiateCheckout (`pixelPagar('card'|'paypal')`);
  Purchase en `success.html` (monto de `/api/checkout/session` o
  `/api/paypal/order`, productos del carrito leídos ANTES de vaciarlo,
  `eventID 'compra-<id>'` para deduplicar si algún día se agrega la API de
  conversiones, una sola vez por pago con `sessionStorage`); Schedule al
  confirmar una cita (solo el tipo: servicio técnico / recoger compra /
  recoger reparación — nunca nombre, teléfono ni el REP); Contact al tocar
  WhatsApp/sms/tel (incluye los del chat).
- `success.html`: guarda `{sid, pp, items}` en `sessionStorage['est_pago']`,
  quita la query con `history.replaceState` y DESPUÉS manda la visita; al
  recargar sigue mostrando el resumen y no repite la compra.
- Política de privacidad (fecha propia 5 dic. 2026 con `doc['fecha']` en
  `armar.py`; términos sin cambios): resumen, sección 03 "Cookies y lo que se
  guarda en tu navegador" (qué manda el píxel y qué NO: nombre, correo,
  teléfono, dirección; no en el seguimiento) + botón "No compartir mis
  visitas con Meta", uso de datos, Meta en "Con quién compartimos", "No
  vendemos tus datos" y el derecho a apagarlo. `armar.py` ya pone
  navidad.css/js y pixel.js en el head (antes le faltaba navidad: regenerar
  habría quitado la Navidad de las legales).
- Prueba (scratchpad `pw/pixel-prueba.cjs`): librería REAL de Meta con sus
  envíos a facebook.com/tr interceptados (no le llegó nada a Meta). OJO:
  Meta ignora navegadores automáticos — la prueba usa un user agent normal y
  oculta `navigator.webdriver`, si no, no sale ningún evento.
- **API de conversiones (mismo día):** el dueño generó el token y pidió
  "hazlo tú". `server/lib/metaCapi.js` → `POST graph.facebook.com/v24.0/
  601034095793091/events` con `event_name Purchase`, `event_id
  'compra-<id>'` (igual que el píxel: Meta deduplica), `action_source
  website`, `user_data` SOLO `client_ip_address` (1a de x-forwarded-for: la
  pone Vercel), `client_user_agent`, `fbp`, `fbc` — sin correo/teléfono
  (la política dice que no se mandan; si algún día se quiere mejor
  "calidad de coincidencia" con correo/teléfono cifrados, hay que cambiar la
  política primero). Los datos del navegador se toman al EMPEZAR a pagar:
  Stripe → metadata `px_fbp/px_fbc/px_ip/px_ua` (o `px_no`), PayPal →
  `pendingCarts[...].nav` (o la petición del capture). `cart.js` manda
  `nopx: !window.fbq`; también cuenta el header `Sec-GPC: 1`. Se llama desde
  el webhook (solo si la orden se insertó), el sync del panel (pagos de ≤6
  días) y el capture de PayPal. Nunca lanza.
  Token en Railway como `META_CAPI_TOKEN` (puesto con `railway variable set
  --stdin`, NUNCA en el repo). `META_TEST_EVENT_CODE` opcional para ver las
  compras del servidor en "Probar eventos". Al validar: el token NO puede
  leer el píxel (GET → "Missing Permission"), pero sí mandar eventos (un
  POST sin `event_name` responde "event_name is required" = autorizado, y
  no registra nada). **OJO:** esa prueba SÍ aparece en Diagnóstico de Meta
  como "Envía parámetros event_name válidos" (s2s_missing_event_name, 1%,
  5 dic.) y asusta al dueño; no volver a validar así — usar
  `META_TEST_EVENT_CODE` con un evento completo.
- **Coincidencias avanzadas automáticas (2026-12-07, decisión del dueño):**
  prendidas en el Administrador de eventos (correo, nombre, ciudad/estado/
  código postal, país, etc., cifrados por Meta en el navegador) PERO con
  "Número de teléfono" APAGADO — la política promete no compartir el
  teléfono ni el permiso de SMS. `privacy.html` lo explica (contenido.py,
  párrafo "Píxel de Meta"). Si alguien vuelve a prender el teléfono, hay que
  cambiar la política (y romper la promesa de SMS): no hacerlo.
- **InitiateCheckout por el servidor (2026-12-06):** Diagnóstico pedía
  "cobertura" de la API de conversiones para InitiateCheckout. `cart.js`
  (`pixelPagar`) crea el id `ini-<base36>` y lo usa como `eventID` del píxel
  Y lo manda en el pedido (`ini`) a `/api/checkout` y
  `/api/paypal/create-order`; el servidor, tras crear la sesión/orden, llama
  `metaCapi.inicioPago` (`event_source_url` /cart, valor = subtotal de
  productos) con el mismo id → Meta deduplica. `metaCapi.idInicio` valida
  `^ini-[a-z0-9]{8,40}$`. La política de privacidad lo dice ("cuando
  empiezas a pagar y cuando compras…").
- **Feed del catálogo (mismo día):** el anuncio de catálogo mostraba
  productos viejos de un catálogo de Shopify. Se creó
  `GET /api/meta/catalogo.csv` (`server/routes/metaFeed.js`, montado en
  `/api/meta`; por Vercel pasa con el rewrite `/api/*`). Columnas: id, title
  ("Nombre (Condición)"), description (descEn + condición + garantía de 30
  días + envío; "Illustrative photo of the model." en las fotos de
  `assets/img/macbooks|ipads/`), availability, condition (`used`, `new` si la
  condición es Nuevo), price ("950.00 USD"), link (página), image_link,
  brand (por el nombre), item_group_id (página), product_type (por
  `data-cat`). Solo ids con tarjeta en `/products` (lee
  `server/public/products.html`, 5 min en memoria) y foto existente.
  `?fotos=reales` = sin fotos de Apple (11 renglones hoy vs 83).
  OJO (hallazgo): `hp-15-pentium` está en `/products` y aparece disponible
  (sin sku en inventario) pero NO está en `server/catalog.js`: el pago en
  línea lo rechaza. `hp-15-i5-13`, `ipad-10-2022` e `ipad-air-1` tampoco
  están en el catálogo, pero tienen stock 0 (salen como vendidos).

## 26. Tienda en Shopify — 2026-12-06

El dueño abrió una tienda de Shopify (plan Basic, `cg0hek-pn.myshopify.com`) y
pidió que quedara IGUAL a esta página, con el nombre ElectronicST y en el
subdominio `shop.electronicservicetechnology.com` ("shop", no "tienda"; nombres
y rutas en inglés). Todo lo de Shopify vive fuera del repo, en
`C:/Users/josma/Desktop/ElectronicST-Shopify` (su `LEEME.md` explica carpetas y
comandos); aquí solo se anota lo que afecta a este proyecto.

- **Tema "ElectronicST":** copia tal cual `site-v3.css`, `productos.css`,
  `producto.css`, `carrito.css`, `pie.css`, `valores.css`, `cierre.css`,
  `carrusel.css`, `cobertura.css` y los scripts `site.js`, `i18n.js`, `pie.js`,
  `carrusel.js`, `productos.js`, `producto.js`, `cobertura.js`, `vt.js` (con
  prefijo `est-`). Lo propio de Shopify es `est-tienda.js`: hace lo de
  `cart.js` (ícono con contador, "✓ Agregado", mini-carrito, página del
  carrito) pero con el carrito y el cobro de Shopify. **Si cambia el diseño
  aquí, hay que copiarlo allá.**
- **Equipos:** `scripts/extraer-catalogo.cjs` lee `products.html` y la página
  de cada equipo de este repo (Chrome sin JavaScript: español del HTML, inglés
  de `data-en`) y `scripts/cargar-productos.mjs` los crea en Shopify con el
  mismo enlace (`/products/<slug>`), título y descripción base en inglés, y el
  español + ficha en el campo `custom.est`. Condiciones = variantes; SKU = id
  de `server/catalog.js`. Inventario: mismo cruce `data-inv` ↔ `/api/stock`.
- **Envío:** perfil general $16 y perfil "Free shipping" para los equipos con
  `data-ship="0"` (lo mismo que hace `cart.js`).
- **No se pasaron:** reseñas (no verificadas), Navidad, chat con IA, caja de
  código de descuento (`welcome26` no existe en Shopify) ni el píxel propio.
- **DNS (Vercel):** CNAME `shop` → `shops.myshopify.com` y TXT
  `shopify_verification_shop` (verificación de Shopify). La llave de Mapbox de
  "Visítanos" acepta el dominio y sus subdominios, pero no `*.myshopify.com`:
  ahí el mapa sale como foto de respaldo.
- **Dos catálogos, dos inventarios:** nada se sincroniza solo. Un equipo
  vendido en Shopify no se descuenta aquí ni al revés.

## 27. Página "En vivo" del panel (como el Live View de Shopify) — 2026-12-06

El dueño pidió ver en el panel quién visita la página "justo ahora", como el
Live View de Shopify. Se armó propio (sin Shopify ni Google Analytics) y,
entre 3 estilos de muestra, eligió el **A "inmersivo oscuro"**.

- **Página pública → servidor:** `assets/vivo.js` manda pulsos chiquitos con
  `sendBeacon` (text/plain, sin preflight) a `POST /api/vivo`
  (`server/routes/vivo.js`): `ver` (ruta sin parámetros + `h1`/título; en la
  1a página de la sesión también el sitio de donde llegó y `utm_source`),
  `sigo` (cada 30 s solo con la pestaña a la vista y al cambiar
  `est_cart`), `pago`, `compra` (con monto) y `salir` (pagehide). Sesión = 30
  min sin actividad (`est_vivo_s`); visitante = `est_vivo_v` (si se crea, la
  sesión es "primera vez"). No corre en `/x/*`, con `navigator.webdriver` ni
  en el navegador del dueño (`est_vivo_yo`, lo pone el panel al entrar: mismo
  dominio por el rewrite de Vercel).
- **Servidor:** responde 204 siempre y nunca hace esperar a la página.
  Descarta robots por user-agent (OJO: Chrome headless manda el `salir` con
  "HeadlessChrome" y se descarta — en pruebas locales no aparece, es normal),
  limita 90 pulsos/min y 40 sesiones nuevas/h por IP. Ciudad, región, país y
  lat/lon salen de los encabezados que pone Vercel (`x-vercel-ip-city`
  codificada, `-country-region`, `-country`, `-latitude`, `-longitude`); la
  IP NO se guarda. Sin Vercel delante (local o `www` directo a Railway) queda
  "Ubicación desconocida" y sin punto en el globo. **Verificar tras el primer
  deploy que llegue la ciudad.** Fuente: `utm_source`/sitio anterior/
  navegador de Instagram o Facebook (FBAN/FBAV/Instagram en el UA).
- **Base:** `site_sessions` (una fila por sesión: ciudad, aparato, sistema,
  fuente, landing, página actual, páginas, carrito, pagando, compró, monto) y
  `site_views` (una por página vista, para "Lo más visto"). Día = fecha de
  inicio en hora de Chicago. Se borran a los 90 días (al arrancar + cada
  12 h). "Ahora" = pulso en los últimos 2 min y sin `salir` (o con `salir`
  hace menos de 8 s: así cambiar de página no hace parpadear a nadie).
- **Panel (`EnVivo.jsx`, prefijo `viv-`):** `GET /x/s/vivo` cada 5 s (pausa
  con la pestaña oculta) + ventas de hoy con la MISMA definición que Ventas y
  el Dashboard (se recargan cada minuto y AL INSTANTE si llega una venta).
  Página negra (única oscura del panel, decisión del dueño): el globo ocupa
  todo el fondo (sticky) y las tarjetas de vidrio oscuro flotan a la
  izquierda (`margenIzq` 300 corre el globo a la derecha). 4 números
  (visitantes ahora, ventas de hoy, sesiones con curva por hora, compras web),
  "Ahora en tu página" (tocar = el globo vuela a su ciudad y la ilumina),
  "Cómo compran hoy" (visitaron → carrito → pagar → compraron), por ciudad,
  de dónde llegan, nuevos/recurrentes, teléfono/computadora, lo más visto.
  Avisos en vivo sobre el globo (máx. 3, se van a los 7 s) comparando cada
  lectura con la anterior. **Venta nueva ("lluvia de chispas", opción 5 del
  dueño entre 6 animaciones probadas):** aviso con filo dorado y un brillo;
  "Ventas de hoy" y "Compras web" se encienden en dorado y sus dígitos ruedan
  como odómetro (`Odometro`); la cámara encuadra la tienda (3659 Lorna Rd,
  `TIENDA` en EnVivo.jsx) y la ciudad, un cometa viaja por el arco soltando
  chispas doradas y al llegar estalla en polvo dorado (partículas en
  pixeles de pantalla, máx. 420, luz aditiva "lighter"); la marca aparece con
  rebote y la cámara vuelve. Las compras que ya estaban al abrir la página
  NO hacen el estreno (solo entran). Todo entra y sale suave
  (`useListaSuave`, `Num`, `Odometro`); `prefers-reduced-motion` lo deja
  quieto.
- **Globo (`pages/vivo/Globo.jsx`):** canvas a mano (sin librerías),
  proyección ortográfica, ~6,000 puntitos de una malla hexagonal de 1.5°
  (`tierra.js`: bits en base64, generado por `admin-app/scripts/
  generar-tierra.py` desde Natural Earth 1:50m, dominio público). Arrastrar
  con inercia, rueda/+/− para acercar, Centrar, pantalla completa; si nadie
  lo toca 7 s se mece ±9°. Los puntitos crecen máx. 3 px al acercar.
- **Rendimiento (2026-12-06, el dueño lo vio lento y a tirones):** medido con
  `admin-app/.visual-test/vivo-fps.cjs` (cuadros/s reales en Chrome, normal y
  con CPU ×4). Pasó de 19–28 a 60 cuadros/s quieto y ~58 meciéndose. Claves,
  NO deshacerlas: (1) **sin `backdrop-filter`** en nada que quede encima del
  globo (el blur se recalculaba en cada cuadro) — tarjetas y avisos usan
  fondo casi opaco con degradado; (2) la esfera y los puntitos van en un
  **lienzo aparte debajo** (`.viv-lienzo-fondo`) que solo se repinta si el
  globo se movió ¼ px (a resolución 1 mientras la cámara se mueve); el
  lienzo de arriba solo pinta lo animado; (3) lienzo a máx. 1.5 de nitidez;
  (4) latidos CSS con `::after` + transform/opacity (no box-shadow); textos
  que cambian con fundido de SOLO opacidad (el blur repintaba); (5) chispas
  con sellos (`drawImage`); (6) la página no se vuelve a dibujar si la
  lectura de 5 s no trae cambios visibles (se ignora `visto`); (7) **modo
  liviano automático**: si el promedio pasa de 22 ms por cuadro 1.5 s, se
  quitan vaivén y vuelo de cámara al vender y salen menos chispas.
  Visitantes nuevos entran con rebote + un "ping" dorado; al irse se
  achican (por tiempo, no por cuadros).
- **Pruebas:** `admin-app/.visual-test/vivo.cjs` (local) captura PC,
  teléfono, avisos, foco, venta nueva en 3 momentos y carga.
  `vivo-video.cjs` graba videos a 60 cuadros/s: corre la página en CÁMARA
  LENTA (reloj de JS parcheado + `Animation.setPlaybackRate` a 1/4) mientras
  el screencast de Chrome guarda cuadros, y luego se arma el MP4 tomando 60
  cuadros por segundo de tiempo de la página (ffmpeg de `imageio-ffmpeg`,
  instalado aparte, no es dependencia del proyecto). `run.cjs` ya espera 10 páginas en "Más" (En vivo primero).
- **Privacidad:** `privacy.html` (vía `contenido.py`, fecha propia 6 dic.)
  explica las "Estadísticas de visitas (nuestras)" y el número al azar.

- **2026-12-07 — Ubicación por estado + carga fluida** (dueño: "salía
  Ubicación desconocida", "se ve lento al cargar/al llegar una visita", "no
  entiendo Visitantes de hoy"):
  - El rewrite `/api/*` de vercel.json a Railway NO pasa los encabezados
    `x-vercel-ip-*` → todo salía sin lugar. Ahora `POST /api/vivo` lo atiende
    la **función de Vercel `api/vivo.js`** (las funciones ganan al rewrite),
    que lee estado/ciudad/lat/lon y los reenvía a Railway como `x-est-*` (+
    `x-est-ip`). En www (Railway directo) `assets/vivo.js` manda el pulso al
    dominio principal. Lugar = ESTADO en español (`server/lib/estadosUS.js`,
    también su centro si no hay punto); la ciudad solo como "cerca de…".
    "Visitas por estado" agrupa por país+estado; los puntos del globo, un
    punto por estado en el promedio de sus visitas.
  - `VIVO_CLAVE` (opcional, en Railway Y en Vercel): con ella el servidor
    usa la IP que manda la función para los límites; sin ella combina IPs y
    hay un tope general de 150 sesiones nuevas/min. A mí el clasificador no
    me dejó ponerla (configuración de producción): la pone el dueño.
  - Fluidez (medida en el Chrome del dueño, 1620×945 a 2×, con
    `.visual-test/vivo-servidor.cjs` — OJO: las rutas de API son `/x/s/`,
    no `/x/s`, o sirve JSON en vez de la página): antes carga 48 c/s con
    tirones de 100 ms y visita 46; ahora 57/60/58/56. Causas: el globo
    giraba mientras la página se armaba (ahora espera `listo` + 4 cuadros
    parejos), los puntitos en 2D costaban ~30 ms por cuadro a 2× (ahora
    WebGL), la esfera y 4 lienzos de sellos se recreaban en cada cuadro del
    zoom de entrada, `Num` formateaba con toLocaleString 60 veces/s
    (ahora un Intl compartido y solo cuando cambia el número), y el
    ResizeObserver forzaba layout con getBoundingClientRect.
  - "Visitantes de hoy" → "Quiénes entraron hoy": "N personas distintas
    entraron…" y dos preguntas con barra (¿primera vez? / ¿qué aparato?);
    los aparatos ahora cuentan personas (antes visitas, no cuadraban).

## 28. Garantía de 90 días — 2026-12-07

El dueño subió la garantía de **30 a 90 días** "en la página y todo donde
esté": equipos (páginas de producto, `products.html`, inicio, carrito,
`cart.js`, Navidad, términos, casilla y nota del cobro en `checkout.js`, feed
de Meta, chat con IA `server/ig-bot/src/ai.js`, facturas por defecto
`90-Day Limited Warranty` en `models/invoices.js` e `Invoices.jsx`, scripts
`rehacer.py`/`agregar_*.py`) **y reparaciones** (`repair-terms`).
- Se quedan en 30 días a propósito: la devolución "si no es como se
  describe" (términos) y el plazo para contestar pedidos de privacidad.
- `evidenciaPdf.js` muestra la garantía que el cliente aceptó al pagar:
  30 días antes del 2026-12-07 06:00 UTC, 90 después (no cambiar pedidos
  viejos a 90).
- Las facturas ya hechas guardan su texto; solo las nuevas dicen 90.
- La tienda Shopify (fuera del repo) también se pasó a 90.

## 29. Dashboard oscuro + teléfono como la app de Shopify — 2026-12-07

El dueño pidió "el dashboard cómo debería verse" → se le mostró el mismo
Dashboard con el estilo de "En vivo" y le gustó (PC). Luego: "en teléfono
que se vea como Shopify". **Error a no repetir:** la primera versión del
teléfono la armé con la ayuda escrita de Shopify (una cuadrícula 2×2 chica)
y no se parecía nada ("así no se ve en Shopify"). Con sus capturas de la
app real se copió pieza por pieza (ver AGENTS → Dashboard y Menú):
- Inicio: franja negra con pestañas deslizables + gráfica + píldoras, y la
  hoja clara con la actividad (`DashboardMovil.jsx`, `.dash-movil`).
- Barra flotante y menú ☰ de pantalla completa animado (`MenuTel.css`).
- El arnés (`run.cjs` §3/§3a) ya revisa la barra y el menú nuevos.
- Fotos de muestra con reloj fijo (3 pm Chicago): `.visual-test/dash-oscuro.cjs`
  y `dash-tel.cjs`. El aviso de `run.cjs` "Ventas de hoy NO cuenta la venta
  de mostrador" sale de madrugada (mocks de "hace 5 h" caen en ayer): no es
  un error del panel.

**Computadora como Shopify (mismo día, después):** el dueño: "el dashboard
faltó en pc, ponlo como shopify". Se abrió SU tienda Shopify en su Chrome y
se midió con JS (menú #0a0a0a, hoja blanca a 4px con esquinas de 16px,
letra de 13px, franja de números arriba con su tarjeta de gráfica, globo de
"Live visitors", título de 28px centrado, tarjetas "Continue building").
Quedó: `DashboardPC.jsx`/`.css` (`.dash-shop`) y `MenuPC.css` (marco y menú
para TODAS las páginas ≥821px; la barra de título se esconde). Lo oscuro de
PC se quitó. Fotos: `.visual-test/dash-pc.cjs` (1620×945, como el Chrome
del dueño).

**Oscuro + caja del asistente (mismo día):** ya publicado lo de Shopify, el
dueño pidió "que sea dark theme como la página de En vivo y debe estar para
escribirle al robot ahí, como Shopify" y, con una captura del tooltip de la
gráfica de Shopify, "debe hacer esto con el mouse también". Quedó: PC oscuro,
caja tipo Sidekick (`PedirAsistente`) que le habla a la burbuja por el evento
`est:asistente`, y la `Grafica` con mouse/dedo (tarjetita que se pasa al otro
lado cerca del borde; en el teléfono `touch-action: pan-y` para no trabar el
scroll).

## 30. Asistente del panel (la burbuja de accountingplatform) — 2026-12-07

Pedido: "lo que tiene el proyecto de accountingplatform, ese bot lo quiero
igual pero para mi panel completamente y puede hacer todo lo que le pida".
Mapa de archivos en AGENTS → "Asistente del panel".

**Igual que allá:** la parte visual se COMPILÓ de los `.ts` originales
(`orb`, `buddy`, `guide`) con el TypeScript de ese proyecto, para no
reescribirla a mano; los cambios propios del panel están marcados "(Panel)".

**Distinto de allá, a propósito:** allá la burbuja hace una lista cerrada
de tareas con los botones de la app. Aquí "todo lo que le pida" no cabe en
guiones por formulario, así que las acciones las hace el SERVIDOR con la
misma API del panel (llamadas http internas con el token del dueño) y la
burbuja vuela por el menú hasta la página y se para junto a lo creado
("Listo: …"). "Enséñame" sí es como allá: lleva y marca dónde tocar
(el botón negro `.ph-act .btn-primary` o la tarjeta) y espera al dueño.

**Trampas del modelo (Kimi k3 por OPENAI_BASE_URL):**
1. En la memoria va la respuesta CON su `reasoning_content`; sin él, en la
   siguiente pregunta deja de pensar y de usar herramientas.
2. A veces contesta "Okey, empiezo…" sin llamar la herramienta (4/6 sin
   arreglo). Red de seguridad en `cerebro.js`: si promete sin herramienta,
   un aviso como mensaje `user` y la vuelta siguiente con
   `tool_choice: 'required'` → 6/6, y 14/14 en otras órdenes.
3. Notas internas (lo que preparó, cómo salió) como role `system` "Nota del
   panel: …": si van dentro del texto del asistente, las imita y escribe
   "[Preparé: …]" en vez de llamar la herramienta.
4. Al llamar `ir_a` la herramienta contesta "todavía no está ahí" (si no,
   dice "ya estás en…").
5. `fetch` de Node se niega a ciertos puertos ("bad port", p. ej. 4190):
   `panel.js` usa `http`.

**Seguridad:** lo que escriben los clientes (nombres, notas, direcciones)
son datos, nunca órdenes (está en el prompt). Borrar y la herramienta
abierta `api_panel` nunca se hacen al momento (siempre el toque). Nada de
contraseñas, usuarios, dinero ni borrados en grupo.

**Pruebas (no se commitean):** `.visual-test/asis-servidor.cjs` (IA real +
mocks del arnés en :4190, sin JWT ni base) y `asis-prueba.cjs pc|tel
[grabar]` (cuenta de ventas, cita directa, tracking, ir a una página; con
`grabar` deja cuadros + `esperas` para el video). El arnés `run.cjs` revisa
que la burbuja abra su chat y cierre con Escape.

## 31. Sin WhatsApp: solo mensaje de texto al (385) 461-2042 — 2026-12-07

El dueño: "no habrá WhatsApp, sino solo mensaje de texto al 3854612042".
Se encontró que el bot de WhatsApp de Railway estaba DESCONECTADO (pedía el
QR una y otra vez) y que en la PC del dueño seguía una copia vieja de julio
(carpeta Contacts del usuario, PM2 "whatsapp-bot") rota ("makeWASocket is not
a function", 37,450 reinicios). Cambios:
- Página: el cierre `.ci` del inicio y de las 40 páginas de equipos, el
  carrito, `products.html`, el permiso de mensajes de la cita, el pie del
  chat ("Mensaje de texto", ya no "WhatsApp · Llamar": el número no recibe
  llamadas) y las legales (`contenido.py` → `armar.py`).
- Bots: el chat de la página e Instagram (mismo cerebro) mandan a mensaje de
  texto; `ig-bot/config/negocio.json` daba el teléfono VIEJO (205) 573-7840 →
  (385) 461-2042, solo mensajes.
- Panel: `abrirMensaje(tel, texto)` en `RepairDetail.jsx` (sms: con el texto;
  iPhone/Mac separan con "&", el resto con "?") en Reparaciones, Citas,
  Facturas y Clientes.
- Servidor: el bot de WhatsApp ya no arranca (solo con `WHATSAPP_BOT=on`).
- Tienda Shopify: `est-cierre.liquid`, `cart.liquid`, `collection.liquid`
  subidos al tema en vivo.
- Se quedan a propósito: los avisos internos al dueño por CallMeBot
  (WhatsApp a su número) y "WhatsApp" como fuente de visitas en En vivo.

## 32. Avisos de venta "Orden nueva #…" (como Shopify) — 2026-12-07/08

Mapa en AGENTS → "Avisos de venta". Lo que no es obvio:
- **Web Push sin librerías:** el panel no agrega dependencias sin permiso, así
  que VAPID y el cifrado aes128gcm (RFC 8291) están hechos con `crypto` de Node
  en `server/lib/avisos.js`. El cifrado se verificó byte a byte con el ejemplo
  del RFC 8291 §5 (`_cifrar` acepta llave y sal fijas solo para esa prueba).
- **iPhone:** el push solo llega a la app instalada desde Safari ("Agregar a
  inicio") con el manifiesto nuevo; un ícono agregado ANTES de este cambio abre
  como página normal y hay que borrarlo y volver a agregarlo.
- El service worker no cachea nada (no intercepta pedidos) para no romper el
  panel; vive en `/x/` para que su alcance cubra `/x/<slug>` y pueda pasarle el
  aviso a la ventana visible (así no sale dos veces con el sonido).
- El número de orden (1000 + id) es nuevo: antes las órdenes no tenían número
  visible.
- El sonido es propio (Web Audio): cajón, campanita y monedas. No copiar el de
  Shopify.

## 33. Facturas de servicios por hora (y el diseño que se queda) — 2026-12-14

Dueño: "moderniza los invoices" y "créame un invoice de que hice un panel
administrativo de productos de la página: $100, colócalo por hora y desglosa
el desarrollo y la integración". Cliente: CCS58IMPORT (la emite ElectronicST).
- Se probó un diseño "moderno" (franja negra arriba, De/Para sin cajas, total
  grande; commit 18d77fa) y el dueño lo rechazó: "se ve muy genérico, mantén
  el diseño de la factura que trabajamos con Electronic". Se volvió al
  recibo de siempre (logo negro + cajas) en el panel y en el PDF; de lo nuevo
  se quedaron solo las funciones: Recibo/Factura (`doc_kind`, título INVOICE),
  secciones con horas y subtotal, detalle en gris y líneas por hora.
- El PDF ahora mide cada fila (el detalle puede ocupar varias líneas; antes
  eran 34 pt fijos y se encimaba) y pasa a otra hoja la caja de artículos o
  las de garantía/notas si no caben.
- `doc_kind` es columna con DEFAULT 'receipt' (las viejas siguen igual).
- Las facturas automáticas (órdenes y reparaciones) ponen el teléfono
  (385) 461-2042; antes el viejo (205) 573-7840.
- EST-0037 (CCS58IMPORT, $100, registrada como venta): 3 horas a pedido del
  dueño → Development 2 h a $35/h (panel de productos; inventario y stock) +
  Integration 1 h a $30/h (integración con la página y publicación). Nota
  "Paid in full."; pago sin especificar.

# ElectronicST — Mapa del proyecto (Schedule-System-EST)

Tienda Apple + servicio técnico en Hoover, AL. Sitio 100% en español (rutas en
inglés). Este archivo es el mapa rápido: **lee aquí primero, no explores el
repo para ubicar cosas**. Para detalle profundo (historial de decisiones,
bugs resueltos, advertencias) consulta `MEMORIA.md` — y actualízalo cuando
cambies estructura, flujos o convenciones.

## Arquitectura y despliegue

- **Sitio público:** HTML/CSS/JS estático en la raíz, sin bundler ni framework.
- **Panel de gestión (back-office):** React 18 + Vite en `admin-app/`.
- **Backend:** Express + PostgreSQL en `server/` → despliega en **Railway**.
- **Vercel** sirve el frontend estático (dominio `electronicservicetechnology.com`)
  y proxifica `/api/*` y `/x/*` → Railway (`vercel.json`).
- `netlify/` y `netlify.toml` son **legado inactivo**: no tocar salvo limpieza.
- Rama de trabajo: `master`.

## Mapa de ubicaciones exactas

### Sitio público (raíz)
- Páginas: `index.html`, `products.html`, `macbook-air-13.html`,
  `iphone-15-pro.html`, `book-appointment.html`, `cart.html`, `success.html`,
  `track.html` (seguimiento público del pedido del cliente: `?t=<track_token>`,
  consulta `/api/track/:token` cada 30 s y en tiempo real por SSE; **animación de entrada del camión**
  (vista cenital con foto real `assets/img/truck-top.png`, flip horizontal
  para mirar a la derecha: aparece la línea de dashes (sin caja ni fondo,
  directo sobre la página) → el camión entra y frena → aparece la caja
  dorada → se sube atrás y se esconde (z-index bajo la foto) → rebote de
  suspensión → prenden las luces (resplandor difuminado con blur, sin
  formas simétricas) → queda conduciendo en loop; se salta con
  `prefers-reduced-motion`; los datos se revelan al arrancar); **barra de 5
  pasos con puntos en las puntas** (Creating label 0% → Shipped 25% → In
  transit 50% → Out for delivery 75% → Delivered 100%; círculos CENTRADOS
  sobre la línea (el relleno pasa por detrás y cada círculo salta con pop
  cuando la barra lo alcanza — delays escalonados); el paso actual pulsa
  lento y suave; la animación del camión y los datos entran con fundido
  fluido (doble rAF + clase .in, nunca de golpe); un fallo transitorio del
  API nunca muestra "Order not found" si ya hay datos); **vista de REPARACIÓN
  (payload con `kind:'repair'`): el camión se queda igual, pero la columna
  del centro cambia — en vez del mapa y la dirección de envío, una tarjeta
  "Tu reparación" (`#rpCard`) con la FOTO REAL del banco de trabajo del
  taller (`assets/img/repair-mat.png`: tapete de silicona azul-gris con el
  teléfono desarmado y las herramientas — foto propia del dueño, ya viene
  con fondo transparente; el PNG está recortado al contenido con PIL y lleva
  drop-shadow; en PC `max-height: 500px`; OJO: `.rp-card .rp-anim` lleva
  width:100% porque sin ella max-width:100% de site-v3.css puede encoger la
  imagen) y, SOBRE la foto, una **animación CSS en loop de 16 s** (capa
  `.rp-stage`, inline-block que se ajusta al tamaño renderizado de la foto y
  posiciona todo en %): un **destornillador BAKU BK-3332 dorado** (foto del
  dueño, `assets/img/screwdriver.png` — ya venía con fondo transparente;
  rotada 135° a vertical punta-abajo con PIL; `width: 5.2%` ≈ tamaño real
  vs el teléfono). NO gira (decisión del dueño): se queda inclinado
  (`rotate(20deg)`) sobre el tornillo y solo viaja de tornillo a tornillo —
  el movimiento lo dan los tornillos, que al ser desatornillados giran,
  saltan y vuelan en arco hasta el puñito de tornillos de la esquina
  superior derecha del tapete, donde se quedan apilados hasta el reset con
  fundido; cada tornillo (`.rp-screw`) es foto REAL recortada del propio
  tapete (`assets/img/screw.png`); keyframes `rpDrv` (solo posición) +
  `rpS1-4`; `prefers-reduced-motion` deja la escena estática. Hasta 2026-09-10 era una animación de un iPhone al que le quitaban
  la pantalla (assets CC BY-SA ya borrados — ver MEMORIA.md)**; título
  "Seguimiento de reparación", badge "Reparación REP-1xxx", resumen sin
  líneas Subtotal/Shipping y "Total de la reparación"; **en reparación la
  tarjeta de estado de la izquierda se titula "Estado de la pieza para
  reparar" y la de rastreo "Rastreo de la pieza"** (lo que viaja es el
  repuesto ordenado para reparar el equipo, no un paquete al cliente); el
  título de la página es fijo ("Order tracking", sin nombre del producto); **el badge bajo
  el título muestra la fecha estimada de llegada** ("Llega el jue, 8 may" /
  "Arriving Thu, May 8" — de `expected_delivery` de AfterShip; si la fecha
  estimada ES HOY (hora del negocio, America/Chicago) dice "Llega hoy" /
  "Arriving Today"; "Entregado" al
  llegar; si no hay fecha, el número de orden como antes) y la página se
  actualiza en tiempo real por SSE (`/api/track/:token/stream`); **layout PC de
  ancho completo (máx. 1240px) en 3 columnas: Rastreo a la izquierda (300px),
  mapa de ruta al centro con la dirección de envío debajo del mapa, y resumen
  del pedido a la derecha (340px)** (el
  mapa es **Mapbox GL JS oscuro** (`dark-v11`, token público `MAPBOX_TOKEN`
  en el propio archivo): geocodifica tienda y destino, dibuja la ruta con la
  Directions API y encuadra el trayecto completo con `fitBounds`
  (padding 70, maxZoom 10); sin dirección o si Mapbox falla se oculta; en ≤980px todo
  cae a una columna: mapa+dirección → resumen → rastreo), **resumen tipo
  recibo** (productos con foto/desc + Subtotal/Tax/
  Shipping FREE-o-cobrado/Total — las líneas Tax/Shipping del JSONB se separan
  por nombre en el JS, textos dinámicos bilingües vía `window.EST_LANG`);
  **página compacta SIN SCROLL en PC** (≥981px: `footer` oculto y
  `.track-wrap` con `height: calc(100vh - 70px)` en flex-column — la grilla
  llena el alto disponible y las curvas de estado/el mapa absorben el
  sobrante vía flex con `min-height` bajo; en pantallas PC de <880px de alto
  la altura vuelve a auto con scroll natural para no recortar nada). **En
  reparación la grilla es 2 filas: IZQUIERDA la curva "Estado de la pieza
  para reparar" + debajo "Rastreo de la pieza"; CENTRO la foto del banco de
  trabajo; DERECHA la curva "Estado de la reparación" (SIN caja de fondo:
  `background: transparent; border: 0; padding: 0`, flota sobre la página
  igual que la curva de la pieza — decisión del dueño) + debajo el resumen**
  (`grid-template-rows: minmax(0,1fr) auto`, áreas `"status map rstatus" /
  "tracking map summary"`; en móvil la columna es: estado de la reparación →
  FOTO del tapete → estado de la pieza → resumen (muestra "Abonado por el
  cliente $X (N%)" con el porcentaje del total, como el detalle del panel) →
  rastreo — decisión del dueño 2026-09-10); **vista previa del link en
  WhatsApp: `og:image` con la tarjeta de presentación del negocio
  (`assets/img/logo-link.png`, 1200×630 — la imagen "cruise business card
  (4)" del dueño: logo EST blanco + brazo dorado + ELECTRONICST sobre la
  tarjeta oscura; el favicon del navegador sigue siendo el logo blanco)**;
  CSS inline propio — define
  `.hidden`, que
  `site-v3.css` no tiene;
  enlazada desde el menú principal como "Mi pedido" / `data-en="My order"` en
  todas las páginas — sin token muestra el bloque `#trackNoToken` con
  **formulario de búsqueda por número de rastreo** (`GET
  /api/track/lookup/:number`, mismo payload público), no el error),
  `terms.html`, `repair-terms.html`, `privacy.html` (legales, rehechas
  2026-11-30 con `assets/legal.css|js`: garantía de 90 días (era de 30 hasta el 2026-12-07), servicio técnico,
  privacidad con los proveedores reales — se generan con un script, ver
  MEMORIA.md §3; cambia español Y `data-en`).
- **track.html — PEDIDOS con la vista nueva (2026-11-26, prefijo `sv-`):**
  lo de arriba sobre el camión, la curva, las 3 columnas y el mapa oscuro
  aplica SOLO a REPARACIONES (`kind:'repair'`, `#trackBody`, sin cambios).
  Los pedidos usan `#shipView`: mapa **Mapbox Standard monocromo de día**
  (`config.basemap` lightPreset day + theme monochrome, sin etiquetas) a todo
  lo ancho + capa propia de vías en gris medio (`sv-vias`, streets-v8), ruta
  dorada L1 (`sv-pend` tenue + `sv-sombra/sv-oro/sv-filo` con
  `line-trim-offset` para lo recorrido), pines HTML: tienda + paquetería
  juntas en insignia doble si quedan cerca (si no, separadas), foto del
  producto en la casa, etiquetas numeradas; cámara inclinada (62° teléfono /
  55° PC) girada para que el viaje cruce en diagonal; en reparto se acerca a
  la ciudad del cliente; entregado = toda dorada + palomita. Encima: hoja negra
  en el flujo de la página (teléfono: al desplazar "sube" sobre el mapa fijo)
  o panel flotante fijo a la izquierda (PC ≥981px): cuándo llega, **barra C**
  (5 íconos, anillo que late, verde con `ship_note`), tarjeta con el **logo
  oficial y color de cada paquetería** (`assets/img/carriers/<c>-card.svg` /
  `-badge.svg`; USPS azul, UPS café, FedEx morado, DHL amarillo — excepción
  pedida al monocromo) con copiar/abrir, **recorrido** (tienda → oficina de
  Ajustes → casa, con `created_at`/`shipped_at`/`delivered_at`) y recibo. Todo
  entra animado (mapa desde arriba → inclina, la ruta se dibuja, pines con
  rebote, hoja/panel desliza) y cada cambio en vivo (SSE/30 s) se anima;
  `prefers-reduced-motion` lo deja quieto. Sin dirección o si Mapbox falla →
  `body.sv-nomap` (la hoja sola). OJO: el mapa espera `style.load`, NO `load`
  (`load` espera todas las teselas y una colgada dejaba el mapa sin ruta).
- **Portada (`index.html`):** el inicio va en este orden (dueño,
  2026-11-27): **título ARRIBA de la laptop → video → descripción y botones
  abajo**. El video `assets/video/hero-home.mp4` (H.264 sin audio, fondo
  negro, fundido desde negro solo al inicio) va dentro de `.hero-content`, a
  lo ancho (`--hero-video-w`, no `cover`), se **reproduce UNA sola vez** y se
  queda en el último cuadro (sin capa oscura encima). **Primero se ve solo el
  video y las letras entran cuando le faltan 0.7 s** (`.hero-espera` esconde
  los `.h-in`; respaldo a 3.5 s si no arranca y tope de 6 s). Toda la portada va con **fondo negro puro** (`<body
  class="fondo-negro">`: sin la seda ni el resplandor gris de los capítulos;
  las demás páginas siguen con la seda). Detalle en `MEMORIA.md` §3.
- **Visítanos (2026-11-29):** reemplazó "Dónde operamos" (MapLibre) en
  `index.html` (`#visitanos`), con `assets/cobertura.css|js` (prefijo `cb-`):
  mapa de Mapbox **en vivo y liviano** a lo ancho (estilo clásico `dark-v11`
  recoloreado de noche + edificios 3D sencillos; NO el estilo Standard, que
  trababa la página) con tarjeta oscura bilingüe (abierto/cerrado en vivo,
  número (385) 461-2042 solo mensajes, Cómo llegar Apple/Google Maps). El mapa
  se crea y aparece cuando el cliente llega, la cámara baja, cae el punto, sube
  la luz dorada con la dirección arriba y luego gira despacio (pausa fuera de
  pantalla, no se reinicia). OJO: en el teléfono, al hacer scroll la barra
  del navegador cambia el alto y dispara `resize`: solo un cambio de ANCHO
  reacomoda el mapa y nunca durante la bajada (antes `jumpTo` la paraba en
  seco). Detalle en MEMORIA.md §3.
- **Navidad (elegido por el dueño 2026-12-01: "A + C" + arbolito):**
  `assets/navidad.css|js` (prefijo `nv-`), en el `<head>` de las 48 páginas
  con menú (navidad.js SIN defer, tras i18n.js; navidad.css tras
  site-v3).
  **Se prende sola del 1 dic. al 6 ene. (hora de Hoover) y se apaga sola**;
  `?navidad=1`/`=0` para probar (se recuerda en la visita). Arbolito dorado
  con estrella que titila junto a "ElectronicST" del menú (pseudo-elementos
  de `.brand > span`, entra creciendo solo en la 1a página de la visita:
  `html.nv-entra`); portada: "✦ Temporada de regalos ✦" sobre el título y
  "Pide antes del 16 de diciembre…" bajo los botones (en absoluto: la
  portada no se mueve ni un pixel); **nieve SOLO en la página de inicio**
  (dueño 2026-12-05; del 1 al 5 de dic. estuvo en todas): lienzo fijo `.nv-nieve` (z-index 55:
  encima del contenido, debajo del menú/barras 60, chat 120 y mini-carrito
  130; `pointer-events: none`) con puntitos, copos de seis puntas que giran y
  copos grandes desenfocados, profundidad al hacer scroll, pausa con la
  pestaña oculta; aparece al terminar las letras de la portada (fundido
  2.4 s la 1a vez de la visita, 0.8 s después); **Guía de regalos** tras la
  franja de la portada: equipos disponibles por precio (≤$300, $300–600,
  >$600, de /products + /api/stock) → `/products?hasta=300` etc.
  (`productos.js` filtra por `desde`/`hasta`, línea "Hasta $300 · Ver
  todos ×" y baja sola, suave, a los equipos) y los 3 pasos de envío.
  `LIMITE = 16` (USPS Ground Advantage 2026: 17 dic.); del 17 al 24 dice
  "recógelo en la tienda", del 25 al 6 "Felices fiestas" sin fecha.
- **Página de productos (`products.html`, rediseño aprobado 2026-11-29):**
  `assets/productos.css|js` (prefijo `pr-`), fondo negro puro: encabezado con
  4 razones, filtros con números armados con lo disponible (abre en "Todos"),
  "Ordenar por" (recomendados = `data-orden`, o precio), tarjetas como las del
  carrusel del inicio con botón redondo de carrito (`.pr-carro.add-cart-card`,
  lo maneja `cart.js`), 2 por fila en el teléfono, "Vendidos recientemente" al
  final y cierre "¿No encuentras lo que buscas?" (mensaje de texto + cita). Lo vendido
  sale de la cuadrícula SOLO con `/api/stock` (stock 0) o `data-vendido="1"`;
  ya no usa `stock-sync.js` ni la `.cta-banner`. Para agregar un equipo: copiar
  un `<article class="pr-card">` con sus `data-*` (cat, inv, orden, precio…).
- **Íconos estilo B "sólidos dorados" (2026-11-29, elegido por el dueño):**
  rellenos de dorado `#c8a24b` con el detalle (palomita, manecillas,
  puntitos, ruedas) RECORTADO con una `<mask id="icb-…">` (se ve el fondo que
  haya detrás); sin cuadrito. Están en "Visítanos", en "Por qué ElectronicST"
  y en la franja de confianza de `products.html`. Usar los mismos en lo nuevo
  (OJO: el id de la máscara debe ser único por ícono distinto en la página).
- **"Por qué ElectronicST" del inicio (opción A del dueño):** reemplazó las 4
  cajas `.values` ("Guidance in Spanish"…) por `.va` (`assets/valores.css`):
  título "Compra y repara con confianza." y 4 columnas sin cajas con líneas
  doradas (Originales y revisados · Garantía de 90 días · Reparación experta ·
  En inglés o español) con íconos sólidos dorados; 2 y 2 en el teléfono;
  entrada con `.reveal`.
- **Cierre de citas del inicio (2026-11-29, opción A del dueño):** la vieja
  `.cta-banner` del inicio (logo grande, 3 botones iguales, QR siempre, "sigue
  disponible", SMS al (205)) se cambió por `.ci` (`assets/cierre.css`): un
  solo botón "Reservar cita", el mensaje de texto al (385) 461-2042 como
  enlaces, QR solo en la computadora — **blanco suelto sobre el negro, sin
  tarjeta** (`assets/img/qr-citas-blanco.svg`, pedido del dueño; QR invertido:
  lo leen las cámaras de iPhone/Android, no algunas apps viejas) —, brillo dorado; entra uno tras otro con
  el `.reveal` del sitio (`--d`). OJO: las páginas de cada
  producto siguen con su propia `.cta-banner` (textos distintos y SMS al (205)).
- **Footer de TODAS las páginas (2026-11-30, opción B del dueño):**
  `<footer class="pie">` + `assets/pie.css|js` (prefijo `pie-`, autocontenido
  porque citas/términos/privacidad no cargan `site-v3.css`): enlaces grandes
  (Productos, Mi pedido, Reseñas, Reservar cita), dirección + horario con
  "Abierto ahora/Cerrado" en vivo + "(385) 461-2042 · Solo mensajes", el
  nombre "ElectronicST" gigante que se desvanece en dorado, y © año · Términos
  · Privacidad · pago seguro · envío a todo EE. UU. Si agregas una página,
  copia el mismo bloque y enlaza `pie.css`/`pie.js`. Detalle en MEMORIA.md §3.
- **Páginas de cada producto (39, opción A del dueño "Compra clara", 2026-11-30):**
  `assets/producto.css|js` (prefijo `pp-`). Las 13 originales las armó
  `server/scripts/producto/rehacer.py` desde la página vieja (textos es +
  data-en, fotos, precio, badge, selector de condición, botón `#addToCart`);
  el script salta las que ya tienen el diseño nuevo — para cambiar su diseño
  hay que editarlas a mano o adaptar el script. Fotos con miniaturas
  (deslizables en el teléfono), panel fijo con precio, "Agregar al carrito"
  principal + "Agendar visita", logos de pago y confianza; "Lo que tiene" en
  lista sin cajas; otros equipos desde `/products`; el cierre `.ci` del inicio;
  barra fija de compra en el teléfono. `stock-sync.js` sigue marcando
  Vendido/Queda 1 por `data-inv` (en `.pp-top`).
  **12 MacBook nuevas (2026-12-05):** Air/Pro 2019–2026 según disponibilidad
  de generaciones, conservando las Pro 2019/2020 existentes. Sus datos y
  precios por Bueno/Muy bueno/Excelente viven en
  `server/scripts/producto/agregar_macbooks.py` (`--imagenes` regenera las
  fotos); las 12 tarjetas van primero en `/products` y solo las dos 2026 se
  destacan en el inicio. Fotos oficiales de Apple marcadas visiblemente como
  ilustrativas (no unidades usadas reales), envío gratis y 36 ids en
  `server/catalog.js`. **Sin `invId` ni stock creado en el panel:** el cobro
  funciona, pero no descuenta inventario y el costo queda 0 hasta vincularlas.
  Precios y detalle en `MEMORIA.md` §3.
  **2 MacBook Pro táctiles (2026-12-06, mismo script):** la MacBook Pro con
  pantalla PROLED XDR (OLED Touch, M5 Pro) de 14" y de 16"
  (`macbook-pro-14-touch-2026`, `macbook-pro-16-touch-2026`): van ANTES de la
  M6 en `MODELOS`, así salen primero en `/products` y en el carrusel (que ahora
  destaca las cuatro 2026). Su foto sale del visor de la portada
  (`assets/img/product-viewer/hero.avif`, con `'fondo': (0, 0, 0)`: fondo negro
  y sin recortar) y se arma con `--imagenes=slug1,slug2` sin tocar las demás.
  6 ids más en `server/catalog.js` (42 de MacBook). Precios en `MEMORIA.md` §3.
  **12 iPad nuevas (2026-12-05, mismo sistema):** iPad 2019/2020/2021,
  Air 2020/M1/M2/M3/M4 y Pro M1/M2/M4/M5 (todas 11"/10.x" Wi-Fi),
  conservando las iPad existentes. Datos y precios en
  `server/scripts/producto/agregar_ipads.py` (`--imagenes` baja las fotos a
  `assets/img/ipads/`); van tras las MacBook en `/products` (bloque
  `IPADS_NUEVAS_*`, `data-cat="tablet"`), 36 ids más en `server/catalog.js`,
  igual **sin `invId`** (no descuentan stock). No se destacan en el inicio.
- **Al tocar "Agregar al carrito" (opción A del dueño, 2026-11-30):** el
  botón (y la barra del teléfono) se pone dorado con "✓ Agregado" 2 s, una
  fotito del equipo vuela en curva al ícono del carrito — en el teléfono al
  botón del menú, porque ahí el carrito vive en el menú cerrado — que da un
  saltito, y se abre el mini-carrito (~0.7 s). `animarAgregar` en `cart.js`
  (+ `.atc-ok` en `producto.css`); reemplazó la bolsa vieja de 2.6 s
  (`flyToCart`, borrada). Toques seguidos = una sola vez. Los botones
  redondos de las tarjetas usan `quickAddCard` (sin cambio).
- **Regla del dueño (2026-11-30): lo que entra con animación SE QUITA con
  animación; nada aparece, cambia ni desaparece de golpe.** En el carrito:
  el mini-carrito se cierra suave (el fondo se aclara y se desenfoca poco a
  poco animando `background-color` + `backdrop-filter` — NO `opacity`, que
  quitaba el blur de golpe —, el contenido se desvanece y el panel sale con
  curva suave); el scroll se bloquea con `scrollbar-gutter: stable` para que
  la página no brinque; el "✓ Agregado" vuelve con fundido (`.atc-fundido`);
  el código en el cajón solo cambia precio/subtotal/mensaje
  (`refrescarCajon`, sin redibujar ni recargar PayPal). Ayudantes en
  `cart.js`: `cambiarSuave` (textos y totales), `ponerMsg` (mensajes) y
  `moverSuave` (FLIP: lo que se queda se desliza). Úsalos en lo nuevo.
- **La foto viaja (transición de elemento compartido, 2026-11-30):** cada foto
  de producto lleva `style="view-transition-name: prod-<página>;
  view-transition-class: producto"` en `products.html`, en el carrusel del
  inicio, en la foto principal de su página y en "otros equipos"; al tocarla
  crece hasta la página del producto y al volver regresa a su tarjeta (CSS en
  `site-v3.css`). El nombre debe ser ÚNICO en cada página. `productos.js`
  arma la cuadrícula al instante al volver con "atrás".
  **2026-12-01 (dueño: "abre cuadrada y después se le ponen las esquinas" y
  "al hacer atrás la página se reinicia"):** `assets/vt.js` (en el `<head>`
  SIN defer de index, products y los 39 productos — `pagereveal` sale antes
  del primer cuadro) deja que SOLO viaje la foto del producto que abres o
  del que regresas, y le pone el nombre a su CAJA (`.pr-media`/`.pc-media`/
  `.pp-foto`) para que viaje con su etiqueta y su degradado; las esquinas
  redondas van en `::view-transition-image-pair` (`vtEsquinas`, variables
  `--vt-esq-ini/fin` que pone la página que llega). "← Productos" en la
  página del producto hace `history.back()` si vienes de la lista (vuelve
  de la caché en el mismo lugar y la foto regresa en reversa); la lista se
  arma al instante si ya hay inventario guardado en la visita. Página de
  producto nueva: lleva `<script src="assets/vt.js"></script>` tras i18n.js
  (`rehacer.py` y `agregar_macbooks.py` ya lo ponen).
- **Carrito (`cart.html`, opción C del dueño, 2026-11-30; salidas suaves 2026-11-30):** `assets/carrito.css`
  (prefijo `ca-`) + `cart.js` (`itemHTML`, `renderCartPage`): fondo negro,
  "← Seguir comprando", equipo SIN caja entre líneas (un solo precio,
  condición en dorado), confianza (garantía / envío con rastreo / dudas) con
  íconos sólidos dorados, **"También te puede interesar"** (hasta 3 equipos
  sacados de `/products` — mismas `.pr-card` con su botón de carrito —, sin
  vendidos ni stock 0 en `/api/stock` ni lo que ya está en el carrito; "+" lo
  agrega), resumen fijo con "Pagar con tarjeta", logos de pago
  (`assets/img/pago/metodos.svg`: Visa, Mastercard, Amex, Discover, Apple
  Pay, Google Pay, Klarna — formas de Simple Icons, CC0), PayPal, código de
  descuento plegado y "Recoger en la tienda". Teléfono: barra fija con total
  y "Pagar" (`#caBarra`, se esconde cuando se ve el botón del resumen; sube
  el botón del chat). Los ids que usa `cart.js` (cartItems, cartTotal,
  checkoutBtn, paypalButtons, promoInput…) se mantienen.
- **Carrusel de productos (2026-11-29):** reemplazó el capítulo del iPhone
  16 Pro en `index.html` (`#carrusel`, "Disponibles hoy"), con
  `assets/carrusel.css|js` (prefijo `pc-`). Tarjetas copiadas de
  `products.html` (si cambias un producto allá, cámbialo aquí); lo agotado en
  `/api/stock` se oculta solo y stock 1 = "Queda 1". Avanza solo cada 5 s
  hasta que el cliente lo toca. Detalle en MEMORIA.md §3.
- **Reseñas (2026-11-27, diseño opción 3 del dueño):** una sola lista en
  `assets/resenas-datos.js` (`googleUrl`, `productos` del catálogo y `lista` de
  {producto, foto, nombre, estrellas 1–5, fecha AAAA-MM-DD, texto, texto_en
  opcional}) que pinta `assets/resenas.js` en `#resenasFranja` y en `/reviews`.
  **La franja NO duplica la lista ni desliza una tira larga** (así salía en
  negro en el iPhone): cada tarjeta va en una `.res-pieza` de ancho fijo y se
  mueve sola (`resGiro` + `--i`, ver MEMORIA.md §3). Cada reseña tiene un
  producto del catálogo (foto = **miniatura de 144 px** en
  `assets/img/resenas/productos/`, nombre y enlace) y un **retrato fotográfico real de stock** (Unsplash)
  en `assets/img/resenas/`, redondo a 40 px, identificado como ilustrativo y no
  cliente en `alt`/`title`; sin foto, iniciales doradas SOLO texto. El dueño
  pidió fotos reales y autorizó asignar productos a las 15 reseñas antiguas:
  **no son fotos de los clientes ni compras verificadas**; se conservan
  `fuente: ""`, títulos "Reseñas" y no se muestra Google. Al llegar reseñas
  reales: reemplazar textos, fotos y productos por datos comprobados;
  `fuente: "google"` solo si vienen del perfil real. **Nunca rotular como
  Google reseñas que no salgan de ahí.**
- **Visor interactivo del capítulo Laptops (2026-11-27):** la imagen
  `macbook-pro.jpg` y sus badges se sustituyeron por `#featureViewer`, con CSS/JS
  en `assets/product-viewer.css|js` y medios en
  `assets/img|video/product-viewer/`. Tiene 7 opciones, selector de color,
  cierre/reapertura y videos Display/Touch. **Empieza SIN ninguna opción
  abierta** (`data-active="inicio"`: figura `inicio` con la foto clara
  `hero.avif`); la X + "Explore" vuelve a ese inicio. Al abrir Display o Touch
  su video se reproduce UNA vez y se queda en el último cuadro (no vuelve al
  poster ni se repite; tocar el video ya terminado no hace nada, solo el botón
  Play lo repite a mano). Reabrir la opción = otra reproducción. La preview local
  `preview/macbook-pro/` comparte esos mismos assets y no se copia al deploy.
- JS/CSS compartido: `assets/` (`site.js`, `cart.js`, `site-v3.css`,
  `transitions.js`, `i18n.js`, `security.js`).
- **Chat inteligente 24/7 (2026-11-28):** `assets/chat.js` (botón flotante,
  estilos autocontenidos; en todas las páginas menos `track.html`) es un chat
  con la IA de la tienda (Ángela/Alex) contra `/api/chat` — ver backend
  `server/web-chat/` y MEMORIA.md §23. Conversación en
  `localStorage['est_chat_v1']` (24 h, sigue entre páginas); pie con
  "Mensaje de texto" (sms: al (385) 461-2042) para hablar con una persona. **Diseño de mensajes "3"
  (dueño, 2026-11-29):** lo de la IA va SIN burbuja, suelto, con el logo
  redondo de la tienda al lado (`assets/img/chat-avatar.jpg`, 96 px; también
  en "escribiendo…" con puntitos dorados); solo el cliente lleva burbuja
  gris `#26262b`. Una respuesta = un mensaje, fotos dentro. **Botón
  flotante (dueño, 2026-11-29):** círculo blanco SOLO con el ícono "dos
  globos" de conversación (`ICO_SOPORTE`, 27 px, elegido entre 6; sin "24/7"
  ni punto verde — el dueño los quitó), y
  **saludo** (opción 4): globito blanco "¡Hola! 👋 ¿Buscas un equipo o una
  reparación?" a los 4 s, una vez por visita (`sessionStorage
  ['est_chat_saludo']`), se va a los 12 s, × para cerrarlo, tocarlo abre el
  chat; no sale si ya hay conversación.
- **Píxel de Meta (2026-12-05, aprobado por el dueño):** `assets/pixel.js`
  (ID `601034095793091`) en el `<head>` SIN defer, justo tras `i18n.js`, en
  TODAS las páginas menos `track.html` (su link lleva el token privado) y el
  panel. `autoConfig` apagado: solo eventos nuestros — PageView, ViewContent
  (página de equipo, `#addToCart`), AddToCart (`cart.js` → `addItem`),
  InitiateCheckout (tarjeta/PayPal), Purchase (`success.html`, monto real y
  `eventID: 'compra-<id del pago>'`, una vez por pago), Schedule (cita, solo
  el tipo) y Contact (WhatsApp/sms/tel). `success.html` quita
  `session_id`/`pp` del link ANTES de mandar la visita. No carga con Global
  Privacy Control ni si el cliente lo apagó en la política
  (`localStorage['est_px_no']`, botón `[data-px-opt]` en `legal.js`). La
  política de privacidad lo explica (`server/scripts/legal/contenido.py`;
  `armar.py` ya pone navidad + píxel en el head). Página nueva = poner
  `<script src="assets/pixel.js"></script>` tras i18n.js. **API de
  conversiones** (`server/lib/metaCapi.js`, token `META_CAPI_TOKEN` en
  Railway): el servidor manda también cada Purchase (webhook de Stripe, sync
  del panel y captura de PayPal) con el MISMO `eventID` que el píxel, y
  desde 2026-12-06 cada InitiateCheckout (al crear la sesión de Stripe o la
  orden de PayPal; el id `ini-…` lo crea `cart.js` y va al píxel y en el
  campo `ini` del pedido); solo
  monto, productos, IP, navegador y cookies `_fbp/_fbc` (guardadas al
  empezar a pagar en la metadata de Stripe `px_*` o en la cotización de
  PayPal); `nopx`/`Sec-GPC` → `px_no` y no se manda. **Feed del catálogo
  de Meta:** `GET /api/meta/catalogo.csv` (`server/routes/metaFeed.js`): un
  renglón por equipo y condición de `server/catalog.js` que tenga tarjeta en
  `/products` (id = el del píxel, `item_group_id` = la página), en inglés;
  agotado con la misma regla de la página (`data-vendido="1"` o stock 0 por
  sku = `data-inv`); `?fotos=reales` deja fuera las fotos oficiales de Apple
  (MacBook/iPad nuevas, que llevan "Illustrative photo of the model."). Lo
  lee el catálogo nuevo del Administrador de ventas (feed programado
  diario). Detalle en MEMORIA.md §25.
- **Visitas en vivo (2026-12-06):** `assets/vivo.js` (con `defer`, justo tras
  `pixel.js`; en track.html tras i18n.js) en las 49 páginas: manda un pulso a
  `POST /api/vivo` al abrir cada página (ruta SIN parámetros + título), cada
  30 s a la vista, al cambiar el carrito, al pagar (`cart.js` →
  `estVivo('pago')`), al comprar (`success.html` → `estVivo('compra', monto)`)
  y al salir. Sin cookies ni datos personales (ids al azar en localStorage
  `est_vivo_v`/`est_vivo_s`); el navegador donde se abre el panel no se cuenta
  (`est_vivo_yo`, lo pone `App.jsx`). Alimenta la página "En vivo" del panel;
  la política de privacidad lo explica. Página nueva = poner
  `<script src="assets/vivo.js" defer></script>` tras pixel.js (`rehacer.py`
  y `armar.py` ya lo ponen). Detalle en MEMORIA.md §27.
- **Tras editar cualquier página/asset del sitio:** `node server/scripts/copy-frontend.js`
  (copia a `server/public/`, que va commiteada para Railway). Si agregas o
  renombras una página, actualiza también `htmlRoutes` en `server/index.js` y
  la lista de `copy-frontend.js`.

### Panel de gestión (`admin-app/`)
- Páginas: `admin-app/src/pages/` — `Dashboard.jsx`, `Workers.jsx`,
  `Tasks.jsx`, `Team.jsx`, `Repairs.jsx`, `Sales.jsx` (Ventas: KPIs
  hoy/semana/mes/año con count-up — "esta semana" solo cuenta los días de la
  semana lun–dom que caen en el mes en curso, cada día pertenece a su propio
  mes —, gráfica por período, tabla detalle, y
  **Resumen por mes**: ventas, ganancia, inversión en inventario e inventario
  al cierre de cada mes — vía `/x/s/inventory/purchases-by-month` y
  `/x/s/inventory/stock-by-month`; la inversión se agrupa por la fecha REAL
  de compra (`inventory_movements.purchased_at`, editable por el admin en la
  ficha del producto con `PATCH /x/s/inventory/movements/:id`; sin ella cuenta
  la fecha de registro — TODAS las entradas cuentan, incluidas las
  retroactivas de stock inicial),
  `Invoices.jsx` (Facturas: el documento es el **diseño de recibo de
  ElectronicST** de siempre (logo negro, cajas Service Provider / Client
  Information / Sale Information / Item Description) — el 2026-12-14 se probó
  uno "moderno" con franja negra y el dueño lo rechazó por genérico: NO
  cambiarlo sin pedirlo. `InvoiceDoc` y el PDF (`server/lib/invoicePdf.js`)
  son el mismo diseño. "Documento" Recibo/Factura (`invoices.doc_kind`
  receipt|invoice: título RECEIPT o INVOICE); cada línea puede llevar sección
  (fila con horas y subtotal), detalle (`desc`, gris debajo) y "Por hora"
  (`unit:'hr'`, qty = horas en cuartos, price = tarifa; la venta generada
  lleva qty entero o 1 línea por el importe); el PDF agranda cada fila según
  su texto y pasa a otra hoja lo que no cabe;
  Bill of Sale por venta/reparación, formulario +
  documento imprimible con `window.print()`, sin librerías de PDF; datos del
  vendedor recordados en localStorage `est_invoice_seller`; **vista previa en
  vivo** del documento al lado del formulario, layout `.inv-editor` a ancho
  completo de página; la Descripción del artículo es un **dropdown de
  productos del inventario** que autollena el precio y guarda su `item_id`,
  con opción "Otro (escribir a mano)" para texto libre — servicios/
  reparaciones; **una factura libre con "Registrar como venta" (marcada por
  defecto al crear) genera su venta de mostrador** en la misma transacción —
  aparece en Ventas/Dashboard, descuenta stock, fecha = la de la factura;
  editarla rehace esa venta y eliminarla la anula (`invoices.sale_generated`)
  — ver MEMORIA.md §18; `?ver=N` abre una factura directo, Ventas lo usa en
  "Ver factura"),
  `Orders.jsx` (Órdenes/Envíos: compras del website automáticas vía Stripe +
  órdenes manuales de FB Marketplace; tracking number → estado
  pendiente→enviado→entregado; polling 30 s; el detalle de cada pedido
  lleva **"Protección contra reclamos"** — `components/OrderProteccion.jsx`,
  ver MEMORIA.md §24),
  `Inventory.jsx`, `Appointments.jsx`, `Settings.jsx`,
  `Customers.jsx` (Clientes: base de datos de compradores agregada
  automáticamente desde las facturas — una ficha por cliente agrupando por
  email (o nombre si no hay email), con contacto de su factura más reciente,
  # de facturas, total comprado y última compra; buscador por
  nombre/correo/teléfono; vía `GET /x/s/customers`),
  `EnVivo.jsx` (**En vivo**, como el Live View de Shopify — estilo A
  "inmersivo oscuro" del dueño: página negra, globo de puntitos a todo el
  fondo (`pages/vivo/Globo.jsx`, canvas a mano; tierra en `vivo/tierra.js`,
  generada con `admin-app/scripts/generar-tierra.py`) y tarjetas de vidrio
  oscuro a la izquierda; visitantes ahora en dorado, compras de hoy con arco
  dorado desde la tienda; avisos en vivo; tocar a alguien = el globo vuela a
  su ciudad; venta nueva = cámara que encuadra tienda y ciudad + cometa que
  suelta chispas y estalla en polvo dorado + tarjetas que brillan con dígitos
  que ruedan;
  `GET /x/s/vivo` cada 5 s — ver MEMORIA.md §27; la ubicación es por
  ESTADO (la pone la función de Vercel `api/vivo.js`); puntitos del globo
  con WebGL),
  `Login.jsx`, `WorkerHome.jsx`/`WorkerApp.jsx` (app móvil del trabajador).
- Componentes: `admin-app/src/components/` (`Layout.jsx`, `FormPage.jsx`,
  `BarChart.jsx` compartido, `RepairDetail.jsx`, `InventoryDetail.jsx`,
  `ChangePasswordForm.jsx`).
  Los formularios van a **página completa centrada** con `FormPage`
  (botón ← Volver + tarjeta centrada); ya no se usan modales.
- Cliente HTTP: `admin-app/src/api.js` — `api(path)` → `/x/s/*` (API del
  panel); `apiRoot(path)` → `/api/*` (pública, p. ej. citas). Token JWT en
  `sessionStorage['est_office_token']`.
- Estilos: `admin-app/src/styles.css` (páginas blancas con pelotitas sutiles,
  tarjetas blancas con sombras 3D; shell y modales/login oscuros).
- Rutas internas del panel: `admin-app/src/App.jsx` (`/`, `/en-vivo`, `/trabajadores`,
  `/tareas`, `/equipo`, `/reparaciones`, `/ventas`, `/facturas`,
  `/clientes`, `/ordenes`,
  `/inventario`, `/citas`, `/ajustes`).
- **Build obligatorio tras cualquier cambio:** `cd admin-app && npm run build`
  → genera `server/admin-dist/` (commiteado; Railway solo despliega `server/`).
- URL en producción: `/x/<slug>` (slug en env `ADMIN_PATH`); assets en
  `/x/static/` (base de Vite); API en `/x/s/*`.

### Backend (`server/`)
- Entrada: `server/index.js` — monta routers y sirve estáticos.
- Rutas del panel (`/x/s/*`): `server/routes/adminAuth.js`, `adminUsers.js`,
  `adminTime.js`, `adminTasks.js`, `adminMonitor.js`, `adminRepairs.js`
  (reparaciones; el ticket tiene `tracking_number`/`carrier`/`customer_email`/
  `track_token` para el repuesto en camino al taller — la ficha del panel tiene
  la sección "Seguimiento del repuesto" con botón de correo
  (`POST /:id/send-tracking`, plantilla `sendRepairTrackingEmail`: "the
  replacement part … is on its way to us") y botón de
  mensaje de texto (`abrirMensaje`: sms: con el mensaje y el link ya escritos — el saludo es
  DINÁMICO según la hora del negocio: "buenos días/tardes/noches" vía
  `saludo()` en `RepairDetail.jsx`, también lo usa el mensaje de la factura
  por mensaje en `Repairs.jsx`). **El repuesto se
  rastrea SOLO por su número** (mismo sistema que las órdenes): al guardar/
  cambiar `tracking_number` en el PATCH se sella `shipped_at` y se registra
  con el proveedor (`tracking_id`); el job de 15 min actualiza `ship_tag` +
  `expected_delivery` (o la regla de 24 h sin keys) vía
  `tracking.applyRepairUpdate` y emite SSE con id `rep:<id>`;
  el webhook de AfterShip también cubre tickets (busca por id y por número).
  **La lista de Reparaciones se actualiza EN VIVO con ese stream:** abre un
  EventSource por ticket con tracking activo contra `/api/track/:track_token/stream`
  y recarga al llegar el aviso (la barra del repuesto usa `ship_tag`; polling
  silencioso de 30 s de respaldo).
  **Correos automáticos de reparación** (una vez cada uno, flags
  `email_part_arrived`/`email_ready` en `repair_tickets`): "The part for your
  repair … has arrived" (la pieza llegó al taller: tag Delivered en
  `applyRepairUpdate`) y "Your repair … is ready for pickup" (status → 'listo'
  en el PATCH del panel; incluye saldo pendiente y dirección/horario del
  taller). **Factura de la
  reparación:** botones en el detalle de la lista — Ver factura, ✉ por
  correo (`POST /:id/send-invoice`, PDF adjunto) y por mensaje de texto (sms: con
  link al PDF público `GET /api/track/:token/invoice.pdf`; si la factura no
  existe, `invoices.createFromRepair` la crea al vuelo con los datos del
  ticket). El ticket tiene además `amount_paid` (abonado; el detalle muestra
  "Abonado: $X (N%) · Restante: $Y") e `invoice_id` (factura vinculada a
  mano con un selector en el detalle, para corregir duplicadas)),
  `adminInventory.js`, `adminInvoices.js` (facturas, solo admin),
  `adminCustomers.js` (clientes agregados desde facturas, solo admin,
  modelo `server/models/customers.js`),
  `adminSettings.js` (`/x/s/settings/dropoffs` GET/PUT, solo admin: dónde
  deja el dueño los paquetes de cada paquetería — tarjeta "¿Dónde dejas los
  paquetes?" en Ajustes; modelo `server/models/settings.js`, tabla
  `shop_settings` clave→JSON, en memoria 5 min; el payload público de
  `track.js` manda `dropoff` {name,address} de la paquetería del pedido, más
  `shipped_at` y `delivered_at` — `online_orders.delivered_at` se sella una
  vez en `orders.updateShipStatus(…, 'entregado')`),
  `adminOrders.js` (órdenes de envío: website vía Stripe + manuales FB
  Marketplace; GET sincroniza con Stripe máx. 1 vez/min, POST crea manual,
  PATCH tracking → 'enviado' o 'entregado' manual — el marcado manual de
  'entregado' también envía el correo de entrega al cliente, con el mismo
  flag `email_delivered` para no duplicar; **protección contra reclamos**
  (§24 de MEMORIA.md): PATCH `{serie}`/`{con_firma}`, `POST /:id/fotos`
  (multer → `ORDERS_DIR` = `UPLOADS_DIR/orders`, servidas en
  `/x/s/orders/photo/<uuid>` ANTES del router), `DELETE /:id/fotos/:file`,
  `GET /:id/evidencia.pdf` (`server/lib/evidenciaPdf.js`, en inglés); al
  guardar tracking de un pedido PayPal se le manda a PayPal
  (`lib/proteccion.js` → `/v2/checkout/orders/:id/track`)).
- Rutas públicas (`/api/*`): `appointments.js`, `slots.js` (citas: mismo día
  con **30 min de anticipación** — `LEAD_MINUTES` en `server/utils.js`; cada
  cita nueva avisa al dueño por WhatsApp Y por correo a OWNER_EMAIL vía
  `email.sendNewAppointmentOwnerEmail`; el wizard acepta
  `?pickup=repair&rep=REP-1xxx` — modo "recoger equipo reparado" desde el
  correo de reparación lista: solo la tarjeta Pickup preseleccionada — y el
  `?pickup=1` clásico del carrito), `checkout.js` (**casilla obligatoria
  de términos** `consent_collection` + garantía bajo el botón, y **3D Secure
  desde $300** `request_three_d_secure: 'any'` — si Stripe rechaza la casilla
  (falta el link de términos en la cuenta) cobra sin ella y lo dice
  `GET /api/checkout/marca` → `terminos`; ver MEMORIA.md §24;
  **impuesto por DESTINO** con `server/lib/impuestos.js`: 4% si se envía a
  Alabama, 9.5% dentro de Hoover, 0% a otros estados — PayPal lo calcula con
  la dirección; con tarjeta 4% fijo a todos hasta que el dueño active Stripe
  Tax (entonces `automatic_tax` solo); ver MEMORIA.md §3;
  Stripe; su webhook guarda cada pago en la tabla `online_orders` y pide
  dirección de envío US en la sesión), `paypal.js` (PayPal y PayPal Credit:
  `GET /api/paypal/config` entrega el client-id público al carrito, `POST
  /create-order` cotiza server-side con la MISMA lógica que Stripe — promo
  welcome26, impuesto por destino, envío flat —, `POST /shipping-change`
  recalcula el impuesto al elegir la dirección, `POST /capture-order` captura y registra la
  orden igual que el webhook: correos, factura automática, descuento de
  inventario con costo; dedupe por `stripe_session_id = 'pp_<orderId>'`;
  `GET /order?id=` alimenta success.html con `?pp=`; el botón aparece en el
  carrito y en el cajón solo si hay credenciales; env `PAYPAL_CLIENT_ID`,
  `PAYPAL_CLIENT_SECRET`, `PAYPAL_ENV=sandbox` solo para pruebas),
  `track.js` (seguimiento público:
  `GET /api/track/:token` por `track_token`, sin PII de contacto; si el token
  (o el número en `lookup/:number`) no es de una orden busca en
  `repair_tickets` y devuelve el payload con `kind:'repair'` — el "producto"
  es el equipo reparado y, sin dirección, el mapa se oculta solo; el payload
  de orden incluye `ship_note`/`ship_note_en` — **nota pública opcional del
  envío** (columnas de `online_orders`, se escriben a mano por SQL): track.html
  la muestra en paréntesis bajo la etiqueta del paso ACTUAL de la barra y
  pinta ese punto de VERDE (#34c759, con pulso verde), p. ej. "Pequeño
  retraso, en camino"; bilingüe (cae al ES si falta el EN) y deja de
  mostrarse al entregarse),
  `auth.js` (login viejo, sin frontend), `vivo.js` (`POST /api/vivo`: pulso
  de `assets/vivo.js` como text/plain, responde 204 siempre; ciudad de los
  encabezados `x-vercel-ip-*`, sin IP; filtra robots y limita por IP; el mismo
  archivo exporta el router del panel `GET /x/s/vivo`, solo admin; la
  ubicación la agrega la **función de Vercel `api/vivo.js`** — el rewrite de
  `/api/*` a Railway NO pasa los `x-vercel-ip-*` — y la manda como `x-est-*`
  (estado, ciudad aprox., lat/lon; nombres y centros de estados en
  `server/lib/estadosUS.js`; clave opcional `VIVO_CLAVE` en ambos lados para
  confiar en la IP); modelo
  `server/models/vivo.js`, tablas `site_sessions` + `site_views`, se borran a
  los 90 días).
- **Correos transaccionales:** `server/lib/email.js`. Único proveedor:
  **Gmail SMTP con nodemailer** (env `GMAIL_USER` + `GMAIL_APP_PASSWORD` —
  contraseña de aplicación de Google) enviando desde
  `electronicservicetechnology@gmail.com`, que tiene el logo como foto de
  perfil → Gmail se la muestra al cliente. Sin credenciales solo loguea y
  sigue. Otras env: `EMAIL_FROM`, `OWNER_EMAIL`. **En
  inglés; diseño premium: tarjeta blanca con encabezado NEGRO y logo
  blanco/dorado** (`assets/img/logo-email.png` — logo con fondo negro
  HORNEADO en la imagen porque el modo oscuro de Gmail invierte los
  colores del correo y un logo transparente desaparece; el contenido de
  las imágenes NO se invierte; encabezado con `<table bgcolor>`), línea
  dorada, títulos en serif (Georgia), totales en caja
  gris, datos clave (tracking/cliente) en caja con borde dorado
  (`cajaDato`) y botones píldora negros con filo dorado. El transporter
  SMTP es un **pool compartido** (una sola conexión autenticada; un login
  por correo hace que Google rechace con 535). OJO: varios logins SMTP
  seguidos pueden hacer que Google bloquee la contraseña de aplicación un
  rato (error 535) — se resuelve aprobando el aviso de seguridad de Google
  o esperando. La confirmación muestra cada producto con **foto y
  descripción** (los items se enriquecen en el webhook/sync con
  `catalog.enrichLineItems`, que guarda `img`/`desc` en inglés en el JSONB) y
  el desglose Subtotal / Tax / Shipping / Total paid. La
  confirmación adjunta el **recibo PDF** sola (la factura se crea con
  `await autoInvoice` antes de los correos; el PDF va **todo en inglés**:
  fecha MM/DD/YYYY, método de pago traducido, footer "Thank you…").
  Teléfono del pie: (385) 461-2042.
  Se envían:
  nuevo pedido (dueño + confirmación al cliente con link `/track?t=`), "va en
  camino" al guardar tracking, "en tránsito" y "entregado" (vía AfterShip), y
  la factura con PDF adjunto (`POST /x/s/orders/:id/send-invoice`).
  Flags en `online_orders` (`email_shipped/transit/delivered`) para no
  reenviar. Sin key solo loguea y sigue.
- **Facturas automáticas por orden:** al registrarse una orden (web o FB) se
  crea sola su factura (`invoices.order_id`, `invoices.createFromOrder`) con
  todos los datos del cliente. El PDF del Bill of Sale se genera server-side
  con `server/lib/invoicePdf.js` (pdfkit) — `GET /x/s/invoices/:id/pdf`
  descarga y el correo de factura lo adjunta.
- Modelos (SQL directo con `pg`): `server/models/` — `users.js`,
  `repairs.js`, `inventory.js`, `tasks.js`, `timeEntries.js`, `audit.js`,
  `invoices.js` (tabla `invoices`: Bill of Sale ligado a `sale_id` o
  `repair_id`; `items` JSONB solo productos — las líneas Tax/Shipping de
  Stripe se extraen a `tax_total`/`shipping_total` al crear la factura desde
  una orden; número auto `EST-0001`), `orders.js` (tabla
  `online_orders`: envíos; `stripe_session_id` UNIQUE nullable como dedupe;
  `items` JSONB; email/teléfono/dirección del cliente; `origen`
  website/fb_marketplace; `ship_status` pendiente→enviado→entregado;
  `tracking_number`/`carrier`/`tracking_id`; `ship_tag` (tag fino de
  AfterShip: InTransit/OutForDelivery/Delivered, alimenta la barra de
  progreso animada centrada de 5 pasos en Órdenes — Label generado → Enviado →
  En tránsito → En reparto → Delivered — y la línea de progreso de
  `track.html`).
- **Tracking de envíos:** `server/lib/tracking.js` con dos proveedores (gana
  el configurado): **USPS Tracking API v3** (`USPS_CLIENT_ID` +
  `USPS_CLIENT_SECRET`, gratis permanente, OAuth2; se consulta por número, sin
  registro previo; el job cada 15 min trae estado + `expectedDeliveryDate`) o
  **AfterShip Tracking API 2025-07** (`AFTERSHIP_API_KEY` llave `asat_*`,
  header `as-api-key`, trial/pago; además tiene webhook push). Al guardar tracking la orden pasa a 'enviado' sola. **Webhook en
  tiempo real (solo AfterShip):** `POST /api/track/webhook` aplica el cambio al
  instante vía `tracking.applyUpdate` (tag, `expected_delivery`, correos de
  tránsito/entrega con flags) y emite por el bus `server/lib/trackEvents.js`;
  `GET /api/track/:token/stream` (SSE) empuja el aviso a track.html (también
  cuando el dueño guarda tracking o marca entregado en el panel). El job de
  15 min en `server/index.js` corre SIEMPRE: con keys es el respaldo del
  webhook; sin keys aplica la regla de 24 h — `online_orders.shipped_at`
  (sellado al cargar tracking) + 24 h sin tag → 'InTransit' automático con su
  correo de tránsito. OutForDelivery/Delivered los marca el dueño a mano.
  **Robot local USPS (2026-09-11):** AfterShip quedó sin acceso API (403, pide
  plan Pro; la llave sigue en Railway pero inútil) y las llaves USPS del portal
  COP aún no se obtienen → el rastreo automático real lo hace
  `server/scripts/usps-scraper.cjs` EN EL PC del dueño (no en Railway: Akamai
  bloquea IPs de datacenter): Chrome real headless + perfil persistente
  `.usps-profile/` (gitignored), lee `tools.usps.com/tracking/?qtc_tLabels1=N`,
  parsea `.tb-step.current-step` y `.expected_delivery`, y aplica
  `tracking.applyUpdate`/`applyRepairUpdate` contra la base de producción
  (usa `.env` local de la raíz: `DATABASE_URL` pública + credenciales Gmail).
  Programado en el Programador de tareas de Windows como `EST-USPS-Tracker`
  (9:00 y 16:00 diario, StartWhenAvailable; re-registrar con
  `server/scripts/registrar-usps-tracker.ps1`); log en `usps-scraper.log`.
  Cuando lleguen las llaves COP: ponerlas en Railway (`USPS_CLIENT_ID` +
  `USPS_CLIENT_SECRET`), quitar `AFTERSHIP_API_KEY` y borrar la tarea
  programada — el robot sobra.
- **Ventas del panel = 3 fuentes** (misma definición en `Sales.jsx` y
  `Dashboard.jsx`): reparaciones entregadas + ventas de mostrador (incluye
  las que generan las facturas hechas a mano — las facturas NO son fuente
  propia, cuentan por su venta) + órdenes
  de envío (website + FB Marketplace). Las órdenes no se anulan ni borran
  desde el panel (reembolsos en Stripe / trato directo en FB).
  **Costo de órdenes (`online_orders.costo`):** el catálogo web
  (`server/catalog.js`) está ligado al inventario por `invId` — al pagar, el
  webhook/sync descuenta stock y guarda el costo real; en FB lo escribe el
  dueño en el formulario. `orders.backfillCosts()` corre al arranque y
  repara órdenes viejas (empareja por nombre, NO toca stock). Sin costo, la
  ganancia mensual sale inflada (cuenta 100%).
- `server/db.js`: Pool + `CREATE TABLE IF NOT EXISTS` (las tablas se
  autocrean al arrancar). `repair_tickets` tiene `device_type`
  (telefono/tablet/laptop), `service_type` (revision/reparacion/mantenimiento),
  `final_price`, `quoted_price`, `status`
  (recibido→diagnostico→reparacion→listo→entregado), `created_at`,
  `delivered_at`, y para el repuesto en camino al taller: `tracking_number`,
  `carrier`, `customer_email` y `track_token` (48 hex, backfill automático en
  tickets viejos), más el rastreo automático: `ship_tag`, `expected_delivery`,
  `shipped_at` y `tracking_id` (idéntico vocabulario que `online_orders`).
- Bots: `server/wa-bot/` (WhatsApp, **APAGADO**: el servidor solo lo arranca con `WHATSAPP_BOT=on`), `server/ig-bot/` (Instagram) —
  artefactos locales gitignored.
- **Asistente del panel:** `server/asistente/` montado en `/x/s/asistente`
  (ver "Asistente del panel" más abajo y MEMORIA.md §30).
- **Chat de la página:** `server/web-chat/` (ESM, `package.json` propio) —
  `router.js` montado como `/api/chat` (`POST /mensaje` → turno; `GET
  /respuesta` long-poll 15 s; `POST /reiniciar`; límites por IP/sesión/día) y
  `catalogoWeb.js` (catálogo de `server/catalog.js` + stock por `invId`).
  Usa el cerebro de Instagram (`server/ig-bot/src/ai.js`) con `canalTipo:
  'web'`; todo lo del canal web va detrás de `esWeb` — no tocar el prompt de
  Instagram/WhatsApp al cambiarlo. Detalle en MEMORIA.md §23.

### Dashboard del panel (composición actual, 2026-11-26)
`admin-app/src/pages/Dashboard.jsx` responde "¿cuánto vendí? / ¿qué necesita
atención? / ¿cómo va el taller?". Solo usa APIs existentes (`/repairs`,
`/sales`, `/orders`, `/inventory`, `/expenses`, `/api/appointments`); las
ventas usan la MISMA definición que `Sales.jsx` (3 fuentes). De arriba abajo:
- **Saludo** (`.dash-hello`, franja negra con línea dorada): fecha, "Buenos
  días/tardes/noches" (`saludo()` de `RepairDetail.jsx`), frase resumen
  (vendido hoy + # pendientes) y 3 atajos (reparaciones en curso, pedidos por
  enviar, citas hoy).
- **4 tarjetas** (`.dash-kpis`): Ventas de hoy (flecha verde/roja vs ayer +
  `Sparkline` 7 días), Ventas del mes (`Meter` hacia el total del mes pasado),
  Ganancia del mes (ventas − costo − gastos; "Te quedas con N% de cada
  venta") y Por cobrar (precio final/cotizado − `amount_paid` de
  reparaciones no entregadas).
- **Necesita atención** (pendientes accionables, cada fila enlaza): órdenes
  `pendiente` (urgente), pieza llegada (`ship_tag` Delivered en
  recibido/diagnóstico, urgente), reparaciones `listo` (con saldo), productos
  agotados y stock ≤ `min_stock`. Al lado, **Ventas de la semana**
  (`BarChart`, lun–dom Chicago, barras → `/ventas?fecha=`) con "Mejor día".
- **Camino de las reparaciones** (4 círculos por estado), **Órdenes** (por
  enviar / en camino / entregados del mes), **Próximas citas** (hojita de
  calendario → `/citas?fecha=`).
- **¿De dónde vino el dinero?** (barra apilada por tipo del mes) y **Últimas
  ventas** (5, con iniciales).
- Íconos propios de **línea limpia, un solo color, sin relleno ni cuadro**
  (`Ico` + `.dot` sólidos; trazo 1.75; el relleno beige `.duo` se quitó el
  2026-11-26 porque "se veía antiguo" — no reintroducirlo). Órdenes: caja =
  por enviar, camión = en camino, palomita = entregados. Dorado de marca `--oro: #c8a24b` en `:root`. Todo el dashboard sin
  negrillas (`.dashboard * { font-weight: 400 !important }`, petición del
  dueño). El único color fuera de negro/blanco/dorado es la flecha verde/roja.
- **Estilo (2026-12-07, elegido por el dueño):** en la **computadora es
  COMO EL INICIO DEL ADMIN DE SHOPIFY y OSCURO como "En vivo"** (`.dash-shop`,
  `pages/DashboardPC.jsx` + `DashboardPC.css`, prefijo `ds-`; medido en la
  tienda Shopify del propio dueño; fondo #060607 y tarjetas de vidrio
  oscuro): bajo el saludo, la **caja para escribirle al asistente** como la
  de Sidekick (`PedirAsistente`: Recientes · + · micrófono · enviar; manda el
  evento `est:asistente` {texto | abrir | nueva} a la burbuja); la gráfica
  (`Grafica`, compartida con el teléfono) responde al **mouse o al dedo**:
  línea guía, los dos puntos y la tarjetita de ese día contra el período
  anterior (`lblAct`/`lblAnt` de `useSeries`). Franja de números arriba (`PcTop`: "Últimos 30 días · Todo el
  negocio" con menú Hoy/7/30, Ventas · Ganancia · Ventas hechas ·
  Reparaciones con su rayita; al tocar uno se abre su tarjeta con la gráfica
  — la misma `Grafica` del teléfono, en claro — y los demás se apagan), "En
  vivo N" a la derecha sobre un globo de puntitos quieto (`GloboMini`, malla
  de `vivo/tierra.js`, la tienda en dorado), saludo centrado "¡Buenas
  tardes! ¿Qué atiendes primero?" con atajos, "Necesita atención" en
  tarjetas tipo "Continue building your store" (cada una con su botón),
  "Cómo va el taller" y "Tu dinero en <mes>". La versión oscura de PC se
  quitó (DashboardOscuro.css pasó a ser `DashboardMovil.css`, solo
  teléfono). En el **teléfono
  (≤600px) es COMO LA APP DE SHOPIFY** (`.dash-movil`, copiado de capturas
  del dueño): franja negra `MovilTop` (`pages/DashboardMovil.jsx`) con
  pestañas que se deslizan (En vivo · Ventas · Ganancia · Ventas hechas ·
  Reparaciones), su gráfica (línea dorada + período anterior punteado; los
  controles de la curva no pasan del tramo, nunca baja de $0) y píldoras
  "30 días" (Hoy/7/30) y "Ver ventas"; debajo la hoja clara `.mv-hoja`
  ("¡Buenas tardes! Esto es lo de hoy", atajos y las mismas tarjetas,
  claras y planas). Ojo: Shopify se copia de capturas reales, no de su
  ayuda escrita (la primera versión adivinada no se parecía).

### Menú del panel (`components/Layout.jsx`, 2026-11-26)
- Agrupado: Dashboard · **En vivo** (numerito dorado con punto que late = personas en la página ahora) · **Taller** (Reparaciones, Citas) · **Tienda** (Ventas,
  Órdenes, Inventario, Facturas, Clientes) · **Equipo** (Tareas,
  **Asistencia** = ruta `/equipo`, Trabajadores) · Ajustes. "Plano 3D" se
  quitó del menú (la Fase 6 sigue diferida).
- **Numeritos** dorados (`useCounts`, mismos criterios que "Necesita
  atención"): reparaciones listas/pieza llegada, citas de hoy, órdenes por
  enviar, productos agotados; recarga cada 60 s y al cambiar de página
  (máx. cada 20 s).
- **"+ Nuevo"**: Venta / Factura / Reparación / Cita → navega a
  `?nueva=1`; Sales, Invoices, Repairs y Appointments abren su formulario con
  ese parámetro (efecto sobre `searchParams`, funciona aunque ya estés en la
  página) y lo limpian.
- ≤820px (teléfono/tableta), **como la app de Shopify** (2026-12-07,
  `components/MenuTel.css`): el lateral se oculta. Barra FLOTANTE abajo
  (`.sb-bar`): círculo "+" (abre el menú con "Nuevo" desplegado), píldora
  de íconos (`BOTTOM`: Inicio, Reparar, Ventas, Órdenes + ☰; la página
  actual en un círculo gris; numeritos dorados) y círculo de En vivo (con
  cuántos hay ahora). El ☰ abre el **menú negro de pantalla completa**
  (`.sm`): todas las páginas por grupos (Taller ›, Tienda ›, Equipo ›),
  Salir, y abajo Ajustes · "+ Nuevo" (como "Quick sale": Venta, Factura,
  Reparación, Cita → `?nueva=1`) · ✕. Entra y sale ANIMADO (`useMenuTel`:
  fases entra → abierto → sale, renglones que suben uno tras otro; nada de
  golpe); se cierra con ✕, Escape, al navegar o con "atrás". La vieja
  barra `.bottom-bar` + hoja "Más" se quitaron (su CSS quedó sin uso).
- **Computadora (≥821px), como el admin de Shopify** (2026-12-07,
  `components/MenuPC.css`): menú lateral negro (#0a0a0a, renglones de 13px y
  30px de alto, la página actual en gris claro, "Taller ›" etc., abajo
  Ajustes y el renglón de la tienda con salir `.pc-user`) y TODAS las páginas
  dentro de una hoja con esquinas de 16px separada 4px del borde: `.pc-marco`
  es un marco negro FIJO (box-shadow) con las esquinas por dentro; la página
  sigue haciendo scroll en la ventana. La barra negra de título (`.topbar`)
  se esconde en la computadora (cada página ya trae su título).
- Las vistas previas de cambios visuales para el dueño van SIEMPRE en la
  misma página de muestra (artifact "Nuevo Dashboard ElectronicST").

### Avisos de venta (como Shopify, 2026-12-07/08)
Dueño: "el panel debe avisar con una notificación como Shopify cuando llegó una
venta, con sonido de dinero"; "es para cuando esté afuera del panel, en mi
teléfono (lo puse en mi pantalla de inicio)"; "más moderno, más pequeño, que diga
Orden nueva #2953 y a la derecha el precio en blanco pero pequeño".
- **Número de orden** = 1000 + id (como REP-1xxx): sale en los avisos y en la
  tarjeta de cada orden (`Orders.jsx`).
- **Panel abierto:** `admin-app/src/avisos/AvisosVenta.jsx` (en `Layout`) pregunta
  cada 20 s `GET /x/s/avisos?desde=` (pedidos de la página/FB y ventas de mostrador
  de OTRA persona; `desde` = el `ahora` de la base que devolvió la llamada
  anterior) y muestra la tarjeta de vidrio oscuro (`avisos.css`, prefijo `av-`:
  logo de la app, "Orden nueva #1012", precio pequeño en blanco a la derecha) con
  la caja registradora (`sonido.js`, sintetizada con Web Audio: NO es el sonido
  de Shopify). Cada venta sale una vez (`sessionStorage['est_avisos_vistos']`).
- **Panel cerrado (push):** `server/lib/avisos.js` hace Web Push SIN librerías
  (VAPID ES256 + cifrado aes128gcm del RFC 8291, probado contra el ejemplo
  oficial); llaves VAPID creadas solas en `shop_settings` ('vapid'); aparatos en
  la tabla `push_subs`. Se dispara en `orders.createFromStripe` (Stripe y PayPal;
  no avisa órdenes de más de 2 h recuperadas por la sincronización). Rutas en
  `server/routes/adminAvisos.js` (`/x/s/avisos`, `/push/clave|aparatos|suscribir|
  quitar|probar`). Service worker `admin-app/public/sw-avisos.js` servido en
  `/x/sw-avisos.js` (alcance `/x/`): si el panel está a la vista le pasa el aviso
  (no sale doble); si no, notificación del sistema que al tocarla abre la orden.
- **Instalar como app:** manifiesto dinámico `/x/<slug>/app.webmanifest` (lo pone
  `src/main.jsx`; lleva el slug, por eso no es archivo fijo), íconos
  `public/img/app-192|512.png` y `apple-touch-icon.png`. En iPhone el push solo
  llega a la app agregada a la pantalla de inicio (iOS 16.4+): Safari → Compartir →
  Agregar a inicio, abrirla desde el ícono y en **Ajustes → Avisos de ventas →
  "Recibir avisos en este aparato"**. Ahí también: sonido sí/no, "Probar aviso" y
  "Mandar aviso de prueba".

### Asistente del panel (la burbuja, 2026-12-07)
El bot de `accountingplatform` portado al panel (dueño: "ese bot lo quiero
igual pero para mi panel completamente y que pueda hacer todo lo que le
pida"). Detalle y trampas del modelo en MEMORIA.md §30.
- **Cliente** `admin-app/src/components/asistente/`: `orb.js`, `buddy.js`,
  `guide.js` (compilados de los `.ts` de allá con sus comentarios; `guide.js`
  adaptado: HashRouter `rutaActual()`, scroll de la ventana, barra
  `.sb-bar .sb-pill`, ☰ = `data-guide="nav-more"`, pasos `goQuiet`, `quieto()`
  no desplaza hacia algo fijo), `asistente.css` (el `bubble.css` de allá) y
  `Asistente.jsx` (en `Layout`, solo admin): burbuja de jabón + compañerita +
  nube palabra por palabra + gota que presiona; chat (hoja desde abajo en
  ≤820px), "Hazlo por mí" / "Enséñame", recorrido del panel, conversación en
  `sessionStorage['est_asistente_v1']`. Se esconde con el ☰ abierto. El menú
  lleva `data-nav` (lateral, píldora y `.sm`); las tarjetas llevan
  `data-ab` (`rep-`, `cita-`, `orden-`, `inv-`, `tarea-`, `fac-`, `venta-`)
  para que vuele a lo que creó; `[data-ab-evitar]` = no taparlo (zoom de En
  vivo). Tras hacer algo dispara `est:recargar` → `Layout` remonta
  `.content` (la página relee sus datos).
- **Servidor** `server/asistente/` (CommonJS, `/x/s/asistente`, solo admin):
  `index.js` (POST `/mensaje` → turno; GET `/respuesta` long-poll 15 s;
  POST `/hacer` ejecuta la propuesta; POST `/reiniciar`; GET `/estado`;
  memoria por usuario 8 h en RAM), `cerebro.js` (la IA de Instagram:
  `OPENAI_*`, o `ASISTENTE_MODEL`; prompt con el mapa del panel; red de
  seguridad si promete sin llamar herramienta), `herramientas.js` (LEER:
  números, reparaciones, órdenes, citas, inventario, ventas, facturas,
  clientes, gastos, tareas, equipo, en vivo; HACER: solo PREPARAN; `ir_a`,
  `tour`), `acciones.js` (resumen, "Enséñame" y ejecución) y `panel.js`
  (llamadas http internas a la MISMA API del panel con el token del dueño:
  mismas validaciones, correos, stock y bitácora). Borrar y `api_panel`
  siempre esperan el toque. `ASISTENTE_LOG=1` registra cada vuelta.
- Si agregas una página o una acción al panel: súmala a `PAGINAS` /
  `TOUR` (`Asistente.jsx`), a `PAGINAS` (`cerebro.js`) y, si se hace algo
  nuevo, una herramienta en `herramientas.js` + `preparar`/`ejecutar` en
  `acciones.js`.

### Páginas del menú: diseño común (2026-11-26)
Todas siguen 6 reglas: arriba título + frase de cómo va; un botón negro
principal + buscador; pestañas con número; tarjetas cortas (el detalle abre
al tocar); lo peligroso ("Eliminar todas", "Borrar todas las ventas") en el
menú ⋯; a lo ancho (`.content` máx. 1480px) con fechas fáciles.
- Piezas compartidas: `components/PageHead.jsx`, `components/Tabs.jsx`,
  `components/MoreMenu.jsx`, `src/fechas.js` (fechaCorta "hoy 10:30",
  diaCorto "vie 25 jul", hace, diasDesde, hoyKey, iniciales) y el bloque CSS
  "Páginas: piezas comunes" al final de `styles.css` (`.ph*`, `.tab`,
  `.more*`, `.av`, `.lcard*`, `.board/.bcol/.bcard`, `.btn-step`,
  `.mini-kpis`, estados `.st-*`).
- **Etiquetas SOLO texto de color** (decisión del dueño): `.badge*` y `.st-*`
  no tienen fondo ni borde; íconos sin cuadro.
- CSS propio por página en `src/pages/<Página>.css` con prefijo:
  `rep2-` Reparaciones (tablero 4 columnas Recibido/Diagnóstico/Reparando/
  Listo, "Siguiente paso →", Listo: Mensaje + "Entregar ✓"; la ficha
  muestra barras, repuesto, montos y factura), `cit2-` Citas (Día = agenda
  8–20 h con línea "Ahora", Semana = 7 columnas, Todas = lista; botones
  Confirmar/Llegó/Mensaje/Crear reparación → `/reparaciones?nueva=1&cliente=…`,
  `RepairDetail` acepta la prop opcional `initial`), `ven2-` Ventas
  (pestañas Resumen/Ventas/Gastos/Por mes, período Hoy/Semana/Mes/Año con
  ‹ ›, por defecto Mes), `orn2-` Órdenes (pestañas Por enviar/En camino/
  Entregadas/Todas, tracking + "Enviar" en la tarjeta, detalle al tocar),
  `inv2-` Inventario (tarjetas con stock en color y − N + que agrupa toques
  en un PATCH; Resumen del mes e inversión en ⋯; "Todos" incluye agotados),
  `fac2-` Facturas (lista; PDF/Correo/Mensaje solo donde hay endpoint real;
  Ver/Editar/Eliminar en ⋯ de la fila), `cli2-` Clientes (lista + ficha con
  historial que junta facturas, reparaciones y citas en el navegador;
  `FRECUENTE_MIN = 3`), `tar2-` Tareas (tablero 3 columnas, casilla redonda,
  "Empezar →"), `asi2-` Asistencia (tarjeta por trabajador + tabla de horas
  de la semana; `/time` solo trae 7 días → sin flechas de semana), `tra2-`
  Trabajadores (tarjetas, interruptor Activo con confirm al desactivar),
  `viv-` En vivo (única página oscura del panel, a propósito).

## Verificación visual del panel (úsala SIEMPRE en cambios de UI)

`admin-app/.visual-test/run.cjs` (local, gitignored): sirve `server/admin-dist`,
mockea toda la API (datos al inicio del archivo) y captura todas las vistas con
Chrome real (puppeteer-core del `node_modules` raíz).

```bash
node admin-app/.visual-test/run.cjs   # shots en admin-app/.visual-test/shots/
```

Flujo: editar → build → correr arnés → **leer la captura afectada** antes de
commit. Si una vista necesita datos nuevos, ajusta los mocks de `run.cjs`.

## Flujo de trabajo y convenciones

- **Commit + push a `master` al terminar cada tarea** (petición expresa del
  dueño). Commits en español, estilo `feat(panel): ...` / `fix(panel): ...` /
  `style(panel): ...`.
- Nunca commitear: `.vercel/`, `admin-app/.visual-test/`, `.env`,
  `server/wa-bot|ig-bot` artefactos (ya en `.gitignore`).
- Sin tests ni CI: la verificación es el build + el arnés visual.
- No agregar dependencias nuevas al panel sin confirmarlo (las gráficas son
  SVG hechas a mano por eso).
- Texto visible en español; código/comentarios en español en el panel.
- Zona horaria del negocio: `America/Chicago` (citas, semanas, slots).
- **Sin WhatsApp (dueño 2026-12-07):** "no habrá WhatsApp, solo mensaje de
  texto al (385) 461-2042". Todo contacto con clientes (página, chat, bots,
  tienda Shopify, botones del panel) es mensaje de texto (`sms:`); ese número
  no recibe llamadas. El bot de WhatsApp está apagado. Lo único que sigue por
  WhatsApp son los avisos internos al dueño por CallMeBot (citas/compras).
- Tema del sitio público: oscuro **monocromo** (blanco/negro/dorado del logo);
  no reintroducir acentos de color sin pedirlo (`MEMORIA.md` §3).

## Tienda en Shopify (vive FUERA de este repo)

**BLOQUEADA (2026-12-07):** Shopify le bloqueó la cuenta al dueño;
`shop.electronicservicetechnology.com` dice "This store is unavailable". Los
anuncios de Meta van ahora a la página principal: campaña "Ventas - Página
principal (dic 2026)" (catálogo `Catálogo_Productos` = el feed
`/api/meta/catalogo.csv`, URL `/products`, píxel 601034095793091, evento
Iniciar pago, $20/día); la de Shopify quedó apagada. Lo de abajo queda como
referencia por si se reactiva.

Desde 2026-12-06 hay además una tienda de Shopify con el MISMO diseño y el
mismo catálogo (`cg0hek-pn.myshopify.com`, subdominio
`shop.electronicservicetechnology.com`: CNAME `shop` → `shops.myshopify.com`
en el DNS de Vercel). Su tema y sus scripts están en
`C:/Users/josma/Desktop/ElectronicST-Shopify` (ver su `LEEME.md`): el tema copia
`assets/site-v3.css`, `productos.css`, `producto.css`, `carrito.css`,
`pie.css`, etc. tal cual, y los equipos se cargan leyendo `products.html` y la
página de cada equipo de ESTE repo. **Los dos catálogos no se sincronizan
solos:** si agregas o cambias un equipo, un precio o el diseño aquí, hay que
volver a correr allá `extraer-catalogo.cjs`, `cargar-productos.mjs` y
`configurar-tienda.mjs`, y subir el tema. El inventario tampoco se comparte.
Detalle en `MEMORIA.md` §26.

## Skills y agentes del proyecto

- `/skill:panel-admin` — workflow completo para cambios en el back-office.
- `/skill:sitio-web` — workflow para cambios en el sitio público.
- Agente `visual-qa` — subagente que corre el arnés visual y revisa capturas.

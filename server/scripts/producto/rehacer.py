# Rehace el <main> de las 13 páginas de producto con el diseño A del dueño
# ("Compra clara", 2026-11-30). Toma de cada página sus propios textos (es +
# data-en), fotos, precio, badge, selector de condición y botón de carrito, y
# los acomoda en la estructura nueva (assets/producto.css + producto.js).
#
# Uso:  python server/scripts/producto/rehacer.py   (y luego copy-frontend.js)
# Es seguro correrlo otra vez: si la página ya tiene el diseño nuevo, la salta.
import os, re, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
PAGINAS = ['airpods-max-pink', 'alienware-16-aurora', 'hp-15-i5-13', 'hp-15-pentium', 'ipad-10-2022',
           'ipad-2025-a16', 'ipad-air-1', 'iphone-15-pro', 'macbook-air-13', 'macbook-neo-2026',
           'macbook-pro-2019', 'macbook-pro-2020', 'victus-gaming']

# Íconos sólidos dorados (los mismos de "Visítanos"), con ids propios de esta página.
def icono(nombre, s):
    idx = s.index(f'<mask id="icb-{nombre}"')
    i = s.rfind('<svg', 0, idx)
    j = s.index('</svg>', idx) + 6
    return s[i:j].replace(f'icb-{nombre}', f'icb-{nombre}-pp')

INDEX = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
IC = {k: icono(k, INDEX) for k in ['original', 'garantia', 'camion']}

def uno(patron, s, nombre, obligatorio=True, flags=re.S):
    m = re.search(patron, s, flags)
    if not m and obligatorio:
        raise ValueError('no encontré ' + nombre)
    return m

def elementos(patron, s):
    return [m.group(0) for m in re.finditer(patron, s, re.S)]

def rehacer(slug):
    F = os.path.join(ROOT, slug + '.html')
    s = open(F, encoding='utf-8').read()
    if 'class="pp-top' in s:
        print('ya estaba', slug); return
    main_i = s.index('    <main>'); main_j = s.index('    </main>', main_i) + len('    </main>')
    main = s[main_i:main_j]

    det = uno(r'<section class="product-detail container" data-inv="([^"]+)">(.*?)\n        </section>', main, 'product-detail')
    inv, d = det.group(1), det.group(2)
    badge = uno(r'<span class="card-badge[^"]*"[^>]*>.*?</span>', d, 'badge').group(0)
    hero = uno(r'<img [^>]*fetchpriority="high"[^>]*>', d, 'foto').group(0)
    ceja = uno(r'<span class="eyebrow"[^>]*>.*?</span>', d, 'eyebrow').group(0)
    h1 = uno(r'<h1[^>]*>.*?</h1>', d, 'h1').group(0)
    sub = uno(r'<p class="sub"[^>]*>.*?</p>', d, 'sub').group(0)
    precio = uno(r'<div class="price-detail">(.*?)</div>', d, 'precio').group(1).strip()
    desc = uno(r'<p class="product-desc"[^>]*>.*?</p>', d, 'desc').group(0)
    picker = re.search(r'<div class="condition-picker">.*?</div>\s*</div>', d, re.S)
    acciones = uno(r'<div class="product-actions">(.*?)</div>', d, 'acciones').group(1)
    cita = uno(r'<a href="/book-appointment[^"]*"[^>]*>.*?</a>', acciones, 'cita').group(0)
    boton = uno(r'<button type="button"[^>]*>.*?</button>', acciones, 'botón').group(0)
    gratis = 'data-ship="0"' in boton

    # Botones con las clases nuevas (se conservan id, data-* y textos)
    boton = re.sub(r'class="btn btn-[a-z]+"', 'class="pp-btn-1"', boton, count=1)
    cita = re.sub(r'class="btn btn-[a-z]+"', 'class="pp-btn-2"', cita, count=1)

    # Características + Condiciones → una sola lista
    filas = []
    for card in elementos(r'<div class="component-card[^"]*">.*?</div>\s*(?=<div class="component-card|</div>\s*</section>)', main):
        lab = uno(r'<span class="component-label"[^>]*>.*?</span>', card, 'label').group(0)
        val = uno(r'<span class="component-value"[^>]*>.*?</span>', card, 'valor').group(0)
        des = re.search(r'<span class="component-desc"[^>]*>.*?</span>', card, re.S)
        filas.append((lab, val, des.group(0) if des else ''))

    # Fotos: la principal + las de la galería que no sean la misma
    gal_m = re.search(r'<section class="product-gallery.*?</section>', main, re.S)
    galeria = elementos(r'<img [^>]*>', gal_m.group(0)) if gal_m else []
    src_hero = re.search(r'src="([^"]+)"', hero).group(1)
    fotos = [hero]
    vistos = {src_hero}
    for img in galeria:
        src = re.search(r'src="([^"]+)"', img).group(1)
        if src in vistos: continue
        vistos.add(src)
        fotos.append(img)

    # Cierre: el título y la frase propios de cada producto
    cta = re.search(r'<section class="cta-banner.*?</section>', main, re.S).group(0)
    cta_h2 = uno(r'<h2[^>]*>.*?</h2>', cta, 'cta h2').group(0).replace('<h2 ', '<h2 class="reveal" id="ciTitulo" style="--d:.08s" ', 1)
    cta_p = uno(r'<p[^>]*>.*?</p>', cta, 'cta p').group(0).replace('<p ', '<p class="ci-sub reveal" style="--d:.16s" ', 1)

    slides = '\n'.join(f'                            <figure class="pp-slide">{img}</figure>' for img in fotos)
    lista = '\n'.join(f'                <div><dt>{l}</dt><dd><b>{v}</b>{d2}</dd></div>' for l, v, d2 in filas)
    envio_b = ('<b data-en="Free tracked shipping">Envío gratis con rastreo</b>' if gratis else '<b data-en="Tracked shipping">Envío con rastreo</b>')
    CAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M8 2.5v4M16 2.5v4M3 10h18"/></svg>'

    nuevo = f'''    <main class="pp">
        <!-- ================= PRODUCTO (opción A del dueño "Compra clara", 2026-11-30) =================
             assets/producto.css + producto.js. Lo arma server/scripts/producto/rehacer.py a partir de la
             página vieja: textos (es + data-en), fotos, precio, badge, condición y botón de carrito.
             stock-sync.js sigue marcando "Vendido"/"Queda 1" por data-inv. -->
        <section class="pp-top container" data-inv="{inv}">
            <a class="pp-migas" href="/products"><span aria-hidden="true">←</span> <span data-en="Products">Productos</span></a>
            <div class="pp-grid">
                <div class="pp-gal">
                    <div class="pp-foto">
                        {badge}
                        <div class="pp-pista" id="ppPista" tabindex="0" aria-label="Fotos del equipo" data-en-aria="Device photos">
{slides}
                        </div>
                        <div class="pp-puntos" id="ppPuntos" aria-hidden="true"></div>
                    </div>
                    <div class="pp-minis" id="ppMinis"></div>
                </div>
                <div class="pp-panel">
                    {ceja}
                    {h1}
                    {sub}
                    <div class="pp-precio price-detail">
                        {precio}
                    </div>
                    {picker.group(0) if picker else ''}
                    <div class="pp-acc">
                        {boton}
                        {cita}
                    </div>
                    <div class="pp-logos"><img src="assets/img/pago/metodos.svg" width="268" height="22" alt="Visa, Mastercard, American Express, Discover, Apple Pay, Google Pay y Klarna" data-en-alt="Visa, Mastercard, American Express, Discover, Apple Pay, Google Pay and Klarna"></div>
                    <ul class="pp-conf">
                        <li>{IC['original']}<p><b data-en="Checked in our shop">Revisado en nuestro taller</b><span data-en="We test everything before selling it.">Probamos todo antes de venderlo.</span></p></li>
                        <li>{IC['garantia']}<p><b data-en="90-day warranty">Garantía de 90 días</b><span data-en="If it fails, we repair it, replace it or refund you.">Si falla, lo reparamos, lo cambiamos o te devolvemos el dinero.</span></p></li>
                        <li>{IC['camion']}<p>{envio_b}<span data-en="Anywhere in the U.S., or pick it up in Hoover.">A todo EE. UU., o recógelo en Hoover.</span></p></li>
                    </ul>
                </div>
            </div>
        </section>

        <section class="pp-specs container">
            <h2 class="pp-t reveal" data-en="What it has">Lo que tiene</h2>
            <dl class="pp-lista reveal">
{lista}
            </dl>
            {desc.replace('<p class="product-desc"', '<p class="pp-desc reveal"', 1)}
        </section>

        <section class="pp-rel container" id="ppRel" hidden aria-labelledby="ppRelT">
            <h2 id="ppRelT" data-en="You may also like">También te puede interesar</h2>
            <div class="pp-rel-fila" id="ppRelFila"></div>
        </section>

        <!-- Cierre de citas: el mismo del inicio (assets/cierre.css), con el texto de este producto -->
        <section class="ci" aria-labelledby="ciTitulo">
            <div class="ci-brillo reveal" aria-hidden="true"></div>
            <div class="ci-wrap">
                <div>
                    <span class="eyebrow reveal" data-en="Appointments">Citas</span>
                    {cta_h2}
                    {cta_p}
                    <div class="ci-acciones">
                        <a class="ci-btn reveal" style="--d:.24s" href="/book-appointment">{CAL}<span data-en="Book appointment">Reservar cita</span></a>
                        <span class="ci-otros reveal" style="--d:.36s"><span data-en="or message us on">o escríbenos por</span> <a href="https://wa.me/18018017359?text=Hola%2C%20me%20gustar%C3%ADa%20hablar%20con%20un%20agente." target="_blank" rel="noopener">WhatsApp</a> · <span data-en="text">mensaje al</span> <a href="sms:+13854612042">(385) 461-2042</a></span>
                    </div>
                </div>
                <div class="ci-qr reveal" style="--d:.5s">
                    <img draggable="false" src="assets/img/qr-citas-blanco.svg" alt="Código QR para agendar una cita en ElectronicST" data-en-alt="QR code to book an appointment at ElectronicST" width="156" height="156" loading="lazy">
                    <span><span data-en="On a computer?">¿En la computadora?</span><br><span data-en="Scan to book">Escanea y agenda</span><br><span data-en="from your phone">desde tu teléfono</span></span>
                </div>
            </div>
            <div class="ci-linea reveal" aria-hidden="true"></div>
        </section>

        <!-- Teléfono: barra fija con el precio y "Agregar al carrito" (producto.js) -->
        <div class="pp-barra" id="ppBarra" hidden>
            <p><b id="ppBarraPrecio"></b><small id="ppBarraNota"></small></p>
            <button type="button" class="pp-btn-1" id="ppBarraBtn" data-en="Add to cart">Agregar al carrito</button>
        </div>
    </main>'''
    s = s[:main_i] + nuevo + s[main_j:]
    a = '    <link rel="stylesheet" href="assets/site-v3.css">\n'
    assert s.count(a) == 1
    s = s.replace(a, a + '    <link rel="stylesheet" href="assets/producto.css">\n    <link rel="stylesheet" href="assets/cierre.css">\n')
    # vt.js va en el <head> SIN defer: elige qué foto viaja al cambiar de página (2026-12-01).
    a = '    <script src="assets/i18n.js"></script>\n'
    if 'assets/vt.js' not in s and s.count(a) == 1:
        s = s.replace(a, a + '    <script src="assets/vt.js"></script>\n')
    # Navidad (se prende sola del 1 dic. al 6 ene.): navidad.js en el <head> sin
    # defer y navidad.css tras site-v3.css (2026-12-01).
    if 'assets/navidad.js' not in s and s.count(a) == 1:
        s = s.replace(a, a + '    <script src="assets/navidad.js"></script>\n')
    # Píxel de Meta (2026-12-05): justo después de i18n.js, sin defer.
    if 'assets/pixel.js' not in s and s.count(a) == 1:
        s = s.replace(a, a + '    <script src="assets/pixel.js"></script>\n')
    # Visitas en vivo para la página "En vivo" del panel (2026-12-06): tras el píxel, con defer.
    c = '    <script src="assets/pixel.js"></script>\n'
    if 'assets/vivo.js' not in s and s.count(c) == 1:
        s = s.replace(c, c + '    <script src="assets/vivo.js" defer></script>\n')
    b ='    <link rel="stylesheet" href="assets/site-v3.css">\n'
    if 'assets/navidad.css' not in s and s.count(b) == 1:
        s = s.replace(b, b + '    <link rel="stylesheet" href="assets/navidad.css">\n')
    s = re.sub(r'<body( class="[^"]*")?>', '<body class="fondo-negro producto">', s, count=1)
    a = '    <script src="assets/stock-sync.js" defer></script>\n'
    assert s.count(a) == 1
    s = s.replace(a, a + '    <script src="assets/producto.js" defer></script>\n')
    open(F, 'w', encoding='utf-8', newline='').write(s)
    print('ok', slug, '· fotos', len(fotos), '· filas', len(filas), '· condición' if picker else '', '· envío gratis' if gratis else '')

for p in (sys.argv[1:] or PAGINAS):
    rehacer(p)

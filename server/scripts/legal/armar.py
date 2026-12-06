# Arma terms.html, repair-terms.html y privacy.html (raíz del repo) desde contenido.py.
# Uso: python server/scripts/legal/armar.py  y luego  node server/scripts/copy-frontend.js
# Cambia la fecha FECHA de contenido.py cuando cambie el texto.
import os, sys, html
D = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, D)
from contenido import DOCS, FECHA

ROOT = os.path.abspath(os.path.join(D, '..', '..', '..'))
SITIO = 'https://electronicservicetechnology.com'

def attr(s):
    return html.escape(s, quote=True)

def txt(tag, es, en, extra=''):
    """Elemento con texto en español y su inglés (data-en o data-en-html)."""
    clave = 'data-en-html' if '<' in en else 'data-en'
    return '<%s%s %s="%s">%s</%s>' % (tag, extra, clave, attr(en), es, tag)

NAV = '''    <nav class="nav">
        <div class="container nav-inner">
            <a href="/" class="brand">
                <img draggable="false" src="assets/img/logo-cruise.png" alt="ElectronicST" class="logo-desktop" data-en-alt="ElectronicST">
                <img draggable="false" src="assets/img/logo-cruise.png" alt="ElectronicST" class="logo-mobile" data-en-alt="ElectronicST">
                <span data-en="ElectronicST">ElectronicST</span>
            </a>
            <button class="burger" aria-label="Abrir menú" aria-expanded="false" data-en-aria="Open menu">
                <span></span><span></span><span></span>
            </button>
            <div class="nav-links">
                <a href="/" data-en="Home">Inicio</a>
                <a href="/products" data-en="Products">Productos</a>
                <a href="/track" data-en="My order">Mi pedido</a>
                <a href="/book-appointment" class="btn btn-blue btn-sm nav-cta" data-en="Book appointment">Reservar cita</a>
            </div>
        </div>
    </nav>
'''

PIE = '''    <!-- ================= FOOTER (opción B del dueño, assets/pie.css|js) =================
         Enlaces, dirección / horario con "Abierto ahora" en vivo / número, y el nombre gigante. -->
    <footer class="pie">
        <div class="pie-linea" aria-hidden="true"></div>
        <div class="pie-in">
            <div class="pie-top">
                <nav class="pie-links" aria-label="Enlaces del pie de página" data-en-aria="Footer links">
                    <a href="/products" data-en="Products">Productos</a>
                    <a href="/track" data-en="My order">Mi pedido</a>
                    <a href="/reviews" data-en="Reviews">Reseñas</a>
                    <a href="/book-appointment" data-en="Book appointment">Reservar cita</a>
                </nav>
                <div class="pie-datos">
                    <a class="pie-dir" href="https://maps.google.com/?q=3659%20Lorna%20Rd%20Suite%20157%2C%20Hoover%2C%20AL%2035216" target="_blank" rel="noopener">3659 Lorna Rd Suite 157, Hoover, AL 35216</a>
                    <span><span data-en="Mon–Sat · 10 a.m.–3 p.m.">Lun–sáb · 10 a.m.–3 p.m.</span><span class="pie-estado" hidden></span></span>
                    <span><a class="pie-tel" href="sms:+13854612042">(385) 461-2042</a> · <span data-en="Text only">Solo mensajes</span></span>
                </div>
            </div>
        </div>
        <div class="pie-nombre" aria-hidden="true">ElectronicST</div>
        <div class="pie-in">
            <div class="pie-bot">
                <span>© <span class="pie-anio">2026</span> ElectronicST · <a href="/terms" data-en="Terms">Términos</a> · <a href="/repair-terms" data-en="Repair terms">Servicio técnico</a> · <a href="/privacy" data-en="Privacy">Privacidad</a></span>
                <span data-en="Secure checkout · card or PayPal · Ships across the U.S.">Pago seguro con tarjeta o PayPal · Envío a todo EE. UU.</span>
            </div>
        </div>
    </footer>
'''

def pagina(doc):
    t_es, t_en = doc['titulo']
    m_es, m_en = doc['meta']
    secs = doc['secciones']
    o = []
    o.append('<!DOCTYPE html>\n<html lang="es">\n<head>\n')
    o.append('    <meta charset="UTF-8">\n')
    o.append('    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">\n')
    o.append('    <title data-en="%s">%s — ElectronicST</title>\n' % (attr(t_en + ' — ElectronicST'), t_es))
    o.append('    <meta name="description" content="%s" data-en="%s">\n' % (attr(m_es), attr(m_en)))
    o.append('    <meta property="og:title" content="%s">\n' % attr('ElectronicST — ' + t_en))
    o.append('    <meta property="og:description" content="%s">\n' % attr(m_en))
    o.append('    <meta property="og:image" content="%s/assets/img/og-image.png">\n' % SITIO)
    o.append('    <meta property="og:url" content="%s%s">\n' % (SITIO, doc['ruta']))
    o.append('    <meta property="og:type" content="website">\n')
    o.append('    <link rel="canonical" href="%s%s">\n' % (SITIO, doc['ruta']))
    o.append('    <link rel="preconnect" href="https://fonts.googleapis.com">\n')
    o.append('    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n')
    o.append('    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">\n')
    o.append('    <link rel="icon" type="image/png" href="assets/img/favicon.png">\n')
    o.append('    <link rel="stylesheet" href="assets/site-v3.css">\n')
    o.append('    <link rel="stylesheet" href="assets/navidad.css">\n')
    o.append('    <link rel="stylesheet" href="assets/legal.css">\n')
    o.append('    <script src="assets/i18n.js"></script>\n')
    o.append('    <script src="assets/pixel.js"></script>\n')
    o.append('    <script src="assets/vivo.js" defer></script>\n')
    o.append('    <script src="assets/navidad.js"></script>\n')
    o.append('    <link rel="stylesheet" href="assets/pie.css">\n')
    o.append('</head>\n<body class="fondo-negro">\n')
    o.append(NAV)
    o.append('\n    <!-- Página legal generada (ver MEMORIA.md §3, "Páginas legales"). Texto en español + data-en. -->\n')
    o.append('    <main class="lg">\n')
    o.append('        <header class="lg-cab">\n')
    o.append('            <span class="eyebrow" data-en="Legal">Legal</span>\n')
    o.append('            ' + txt('h1', t_es, t_en) + '\n')
    fecha = doc.get('fecha', FECHA)  # una página puede tener su propia fecha
    o.append('            ' + txt('p', fecha[0], fecha[1], ' class="lg-fecha"') + '\n')
    o.append('            ' + txt('p', doc['intro'][0], doc['intro'][1], ' class="lg-intro"') + '\n')
    o.append('        </header>\n')
    o.append('        <nav class="lg-docs" aria-label="Documentos legales" data-en-aria="Legal documents">\n')
    for d in DOCS:
        cur = ' aria-current="page"' if d is doc else ''
        o.append('            ' + txt('a', d['titulo'][0], d['titulo'][1], ' href="%s"%s' % (d['ruta'], cur)) + '\n')
    o.append('        </nav>\n')
    o.append('        <aside class="lg-corto" aria-labelledby="lgCorto">\n')
    o.append('            ' + txt('h2', 'En corto', 'In short', ' id="lgCorto"') + '\n')
    o.append('            <ul>\n')
    for es, en in doc['corto']:
        o.append('                ' + txt('li', es, en) + '\n')
    o.append('            </ul>\n        </aside>\n')
    o.append('        <div class="lg-cuerpo">\n')
    # Índice de la computadora
    o.append('            <nav class="lg-indice" aria-labelledby="lgIndice">\n')
    o.append('                ' + txt('h2', 'Contenido', 'Contents', ' id="lgIndice"') + '\n                <ol>\n')
    for i, s in enumerate(secs, 1):
        o.append('                    <li><a href="#%s"><span class="lg-n">%02d</span>%s</a></li>\n' % (s['id'], i, txt('span', s['h'][0], s['h'][1])))
    o.append('                </ol>\n            </nav>\n')
    o.append('            <article class="lg-art">\n')
    # Índice plegable del teléfono
    o.append('                <details class="lg-indice-tel">\n')
    o.append('                    <summary><span data-en="Contents · %d sections">Contenido · %d secciones</span></summary>\n' % (len(secs), len(secs)))
    o.append('                    <ol>\n')
    for i, s in enumerate(secs, 1):
        o.append('                        <li><a href="#%s"><span class="lg-n">%02d</span>%s</a></li>\n' % (s['id'], i, txt('span', s['h'][0], s['h'][1])))
    o.append('                    </ol>\n                </details>\n')
    for i, s in enumerate(secs, 1):
        o.append('                <section class="lg-sec" id="%s">\n' % s['id'])
        o.append('                    <h2><span class="lg-n">%02d</span>%s</h2>\n' % (i, txt('span', s['h'][0], s['h'][1])))
        for b in s['b']:
            if b[0] == 'p':
                o.append('                    ' + txt('p', b[1], b[2]) + '\n')
            elif b[0] == 'nota':
                o.append('                    ' + txt('p', b[1], b[2], ' class="lg-nota"') + '\n')
            elif b[0] == 'ul':
                o.append('                    <ul>\n')
                for es, en in b[1]:
                    o.append('                        ' + txt('li', es, en) + '\n')
                o.append('                    </ul>\n')
        o.append('                </section>\n')
    o.append('            </article>\n        </div>\n    </main>\n\n')
    o.append(PIE)
    o.append('\n    <script src="assets/security.js" defer></script>\n')
    o.append('    <script src="assets/transitions.js" defer></script>\n')
    o.append('    <script src="assets/cart.js" defer></script>\n')
    o.append('    <script src="assets/chat.js" defer></script>\n')
    o.append('    <script src="assets/site.js" defer></script>\n')
    o.append('    <script src="assets/legal.js" defer></script>\n')
    o.append('    <script src="assets/pie.js" defer></script>\n')
    o.append('</body>\n</html>\n')
    return ''.join(o)

for doc in DOCS:
    s = pagina(doc)
    open(os.path.join(ROOT, doc['archivo']), 'w', encoding='utf-8', newline='').write(s)
    print('ok', doc['archivo'], len(s), 'secciones', len(doc['secciones']))

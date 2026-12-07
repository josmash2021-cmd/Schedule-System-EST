# Agrega las iPad nuevas al catálogo (2026-12-05).
# Uso: python server/scripts/producto/agregar_ipads.py [--imagenes]
# --imagenes vuelve a descargar las fotos ilustrativas oficiales de Apple.
# Fotos: PNG con fondo transparente de Apple Support. Las de iPad 2019/2020 y
# Pro M1 vienen de "Identify your iPad model" (support.apple.com/108043):
# las primeras opciones eran tres iPad diminutos en fila y una foto con fondo
# negro, que se veían mal en la tarjeta cuadrada.
import html
import io
import os
import re
import sys
import urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))

MODELOS = [
    {
        'slug': 'ipad-7-2019', 'year': 2019, 'line': 'iPad', 'name': 'iPad 10.2" 2019',
        'chip': 'Apple A10 Fusion', 'chip_card': 'A10 Fusion', 'storage': '32 GB',
        'display': '10.2" Retina', 'connector': 'Lightning', 'security': 'Touch ID',
        'pencil': 'Apple Pencil (1.ª generación)', 'pencil_en': 'Apple Pencil (1st generation)',
        'prices': [110, 140, 170],
        'tagline': 'Una tablet sencilla para videos, lectura y tareas básicas.',
        'tagline_en': 'A simple tablet for videos, reading, and everyday basics.',
        'description': 'iPad de séptima generación (2019) con chip A10 Fusion, 32 GB y pantalla Retina de 10.2 pulgadas. Es una opción económica para videos, lectura, correo, navegación y tareas escolares básicas. Esta versión Wi-Fi incluye Touch ID, conector Lightning y compatibilidad con Apple Pencil de primera generación. Revisamos pantalla, touch, batería, cámaras, botones y puerto de carga.',
        'description_en': '7th-generation iPad (2019) with the A10 Fusion chip, 32 GB, and a 10.2-inch Retina display. An affordable option for videos, reading, email, browsing, and basic schoolwork. This Wi-Fi model includes Touch ID, a Lightning connector, and support for the first-generation Apple Pencil. We check the display, touch, battery, cameras, buttons, and charging port.',
        'source': 'https://support.apple.com/en-us/111911',
        'image_source': 'https://cdsassets.apple.com/live/7WUAS350/images/ipad/ipad/ipad-7th-gen.png',
    },
    {
        'slug': 'ipad-8-2020', 'year': 2020, 'line': 'iPad', 'name': 'iPad 10.2" 2020',
        'chip': 'Apple A12 Bionic', 'chip_card': 'A12 Bionic', 'storage': '32 GB',
        'display': '10.2" Retina', 'connector': 'Lightning', 'security': 'Touch ID',
        'pencil': 'Apple Pencil (1.ª generación)', 'pencil_en': 'Apple Pencil (1st generation)',
        'prices': [140, 175, 210],
        'tagline': 'Más rapidez para escuela, videos y uso diario.',
        'tagline_en': 'More speed for school, videos, and everyday use.',
        'description': 'iPad de octava generación (2020) con chip A12 Bionic, 32 GB y pantalla Retina de 10.2 pulgadas. Ofrece mejor respuesta que la generación 2019 para clases, videollamadas, juegos y navegación. Es la versión Wi-Fi, con Touch ID, conector Lightning y compatibilidad con Apple Pencil de primera generación. Revisamos touch, batería, cámaras, botones, sonido y carga.',
        'description_en': '8th-generation iPad (2020) with the A12 Bionic chip, 32 GB, and a 10.2-inch Retina display. It feels more responsive than the 2019 generation for classes, video calls, games, and browsing. This Wi-Fi model has Touch ID, a Lightning connector, and first-generation Apple Pencil support. We check touch, battery, cameras, buttons, sound, and charging.',
        'source': 'https://support.apple.com/en-us/118451',
        'image_source': 'https://cdsassets.apple.com/live/7WUAS350/images/ipad/ipad/ipad-8th-gen-colors.png',
    },
    {
        'slug': 'ipad-9-2021', 'year': 2021, 'line': 'iPad', 'name': 'iPad 10.2" 2021',
        'chip': 'Apple A13 Bionic', 'chip_card': 'A13 Bionic', 'storage': '64 GB',
        'display': '10.2" Retina · True Tone', 'connector': 'Lightning', 'security': 'Touch ID',
        'pencil': 'Apple Pencil (1.ª generación)', 'pencil_en': 'Apple Pencil (1st generation)',
        'prices': [180, 225, 270],
        'tagline': 'Doble almacenamiento y cámara Center Stage.',
        'tagline_en': 'Double the storage and a Center Stage camera.',
        'description': 'iPad de novena generación (2021) con chip A13 Bionic, 64 GB y pantalla Retina de 10.2 pulgadas con True Tone. Su cámara frontal ultra gran angular de 12 MP incorpora Center Stage para videollamadas. Es una tablet Wi-Fi práctica para estudio y entretenimiento, con Touch ID, Lightning y soporte para Apple Pencil de primera generación.',
        'description_en': '9th-generation iPad (2021) with the A13 Bionic chip, 64 GB, and a 10.2-inch Retina display with True Tone. Its 12MP Ultra Wide front camera includes Center Stage for video calls. A practical Wi-Fi tablet for school and entertainment, with Touch ID, Lightning, and first-generation Apple Pencil support.',
        'source': 'https://support.apple.com/en-us/111898',
        'image_source': 'https://cdsassets.apple.com/live/SZLF0YNV/images/sp/111898_sp849-ipad-9gen-480.png',
    },
    {
        'slug': 'ipad-air-4-2020', 'year': 2020, 'line': 'iPad Air', 'name': 'iPad Air 10.9" 2020',
        'chip': 'Apple A14 Bionic', 'chip_card': 'A14 Bionic', 'storage': '64 GB',
        'display': '10.9" Liquid Retina', 'connector': 'USB-C', 'security': 'Touch ID',
        'pencil': 'Apple Pencil (2.ª generación)', 'pencil_en': 'Apple Pencil (2nd generation)',
        'prices': [250, 300, 350],
        'tagline': 'Diseño moderno, USB-C y Apple Pencil de segunda generación.',
        'tagline_en': 'A modern design, USB-C, and second-generation Apple Pencil support.',
        'description': 'iPad Air de cuarta generación (2020) con chip A14 Bionic, 64 GB y pantalla Liquid Retina de 10.9 pulgadas. Su diseño sin botón frontal integra Touch ID en el botón superior. USB-C y la compatibilidad con Apple Pencil de segunda generación la hacen útil para notas, dibujo, escuela y multitarea. Esta es la versión Wi-Fi.',
        'description_en': '4th-generation iPad Air (2020) with the A14 Bionic chip, 64 GB, and a 10.9-inch Liquid Retina display. Its design removes the front button and puts Touch ID in the top button. USB-C and second-generation Apple Pencil support make it useful for notes, drawing, school, and multitasking. This is the Wi-Fi model.',
        'source': 'https://support.apple.com/en-us/111905',
        'image_source': 'https://cdsassets.apple.com/live/SZLF0YNV/images/sp/111905_sp828ipad-air-ipados14-960.png',
    },
    {
        'slug': 'ipad-air-5-2022', 'year': 2022, 'line': 'iPad Air', 'name': 'iPad Air 10.9" M1 2022',
        'chip': 'Apple M1 · CPU de 8 núcleos', 'chip_card': 'Chip M1', 'storage': '64 GB',
        'display': '10.9" Liquid Retina', 'connector': 'USB-C', 'security': 'Touch ID',
        'pencil': 'Apple Pencil (2.ª generación)', 'pencil_en': 'Apple Pencil (2nd generation)',
        'prices': [325, 375, 425],
        'tagline': 'Potencia M1 para estudiar, crear y jugar.',
        'tagline_en': 'M1 power for school, creative work, and games.',
        'description': 'iPad Air de quinta generación (2022) con chip Apple M1, 64 GB y pantalla Liquid Retina de 10.9 pulgadas. El M1 ofrece rendimiento suficiente para edición ligera, juegos y multitarea. Incluye Touch ID en el botón superior, USB-C, cámara frontal Center Stage de 12 MP y compatibilidad con Apple Pencil de segunda generación. Versión Wi-Fi.',
        'description_en': '5th-generation iPad Air (2022) with the Apple M1 chip, 64 GB, and a 10.9-inch Liquid Retina display. M1 delivers enough performance for light editing, games, and multitasking. It includes Touch ID in the top button, USB-C, a 12MP Center Stage front camera, and second-generation Apple Pencil support. Wi-Fi model.',
        'source': 'https://support.apple.com/en-us/111887',
        'image_source': 'https://cdsassets.apple.com/live/SZLF0YNV/images/sp/111887_sp866-ipad-air-5gen.png',
    },
    {
        'slug': 'ipad-air-m2-2024', 'year': 2024, 'line': 'iPad Air', 'name': 'iPad Air 11" M2 2024',
        'chip': 'Apple M2 · CPU de 8 núcleos', 'chip_card': 'Chip M2', 'storage': '128 GB',
        'display': '11" Liquid Retina', 'connector': 'USB-C', 'security': 'Touch ID',
        'pencil': 'Apple Pencil Pro', 'pencil_en': 'Apple Pencil Pro',
        'prices': [375, 425, 475],
        'tagline': 'M2, 128 GB y cámara frontal en orientación horizontal.',
        'tagline_en': 'M2, 128 GB, and a landscape front camera.',
        'description': 'iPad Air de 11 pulgadas (2024) con chip Apple M2, 128 GB y pantalla Liquid Retina. La cámara frontal de 12 MP está en el borde horizontal para videollamadas más naturales. Es compatible con Apple Pencil Pro y ofrece Touch ID y USB-C. Una versión Wi-Fi equilibrada para trabajo, estudio y creación de contenido.',
        'description_en': '11-inch iPad Air (2024) with the Apple M2 chip, 128 GB, and a Liquid Retina display. Its 12MP front camera sits on the landscape edge for more natural video calls. It supports Apple Pencil Pro and includes Touch ID and USB-C. A well-balanced Wi-Fi model for work, school, and content creation.',
        'source': 'https://support.apple.com/en-us/119894',
        'image_source': 'https://cdsassets.apple.com/live/7WUAS350/images/tech-specs/ipad-air-11-inch-m2.png',
    },
    {
        'slug': 'ipad-air-m3-2025', 'year': 2025, 'line': 'iPad Air', 'name': 'iPad Air 11" M3 2025',
        'chip': 'Apple M3 · CPU de 8 núcleos', 'chip_card': 'Chip M3', 'storage': '128 GB',
        'display': '11" Liquid Retina', 'connector': 'USB-C', 'security': 'Touch ID',
        'pencil': 'Apple Pencil Pro', 'pencil_en': 'Apple Pencil Pro',
        'prices': [425, 475, 525],
        'tagline': 'Rendimiento M3 y compatibilidad con Apple Pencil Pro.',
        'tagline_en': 'M3 performance and Apple Pencil Pro support.',
        'description': 'iPad Air de 11 pulgadas (2025) con chip Apple M3, 128 GB y pantalla Liquid Retina. Su GPU de 9 núcleos añade ray tracing por hardware para juegos y gráficos compatibles. Mantiene Touch ID, USB-C, cámara frontal Center Stage en horizontal y compatibilidad con Apple Pencil Pro. Es la versión Wi-Fi.',
        'description_en': '11-inch iPad Air (2025) with the Apple M3 chip, 128 GB, and a Liquid Retina display. Its 9-core GPU adds hardware-accelerated ray tracing for supported games and graphics. It retains Touch ID, USB-C, a landscape Center Stage front camera, and Apple Pencil Pro support. This is the Wi-Fi model.',
        'source': 'https://support.apple.com/en-us/122241',
        'image_source': 'https://cdsassets.apple.com/live/7WUAS350/images/tech-specs/122241-122242-ipad-air-11inch-13inch-m3.png',
    },
    {
        'slug': 'ipad-air-m4-2026', 'year': 2026, 'line': 'iPad Air', 'name': 'iPad Air 11" M4 2026',
        'chip': 'Apple M4 · 12 GB de memoria unificada', 'chip_card': 'Chip M4', 'storage': '128 GB',
        'display': '11" Liquid Retina', 'connector': 'USB-C', 'security': 'Touch ID',
        'pencil': 'Apple Pencil Pro', 'pencil_en': 'Apple Pencil Pro',
        'prices': [475, 525, 575],
        'tagline': 'La Air más reciente, con M4 y 12 GB de memoria.',
        'tagline_en': 'The latest Air, with M4 and 12 GB of memory.',
        'description': 'iPad Air de 11 pulgadas (2026) con chip Apple M4, 12 GB de memoria unificada y 128 GB de almacenamiento. La memoria adicional ayuda con multitarea y aplicaciones exigentes, mientras el M4 mejora el rendimiento de esta generación. Incluye pantalla Liquid Retina, Touch ID, USB-C y compatibilidad con Apple Pencil Pro. Versión Wi-Fi.',
        'description_en': '11-inch iPad Air (2026) with the Apple M4 chip, 12 GB of unified memory, and 128 GB of storage. Additional memory helps with multitasking and demanding apps, while M4 improves this generation’s performance. It includes a Liquid Retina display, Touch ID, USB-C, and Apple Pencil Pro support. Wi-Fi model.',
        'source': 'https://support.apple.com/en-us/126471',
        'image_source': 'https://cdsassets.apple.com/live/7WUAS350/images/tech-specs/ipad-air-11-inch-m4.png',
    },
    {
        'slug': 'ipad-pro-m1-2021', 'year': 2021, 'line': 'iPad Pro', 'name': 'iPad Pro 11" M1 2021',
        'chip': 'Apple M1 · CPU de 8 núcleos', 'chip_card': 'Chip M1', 'storage': '128 GB',
        'display': '11" Liquid Retina · ProMotion 120 Hz', 'connector': 'Thunderbolt / USB 4', 'security': 'Face ID',
        'pencil': 'Apple Pencil (2.ª generación)', 'pencil_en': 'Apple Pencil (2nd generation)',
        'prices': [375, 450, 525],
        'tagline': 'Pantalla a 120 Hz, Face ID y potencia M1.',
        'tagline_en': 'A 120 Hz display, Face ID, and M1 performance.',
        'description': 'iPad Pro de 11 pulgadas (2021) con chip Apple M1, 128 GB y pantalla Liquid Retina con ProMotion de hasta 120 Hz. Face ID, Thunderbolt / USB 4, cuatro bocinas y LiDAR la distinguen de la Air. Es compatible con Apple Pencil de segunda generación y resulta adecuada para edición, dibujo y multitarea. Versión Wi-Fi.',
        'description_en': '11-inch iPad Pro (2021) with the Apple M1 chip, 128 GB, and a Liquid Retina display with up to 120 Hz ProMotion. Face ID, Thunderbolt / USB 4, four speakers, and LiDAR set it apart from the Air. It supports the second-generation Apple Pencil and is well suited to editing, drawing, and multitasking. Wi-Fi model.',
        'source': 'https://support.apple.com/en-us/111897',
        'image_source': 'https://cdsassets.apple.com/live/7WUAS350/images/ipad/ipad/2021-ipad-pro-11-colors.png',
    },
    {
        'slug': 'ipad-pro-m2-2022', 'year': 2022, 'line': 'iPad Pro', 'name': 'iPad Pro 11" M2 2022',
        'chip': 'Apple M2 · CPU de 8 núcleos', 'chip_card': 'Chip M2', 'storage': '128 GB',
        'display': '11" Liquid Retina · ProMotion 120 Hz', 'connector': 'Thunderbolt / USB 4', 'security': 'Face ID',
        'pencil': 'Apple Pencil (2.ª generación)', 'pencil_en': 'Apple Pencil (2nd generation)',
        'prices': [450, 525, 600],
        'tagline': 'M2, ProMotion y vista flotante del Apple Pencil.',
        'tagline_en': 'M2, ProMotion, and Apple Pencil hover.',
        'description': 'iPad Pro de 11 pulgadas (2022) con chip Apple M2, 128 GB y pantalla Liquid Retina con ProMotion de hasta 120 Hz. Añade vista flotante con Apple Pencil de segunda generación para previsualizar trazos en apps compatibles. Incluye Face ID, Thunderbolt / USB 4, cuatro bocinas y LiDAR. Esta es la versión Wi-Fi.',
        'description_en': '11-inch iPad Pro (2022) with the Apple M2 chip, 128 GB, and a Liquid Retina display with up to 120 Hz ProMotion. It adds hover with the second-generation Apple Pencil to preview strokes in supported apps. It includes Face ID, Thunderbolt / USB 4, four speakers, and LiDAR. This is the Wi-Fi model.',
        'source': 'https://support.apple.com/en-us/111842',
        'image_source': 'https://cdsassets.apple.com/live/SZLF0YNV/images/sp/111841_ipad-pro-4gen-mainimage.png',
    },
    {
        'slug': 'ipad-pro-m4-2024', 'year': 2024, 'line': 'iPad Pro', 'name': 'iPad Pro 11" M4 2024',
        'chip': 'Apple M4 · GPU de 10 núcleos', 'chip_card': 'Chip M4', 'storage': '256 GB',
        'display': '11" Ultra Retina XDR · OLED · 120 Hz', 'connector': 'Thunderbolt / USB 4', 'security': 'Face ID',
        'pencil': 'Apple Pencil Pro', 'pencil_en': 'Apple Pencil Pro',
        'prices': [650, 725, 800],
        'tagline': 'Pantalla OLED Ultra Retina XDR en un cuerpo delgado.',
        'tagline_en': 'An Ultra Retina XDR OLED display in a thin body.',
        'description': 'iPad Pro de 11 pulgadas (2024) con chip Apple M4, 256 GB y pantalla Ultra Retina XDR con tecnología OLED en tándem y ProMotion de hasta 120 Hz. Ofrece negros profundos y excelente contraste para fotografía, video y diseño. Incluye Face ID, Thunderbolt / USB 4 y compatibilidad con Apple Pencil Pro. Versión Wi-Fi.',
        'description_en': '11-inch iPad Pro (2024) with the Apple M4 chip, 256 GB, and an Ultra Retina XDR display with tandem OLED technology and up to 120 Hz ProMotion. Deep blacks and outstanding contrast support photography, video, and design work. It includes Face ID, Thunderbolt / USB 4, and Apple Pencil Pro support. Wi-Fi model.',
        'source': 'https://support.apple.com/en-us/119892',
        'image_source': 'https://cdsassets.apple.com/live/7WUAS350/images/tech-specs/ipad-pro-11-inch-13-inch.png',
    },
    {
        'slug': 'ipad-pro-m5-2025', 'year': 2025, 'line': 'iPad Pro', 'name': 'iPad Pro 11" M5 2025',
        'chip': 'Apple M5 · GPU de 10 núcleos', 'chip_card': 'Chip M5', 'storage': '256 GB',
        'display': '11" Ultra Retina XDR · OLED · 120 Hz', 'connector': 'Thunderbolt / USB 4', 'security': 'Face ID',
        'pencil': 'Apple Pencil Pro', 'pencil_en': 'Apple Pencil Pro',
        'prices': [750, 825, 900],
        'tagline': 'La Pro más reciente: M5 y pantalla OLED XDR.',
        'tagline_en': 'The latest Pro: M5 and an OLED XDR display.',
        'description': 'iPad Pro de 11 pulgadas (2025) con chip Apple M5, 256 GB y pantalla Ultra Retina XDR OLED con ProMotion de hasta 120 Hz. Sus aceleradores neuronales y su GPU de 10 núcleos están orientados a apps profesionales, edición e inteligencia artificial en el dispositivo. Incluye Face ID, Thunderbolt / USB 4 y compatibilidad con Apple Pencil Pro. Versión Wi-Fi.',
        'description_en': '11-inch iPad Pro (2025) with the Apple M5 chip, 256 GB, and an Ultra Retina XDR OLED display with up to 120 Hz ProMotion. Its Neural Accelerators and 10-core GPU are designed for professional apps, editing, and on-device AI. It includes Face ID, Thunderbolt / USB 4, and Apple Pencil Pro support. Wi-Fi model.',
        'source': 'https://support.apple.com/en-us/125406',
        'image_source': 'https://cdsassets.apple.com/live/7WUAS350/images/tech-specs/ipad-pro-11-inch-m5.png',
    },
]

CONDICIONES = [('Bueno', 'Good', 'bueno'), ('Muy bueno', 'Very good', 'muybueno'), ('Excelente', 'Excellent', 'excelente')]
CART_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h2.2l2.1 10.2a1.6 1.6 0 0 0 1.6 1.3h8.4a1.6 1.6 0 0 0 1.6-1.2L20.5 8H6.2"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/><path d="M13 9.5v4M11 11.5h4"/></svg>'
CAL_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M8 2.5v4M16 2.5v4M3 10h18"/></svg>'


def e(value):
    return html.escape(str(value), quote=True)


def money(value):
    return '$' + format(value, ',d')


def img_path(model):
    return 'assets/img/ipads/' + model['slug'] + '.jpg'


def specs(model):
    return f"{model['chip_card']} · {model['storage']} · Wi-Fi"


def guardar(ruta, contenido):
    destino = os.path.join(ROOT, ruta)
    with open(destino, 'w', encoding='utf-8', newline='\n') as f:
        f.write(contenido)
    print('ok', ruta)


def descargar_imagenes():
    from PIL import Image, ImageChops
    destino = os.path.join(ROOT, 'assets', 'img', 'ipads')
    os.makedirs(destino, exist_ok=True)
    for model in MODELOS:
        req = urllib.request.Request(model['image_source'], headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=45) as response:
            source = Image.open(io.BytesIO(response.read())).convert('RGBA')
        alpha = source.getchannel('A')
        if alpha.getextrema()[0] < 255:
            recorte = alpha.getbbox()
        else:
            rgb = source.convert('RGB')
            fondo = Image.new('RGB', rgb.size, rgb.getpixel((0, 0)))
            recorte = ImageChops.difference(rgb, fondo).convert('L').point(lambda v: 255 if v > 12 else 0).getbbox()
        if recorte:
            source = source.crop(recorte)
        escala = min(1080 / source.width, 760 / source.height)
        source = source.resize((round(source.width * escala), round(source.height * escala)), Image.Resampling.LANCZOS)
        canvas = Image.new('RGBA', (1200, 1200), (245, 245, 247, 255))
        x = (1200 - source.width) // 2
        y = (1200 - source.height) // 2
        canvas.alpha_composite(source, (x, y))
        salida = os.path.join(destino, model['slug'] + '.jpg')
        canvas.convert('RGB').save(salida, 'JPEG', quality=89, optimize=True, progressive=True)
        print('foto', model['slug'], '1200x1200')


def pagina(model, plantilla, confianza):
    slug = model['slug']
    img = img_path(model)
    name = model['name']
    spec = specs(model)
    inicio = plantilla.index('    <main class="pp">')
    fin = plantilla.index('    </main>', inicio) + len('    </main>')
    head = plantilla[:inicio]
    tail = plantilla[fin:]

    head = re.sub(r'<title[^>]*>.*?</title>', f'<title data-en="{e(name)} — ElectronicST">{e(name)} — ElectronicST</title>', head, count=1, flags=re.S)
    meta = f'<meta name="description" content="{e(model["description"])} En ElectronicST, Hoover, AL." data-en="{e(model["description_en"])} At ElectronicST, Hoover, AL.">'
    head = re.sub(r'<meta name="description"[^>]*>', meta, head, count=1)
    replacements = {
        'og:title': 'ElectronicST — ' + name,
        'og:description': model['description_en'],
        'og:image': 'https://electronicservicetechnology.com/' + img,
        'og:url': 'https://electronicservicetechnology.com/' + slug,
        'twitter:title': 'ElectronicST — ' + name,
        'twitter:description': model['description_en'],
        'twitter:image': 'https://electronicservicetechnology.com/' + img,
    }
    for prop, value in replacements.items():
        attr = 'property' if prop.startswith('og:') else 'name'
        head = re.sub(r'<meta ' + attr + '="' + re.escape(prop) + r'"[^>]*>', f'<meta {attr}="{prop}" content="{e(value)}">', head, count=1)

    opciones = []
    for i, (cond, cond_en, _) in enumerate(CONDICIONES):
        opciones.append(f'''                        <button type="button" class="condition-option{' active' if i == 0 else ''}" role="radio" aria-checked="{'true' if i == 0 else 'false'}" data-cond="{cond}" data-price="{model['prices'][i]}">
                            <strong data-en="{cond_en}">{cond}</strong>
                            <span data-en="{money(model['prices'][i])}">{money(model['prices'][i])}</span>
                        </button>''')

    filas = [
        ('Chip', 'Chip', model['chip'], model['chip'], 'Rendimiento revisado y listo para usar', 'Checked performance, ready to use'),
        ('Storage', 'Almacenamiento', model['storage'], model['storage'], 'Espacio para tus apps, fotos y archivos', 'Room for your apps, photos, and files'),
        ('Display', 'Pantalla', model['display'], model['display'], 'Touch, imagen y brillo revisados', 'Touch, image quality, and brightness checked'),
        ('Connection', 'Conectividad', 'Wi-Fi · ' + model['connector'], 'Wi-Fi · ' + model['connector'], 'Versión Wi-Fi; no incluye línea celular', 'Wi-Fi model; no cellular plan included'),
        ('Security', 'Seguridad', model['security'], model['security'], 'Bloqueo de pantalla y desbloqueo revisados', 'Screen lock and unlock checked'),
        ('Apple Pencil', 'Apple Pencil', model['pencil'], model['pencil_en'], 'Compatible; se vende por separado', 'Compatible; sold separately'),
        ('Condition', 'Condición', 'Bueno / Muy bueno / Excelente', 'Good / Very good / Excellent', 'Todas funcionales; cambia el estado estético', 'All fully functional; cosmetic condition varies'),
        ('Color', 'Color', 'Según disponibilidad', 'Subject to availability', 'La foto es ilustrativa del modelo', 'Photo is illustrative of the model'),
        ('Includes', 'Incluye', 'Cargador y cable compatibles', 'Compatible charger and cable', 'Incluidos en el precio', 'Included in the price'),
        ('Warranty', 'Garantía', '90 días', '90 days', 'Garantía en tienda incluida', 'In-store warranty included'),
    ]
    lista = '\n'.join(f'''                <div><dt><span class="component-label" data-en="{e(en)}">{e(es)}</span></dt><dd><b><span class="component-value" data-en="{e(value_en)}">{e(value)}</span></b><span class="component-desc" data-en="{e(desc_en)}">{e(desc)}</span></dd></div>''' for en, es, value, value_en, desc, desc_en in filas)

    main = f'''    <main class="pp">
        <!-- Generado por server/scripts/producto/agregar_ipads.py; edita los datos ahí. -->
        <section class="pp-top container" data-inv="{slug}">
            <a class="pp-migas" href="/products"><span aria-hidden="true">←</span> <span data-en="Products">Productos</span></a>
            <div class="pp-grid">
                <div class="pp-gal">
                    <div class="pp-foto">
                        <span class="card-badge" data-en="Available">Disponible</span>
                        <div class="pp-pista" id="ppPista" tabindex="0" aria-label="Fotos del equipo" data-en-aria="Device photos">
                            <figure class="pp-slide"><img style="view-transition-name: prod-{slug}; view-transition-class: producto" draggable="false" src="{img}" alt="Imagen ilustrativa de {e(name)}" data-en-alt="Illustrative image of {e(name)}" fetchpriority="high" width="1200" height="1200"></figure>
                        </div>
                        <div class="pp-puntos" id="ppPuntos" aria-hidden="true"></div>
                    </div>
                    <p class="pp-foto-nota" data-en="Illustrative Apple photo. Color and cosmetic details depend on the unit and the condition you choose.">Foto ilustrativa de Apple. El color y los detalles estéticos dependen de la unidad y de la condición que elijas.</p>
                    <div class="pp-minis" id="ppMinis"></div>
                </div>
                <div class="pp-panel">
                    <span class="eyebrow" data-en="{e(model['line'])}">{e(model['line'])}</span>
                    <h1 data-en="{e(name)}">{e(name)}</h1>
                    <p class="sub" data-en="{e(spec)} · Choose the condition.">{e(spec)} · Elige la condición.</p>
                    <div class="pp-precio price-detail">
                        <small data-en="from">desde</small>
                        <span class="amount" id="priceAmount" data-en="{money(model['prices'][0])}">{money(model['prices'][0])}</span>
                        <small id="priceNote" data-en="free shipping · charger and cable included · 90-day warranty">envío gratis · cargador y cable incluidos · garantía 90 días</small>
                    </div>
                    <div class="condition-picker">
                        <span class="condition-label" data-en="Choose the condition">Elige la condición</span>
                        <div class="condition-options" role="radiogroup" aria-label="Condición del equipo" data-en-aria="Device condition">
{chr(10).join(opciones)}
                        </div>
                    </div>
                    <p class="pp-condicion-ayuda" data-en="Good: visible wear · Very good: light marks · Excellent: outstanding cosmetic condition. Every option is checked and fully functional.">Bueno: señales visibles de uso · Muy bueno: marcas leves · Excelente: estado estético sobresaliente. Todas las opciones están revisadas y funcionan al 100%.</p>
                    <div class="pp-acc">
                        <button type="button" id="addToCart" class="pp-btn-1"
                            data-id="{slug}" data-name="{e(name)}"
                            data-desc="{e(spec)}" data-desc-en="{e(spec)}" data-price="{model['prices'][0]}"
                            data-cond="Bueno" data-ship="0" data-img="{img}">
                            <span data-en="Add to cart">Agregar al carrito</span>
                        </button>
                        <a href="/book-appointment" class="pp-btn-2" data-en="Schedule a visit">Agendar visita</a>
                    </div>
                    <div class="pp-logos"><img src="assets/img/pago/metodos.svg" width="268" height="22" alt="Visa, Mastercard, American Express, Discover, Apple Pay, Google Pay y Klarna" data-en-alt="Visa, Mastercard, American Express, Discover, Apple Pay, Google Pay and Klarna"></div>
                    {confianza}
                </div>
            </div>
        </section>

        <section class="pp-specs container">
            <h2 class="pp-t reveal" data-en="What it has">Lo que tiene</h2>
            <dl class="pp-lista reveal">
{lista}
            </dl>
            <p class="pp-desc reveal" data-en="{e(model['description_en'])} Illustrative photo; color and cosmetic details depend on the selected unit and condition. Free tracked shipping and a 90-day warranty included.">{e(model['description'])} Foto ilustrativa; el color y los detalles estéticos dependen de la unidad y la condición elegida. Incluye envío gratis con rastreo y garantía de 90 días.</p>
        </section>

        <section class="pp-rel container" id="ppRel" hidden aria-labelledby="ppRelT">
            <h2 id="ppRelT" data-en="You may also like">También te puede interesar</h2>
            <div class="pp-rel-fila" id="ppRelFila"></div>
        </section>

        <section class="ci" aria-labelledby="ciTitulo">
            <div class="ci-brillo reveal" aria-hidden="true"></div>
            <div class="ci-wrap">
                <div>
                    <span class="eyebrow reveal" data-en="Appointments">Citas</span>
                    <h2 class="reveal" id="ciTitulo" style="--d:.08s" data-en="Want to see it in person?">¿Quieres verla en persona?</h2>
                    <p class="ci-sub reveal" style="--d:.16s" data-en="Book your appointment and we'll have the {e(name)} ready for you to try, with no obligation.">Agenda tu cita y te preparamos la {e(name)} para que la pruebes sin compromiso.</p>
                    <div class="ci-acciones">
                        <a class="ci-btn reveal" style="--d:.24s" href="/book-appointment">{CAL_SVG}<span data-en="Book appointment">Reservar cita</span></a>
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

        <div class="pp-barra" id="ppBarra" hidden>
            <p><b id="ppBarraPrecio"></b><small id="ppBarraNota"></small></p>
            <button type="button" class="pp-btn-1" id="ppBarraBtn" data-en="Add to cart">Agregar al carrito</button>
        </div>
    </main>'''
    guardar(slug + '.html', head + main + tail)


def tarjeta(model):
    slug = model['slug']
    name = model['name']
    img = img_path(model)
    spec = specs(model)
    price = model['prices'][0]
    return f'''            <article class="pr-card" data-cat="tablet" data-inv="{slug}" data-orden="0" data-precio="{price}" data-precio-texto="{money(price)}" data-href="/{slug}" data-img="{img}" data-nombre="{e(name)}" data-nombre-en="{e(name)}">
                <a class="pr-link" href="/{slug}" aria-label="{e(name)}" data-en-aria="{e(name)}"></a>
                <div class="pr-media"><img style="view-transition-name: prod-{slug}; view-transition-class: producto" draggable="false" src="{img}" alt="Imagen ilustrativa de {e(name)}" data-en-alt="Illustrative image of {e(name)}" width="1200" height="1200" loading="lazy" decoding="async"><span class="pr-badge" data-en="Available">Disponible</span><span class="pr-ilustrativa" data-en="Illustrative photo">Foto ilustrativa</span></div>
                <div class="pr-body">
                    <span class="pr-cat" data-en="{e(model['line'])}">{e(model['line'])}</span>
                    <h3 data-en="{e(name)}">{e(name)}</h3>
                    <p class="pr-frase" data-en="{e(model['tagline_en'])}">{e(model['tagline'])}</p>
                    <p class="pr-specs" data-en="{e(spec)}">{e(spec)}</p>
                    <div class="pr-pie"><div class="pr-precio"><small data-en="from">desde</small><b>{money(price)}</b><small class="pr-envio" data-en="Free shipping">Envío gratis</small></div><button type="button" class="pr-carro add-cart-card"
                        data-id="{slug}" data-name="{e(name)}" data-desc="{e(spec)}" data-desc-en="{e(spec)}" data-price="{price}"
                        data-cond="Bueno" data-ship="0" data-img="{img}" aria-label="Agregar al carrito" data-en-aria="Add to cart">{CART_SVG}<span class="pr-oculto" data-en="Add to cart">Agregar al carrito</span></button></div>
                </div>
            </article>'''


def bloque(ruta, marca, ancla, contenido):
    with open(os.path.join(ROOT, ruta), encoding='utf-8') as f:
        source = f.read()
    if ruta.endswith('.js'):
        start = '  // ' + marca + '_INICIO'
        end = '  // ' + marca + '_FIN'
    else:
        start = f'<!-- {marca}_INICIO -->'
        end = f'<!-- {marca}_FIN -->'
    nuevo = start + '\n' + contenido + '\n' + end
    if start in source:
        patron = re.escape(start) + r'.*?' + re.escape(end)
        source = re.sub(patron, lambda _: nuevo, source, count=1, flags=re.S)
    else:
        if ancla not in source:
            raise ValueError('No encontré el ancla en ' + ruta + ': ' + ancla)
        source = source.replace(ancla, ancla + '\n' + nuevo, 1)
    guardar(ruta, source)


def js(value):
    return "'" + str(value).replace('\\', '\\\\').replace("'", "\\'") + "'"


def actualizar_catalogo():
    entradas = []
    for model in sorted(MODELOS, key=lambda m: m['slug']):
        slug = model['slug']
        for i, (cond, cond_en, cond_slug) in enumerate(CONDICIONES):
            entradas.append(f'''  {js(slug + '-' + cond_slug)}: {{
    name: {js(model['name'])},
    desc: {js(specs(model))},
    descEn: {js(specs(model))},
    cond: {js(cond)},
    condEn: {js(cond_en)},
    price: {model['prices'][i]},
    img: {js(img_path(model))},
    freeShip: true,
  }},''')
    texto = '\n'.join(entradas)
    ruta = 'server/catalog.js'
    with open(os.path.join(ROOT, ruta), encoding='utf-8') as f:
        source = f.read()
    start = '  // IPADS_NUEVAS_INICIO'
    end = '  // IPADS_NUEVAS_FIN'
    nuevo = start + ' (generado por server/scripts/producto/agregar_ipads.py)\n' + texto + '\n' + end
    if start in source:
        source = re.sub(re.escape(start) + r'.*?' + re.escape(end), lambda _: nuevo, source, count=1, flags=re.S)
    else:
        ancla = '};\n\nfunction getItem'
        if ancla not in source:
            raise ValueError('No encontré el cierre del catálogo')
        source = source.replace(ancla, nuevo + '\n};\n\nfunction getItem', 1)
    guardar(ruta, source)


def main():
    if '--imagenes' in sys.argv:
        descargar_imagenes()
    for model in MODELOS:
        if not os.path.exists(os.path.join(ROOT, img_path(model))):
            raise FileNotFoundError('Falta ' + img_path(model) + '; ejecuta con --imagenes')

    with open(os.path.join(ROOT, 'macbook-pro-2020.html'), encoding='utf-8') as f:
        plantilla = f.read()
    confianza = re.search(r'<ul class="pp-conf">.*?</ul>', plantilla, re.S).group(0)
    for model in MODELOS:
        pagina(model, plantilla, confianza)

    prioridad = {'iPad Pro': 2, 'iPad Air': 1, 'iPad': 0}
    mas_recientes = sorted(MODELOS, key=lambda m: (m['year'], prioridad[m['line']]), reverse=True)
    bloque('products.html', 'IPADS_NUEVAS', '<!-- MACBOOKS_NUEVAS_FIN -->', '\n'.join(tarjeta(m) for m in mas_recientes))
    with open(os.path.join(ROOT, 'products.html'), encoding='utf-8') as f:
        productos = f.read()
    contador = iter(range(1000))
    productos = re.sub(r'data-orden="\d+"', lambda _: f'data-orden="{next(contador)}"', productos)
    guardar('products.html', productos)

    rutas = '\n'.join(f"  '/{m['slug']}': '{m['slug']}.html'," for m in sorted(MODELOS, key=lambda m: m['slug']))
    bloque('server/index.js', 'IPADS_NUEVAS', "  '/ipad-air-1': 'ipad-air-1.html',", rutas)
    copias = '\n'.join(f"  '{m['slug']}.html'," for m in sorted(MODELOS, key=lambda m: m['slug']))
    bloque('server/scripts/copy-frontend.js', 'IPADS_NUEVAS', "  'ipad-air-1.html',", copias)
    actualizar_catalogo()
    print('\nPrecios: Bueno / Muy bueno / Excelente')
    for model in sorted(MODELOS, key=lambda m: m['slug']):
        print(model['name'], '/'.join(money(p) for p in model['prices']))


if __name__ == '__main__':
    main()

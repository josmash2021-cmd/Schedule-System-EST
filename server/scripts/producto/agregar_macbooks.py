# Agrega las MacBook Air/Pro nuevas al catálogo (2026-12-05).
# Uso: python server/scripts/producto/agregar_macbooks.py [--imagenes | --imagenes=slug1,slug2]
# --imagenes vuelve a descargar las fotos ilustrativas oficiales de Apple (todas, o solo las
# de los slugs que se indiquen). 2026-12-06: se agregaron las dos MacBook Pro táctiles
# (PROLED XDR, 14" y 16"), cuya foto sale del visor de la portada.
import html
import io
import os
import re
import sys
import urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))

MODELOS = [
    {
        'slug': 'macbook-air-2019', 'year': 2019, 'name': 'MacBook Air 13" 2019',
        'chip': 'Intel Core i5', 'chip_card': 'Intel i5', 'ram': 8, 'storage': '256 GB',
        'display': '13.3" Retina · True Tone', 'graphics': 'Intel UHD Graphics 617',
        'prices': [250, 300, 350],
        'tagline': 'Ligera y práctica para estudio, oficina y uso diario.',
        'tagline_en': 'Light and practical for school, office work, and everyday use.',
        'description': 'MacBook Air 2019 con procesador Intel Core i5 de doble núcleo, 8 GB de RAM y 256 GB SSD. Su pantalla Retina con True Tone, Touch ID y diseño ligero la hacen una buena opción para documentos, clases, videollamadas y navegación. Revisamos batería, teclado, pantalla, puertos y cámara antes de entregarla.',
        'description_en': '2019 MacBook Air with a dual-core Intel Core i5 processor, 8 GB of RAM, and a 256 GB SSD. Its Retina display with True Tone, Touch ID, and lightweight design make it a good fit for documents, classes, video calls, and browsing. We check the battery, keyboard, display, ports, and camera before delivery.',
        'source': 'https://support.apple.com/en-us/111948',
        'image_source': 'https://www.apple.com/newsroom/images/product/mac/standard/Apple-MacBook-Air-and-MacBook-Pro-update-wallpaper-screen-070919_big.jpg.large_2x.jpg',
    },
    {
        'slug': 'macbook-air-2020', 'year': 2020, 'name': 'MacBook Air 13" M1 2020',
        'chip': 'Apple M1 · CPU de 8 núcleos', 'chip_card': 'Chip M1', 'ram': 8, 'storage': '256 GB',
        'display': '13.3" Retina · True Tone', 'graphics': 'GPU de 7 núcleos',
        'prices': [375, 450, 525],
        'tagline': 'Rápida, silenciosa y con la eficiencia del chip M1.',
        'tagline_en': 'Fast, quiet, and efficient with the M1 chip.',
        'description': 'MacBook Air 2020 con chip Apple M1, 8 GB de memoria unificada y 256 GB SSD. El diseño sin ventilador trabaja en silencio y ofrece un salto de rapidez frente a las Air con Intel. Incluye pantalla Retina, Touch ID y cámara FaceTime HD; es ideal para estudio, oficina y multitarea diaria.',
        'description_en': '2020 MacBook Air with the Apple M1 chip, 8 GB of unified memory, and a 256 GB SSD. Its fanless design runs quietly and delivers a major speed boost over Intel-based Air models. It includes a Retina display, Touch ID, and a FaceTime HD camera, making it ideal for school, office work, and everyday multitasking.',
        'source': 'https://support.apple.com/en-us/111883',
        'image_source': 'https://cdsassets.apple.com/live/SZLF0YNV/images/sp/111883_macbookair.png',
    },
    {
        'slug': 'macbook-air-2022', 'year': 2022, 'name': 'MacBook Air 13" M2 2022',
        'chip': 'Apple M2 · CPU de 8 núcleos', 'chip_card': 'Chip M2', 'ram': 8, 'storage': '256 GB',
        'display': '13.6" Liquid Retina · 500 nits', 'graphics': 'GPU de 8 núcleos',
        'prices': [500, 575, 650],
        'tagline': 'Diseño renovado, pantalla más amplia y carga MagSafe.',
        'tagline_en': 'A redesigned body, larger display, and MagSafe charging.',
        'description': 'MacBook Air 2022 con chip Apple M2, 8 GB de memoria unificada y 256 GB SSD. Su diseño renovado suma pantalla Liquid Retina de 13.6 pulgadas, cámara 1080p, cuatro bocinas y carga MagSafe 3. Una laptop delgada y silenciosa para trabajo, escuela y creación de contenido ligera.',
        'description_en': '2022 MacBook Air with the Apple M2 chip, 8 GB of unified memory, and a 256 GB SSD. Its redesigned body adds a 13.6-inch Liquid Retina display, 1080p camera, four speakers, and MagSafe 3 charging. A thin, quiet laptop for work, school, and light content creation.',
        'source': 'https://support.apple.com/en-us/111867',
        'image_source': 'https://cdsassets.apple.com/live/SZLF0YNV/images/sp/111867_SP869-2022-macbook-air-m2-colors.png',
    },
    {
        'slug': 'macbook-pro-2022', 'year': 2022, 'name': 'MacBook Pro 13" M2 2022',
        'chip': 'Apple M2 · CPU de 8 núcleos', 'chip_card': 'Chip M2', 'ram': 8, 'storage': '256 GB',
        'display': '13.3" Retina · 500 nits', 'graphics': 'GPU de 10 núcleos',
        'prices': [525, 600, 675],
        'tagline': 'Potencia Pro, Touch Bar y ventilación activa.',
        'tagline_en': 'Pro performance, Touch Bar, and active cooling.',
        'description': 'MacBook Pro 2022 de 13 pulgadas con chip Apple M2, 8 GB de memoria unificada y 256 GB SSD. Su GPU de 10 núcleos, sistema de ventilación activa y Touch Bar la orientan a cargas de trabajo más sostenidas que una Air. Incluye Touch ID, pantalla Retina P3 y dos puertos Thunderbolt / USB 4.',
        'description_en': '13-inch 2022 MacBook Pro with the Apple M2 chip, 8 GB of unified memory, and a 256 GB SSD. Its 10-core GPU, active cooling system, and Touch Bar are designed for more sustained workloads than an Air. It includes Touch ID, a P3 Retina display, and two Thunderbolt / USB 4 ports.',
        'source': 'https://support.apple.com/en-us/111869',
        'image_source': 'https://cdsassets.apple.com/live/SZLF0YNV/images/sp/111869_sp870-macbook-pro-13-in-m2-2022.png',
    },
    {
        'slug': 'macbook-air-2023', 'year': 2023, 'name': 'MacBook Air 15" M2 2023',
        'chip': 'Apple M2 · CPU de 8 núcleos', 'chip_card': 'Chip M2', 'ram': 8, 'storage': '256 GB',
        'display': '15.3" Liquid Retina · 500 nits', 'graphics': 'GPU de 10 núcleos',
        'prices': [625, 700, 775],
        'tagline': 'Pantalla grande y seis bocinas sin perder portabilidad.',
        'tagline_en': 'A large display and six speakers in a portable design.',
        'description': 'MacBook Air 2023 de 15 pulgadas con chip Apple M2, 8 GB de memoria unificada y 256 GB SSD. La pantalla Liquid Retina de 15.3 pulgadas da más espacio para trabajar y sus seis bocinas mejoran películas y videollamadas. También incluye cámara 1080p, Touch ID y MagSafe 3.',
        'description_en': '15-inch 2023 MacBook Air with the Apple M2 chip, 8 GB of unified memory, and a 256 GB SSD. The 15.3-inch Liquid Retina display provides more room to work, while six speakers improve movies and video calls. It also includes a 1080p camera, Touch ID, and MagSafe 3.',
        'source': 'https://support.apple.com/en-us/111346',
        'image_source': 'https://www.apple.com/newsroom/images/live-action/wwdc-2023/standard/macbook-air-15-in/Apple-WWDC23-MacBook-Air-15-in-hero-230605_big.jpg.large_2x.jpg',
    },
    {
        'slug': 'macbook-pro-2023', 'year': 2023, 'name': 'MacBook Pro 14" M3 2023',
        'chip': 'Apple M3 · CPU de 8 núcleos', 'chip_card': 'Chip M3', 'ram': 16, 'storage': '512 GB',
        'display': '14.2" Liquid Retina XDR · 120 Hz', 'graphics': 'GPU de 10 núcleos',
        'prices': [800, 900, 1000],
        'tagline': 'Pantalla XDR a 120 Hz y puertos para trabajar en serio.',
        'tagline_en': 'A 120 Hz XDR display and ports for serious work.',
        'description': 'MacBook Pro 2023 de 14 pulgadas con chip Apple M3, 16 GB de memoria unificada y 512 GB SSD. Su pantalla Liquid Retina XDR con ProMotion de hasta 120 Hz se ve fluida y con gran contraste. Integra HDMI, ranura SDXC, MagSafe 3, cámara 1080p y seis bocinas para edición y trabajo profesional.',
        'description_en': '14-inch 2023 MacBook Pro with the Apple M3 chip, 16 GB of unified memory, and a 512 GB SSD. Its Liquid Retina XDR display with up to 120 Hz ProMotion looks smooth and delivers outstanding contrast. HDMI, an SDXC slot, MagSafe 3, a 1080p camera, and six speakers support editing and professional work.',
        'source': 'https://support.apple.com/en-us/117735',
        'image_source': 'https://cdsassets.apple.com/live/7WUAS350/images/tech-specs/macbook-pro-14-inch-m3-pro-or-m3.png',
    },
    {
        'slug': 'macbook-air-2024', 'year': 2024, 'name': 'MacBook Air 13" M3 2024',
        'chip': 'Apple M3 · CPU de 8 núcleos', 'chip_card': 'Chip M3', 'ram': 16, 'storage': '256 GB',
        'display': '13.6" Liquid Retina · 500 nits', 'graphics': 'GPU de 8 núcleos',
        'prices': [700, 775, 850],
        'tagline': 'Más memoria para multitarea y rendimiento M3.',
        'tagline_en': 'More memory for multitasking and M3 performance.',
        'description': 'MacBook Air 2024 con chip Apple M3, 16 GB de memoria unificada y 256 GB SSD. La memoria adicional ayuda a trabajar con más aplicaciones y pestañas abiertas. Ofrece pantalla Liquid Retina, Wi-Fi 6E, cámara 1080p, Touch ID y MagSafe 3 en un cuerpo ligero sin ventilador.',
        'description_en': '2024 MacBook Air with the Apple M3 chip, 16 GB of unified memory, and a 256 GB SSD. The additional memory helps when working with more apps and browser tabs. It offers a Liquid Retina display, Wi-Fi 6E, a 1080p camera, Touch ID, and MagSafe 3 in a lightweight, fanless body.',
        'source': 'https://support.apple.com/en-us/118551',
        'image_source': 'https://cdsassets.apple.com/live/7WUAS350/images/tech-specs/mba_13_m3_2024_hero.png',
    },
    {
        'slug': 'macbook-pro-2024', 'year': 2024, 'name': 'MacBook Pro 14" M4 2024',
        'chip': 'Apple M4 · CPU de 10 núcleos', 'chip_card': 'Chip M4', 'ram': 16, 'storage': '512 GB',
        'display': '14.2" Liquid Retina XDR · 120 Hz', 'graphics': 'GPU de 10 núcleos',
        'prices': [1050, 1175, 1300],
        'tagline': 'Chip M4, cámara Center Stage y pantalla XDR.',
        'tagline_en': 'M4 chip, Center Stage camera, and an XDR display.',
        'description': 'MacBook Pro 2024 de 14 pulgadas con chip Apple M4, 16 GB de memoria unificada y 512 GB SSD. Combina una pantalla Liquid Retina XDR de 120 Hz con cámara de 12 MP y Center Stage, tres puertos Thunderbolt 4, HDMI, SDXC y MagSafe 3. Una opción sólida para edición, programación y trabajo creativo.',
        'description_en': '14-inch 2024 MacBook Pro with the Apple M4 chip, 16 GB of unified memory, and a 512 GB SSD. It combines a 120 Hz Liquid Retina XDR display with a 12 MP Center Stage camera, three Thunderbolt 4 ports, HDMI, SDXC, and MagSafe 3. A strong choice for editing, coding, and creative work.',
        'source': 'https://support.apple.com/en-us/121552',
        'image_source': 'https://cdsassets.apple.com/live/7WUAS350/images/tech-specs/mbp14-m4-2024.png',
    },
    {
        'slug': 'macbook-air-2025', 'year': 2025, 'name': 'MacBook Air 13" M4 2025',
        'chip': 'Apple M4 · CPU de 10 núcleos', 'chip_card': 'Chip M4', 'ram': 16, 'storage': '256 GB',
        'display': '13.6" Liquid Retina · 500 nits', 'graphics': 'GPU de 8 núcleos',
        'prices': [825, 900, 975],
        'tagline': 'Ligera, moderna y con cámara Center Stage de 12 MP.',
        'tagline_en': 'Lightweight and modern, with a 12 MP Center Stage camera.',
        'description': 'MacBook Air 2025 con chip Apple M4, 16 GB de memoria unificada y 256 GB SSD. Incorpora cámara Center Stage de 12 MP, dos puertos Thunderbolt 4 y soporte para dos pantallas externas. Mantiene el diseño delgado y silencioso con pantalla Liquid Retina, Touch ID y MagSafe 3.',
        'description_en': '2025 MacBook Air with the Apple M4 chip, 16 GB of unified memory, and a 256 GB SSD. It includes a 12 MP Center Stage camera, two Thunderbolt 4 ports, and support for two external displays. It retains its thin, quiet design with a Liquid Retina display, Touch ID, and MagSafe 3.',
        'source': 'https://support.apple.com/en-us/122209',
        'image_source': 'https://cdsassets.apple.com/live/7WUAS350/images/tech-specs/mba-13inch-15inch.png',
    },
    {
        'slug': 'macbook-pro-2025', 'year': 2025, 'name': 'MacBook Pro 14" M5 2025',
        'chip': 'Apple M5 · CPU de 10 núcleos', 'chip_card': 'Chip M5', 'ram': 16, 'storage': '512 GB',
        'display': '14.2" Liquid Retina XDR · 120 Hz', 'graphics': 'GPU de 10 núcleos',
        'prices': [1250, 1375, 1500],
        'tagline': 'Rendimiento M5 para flujos de trabajo exigentes.',
        'tagline_en': 'M5 performance for demanding workflows.',
        'description': 'MacBook Pro 2025 de 14 pulgadas con chip Apple M5, 16 GB de memoria unificada y 512 GB SSD. Su CPU y GPU de 10 núcleos, aceleradores neuronales y pantalla XDR de 120 Hz están listos para edición, desarrollo y aplicaciones profesionales. Incluye cámara Center Stage de 12 MP, HDMI, SDXC y MagSafe 3.',
        'description_en': '14-inch 2025 MacBook Pro with the Apple M5 chip, 16 GB of unified memory, and a 512 GB SSD. Its 10-core CPU and GPU, Neural Accelerators, and 120 Hz XDR display are ready for editing, development, and professional apps. It includes a 12 MP Center Stage camera, HDMI, SDXC, and MagSafe 3.',
        'source': 'https://support.apple.com/en-us/125405',
        'image_source': 'https://cdsassets.apple.com/live/7WUAS350/images/tech-specs/macbook-pro-14-inch-m5.png',
    },
    {
        'slug': 'macbook-air-2026', 'year': 2026, 'name': 'MacBook Air 13" M5 2026',
        'chip': 'Apple M5 · CPU de 10 núcleos', 'chip_card': 'Chip M5', 'ram': 16, 'storage': '512 GB',
        'display': '13.6" Liquid Retina · 500 nits', 'graphics': 'GPU de 8 núcleos',
        'prices': [950, 1025, 1100],
        'tagline': 'La Air más reciente: M5, 512 GB y Wi-Fi 7.',
        'tagline_en': 'The latest Air: M5, 512 GB, and Wi-Fi 7.',
        'description': 'MacBook Air 2026 con chip Apple M5, 16 GB de memoria unificada y 512 GB SSD. Esta generación incorpora aceleradores neuronales, conectividad Wi-Fi 7 y Bluetooth 6, además de cámara Center Stage de 12 MP y dos puertos Thunderbolt 4. Ofrece más almacenamiento y rendimiento reciente en el formato ligero de la Air.',
        'description_en': '2026 MacBook Air with the Apple M5 chip, 16 GB of unified memory, and a 512 GB SSD. This generation adds Neural Accelerators, Wi-Fi 7 and Bluetooth 6, plus a 12 MP Center Stage camera and two Thunderbolt 4 ports. It combines more storage and current-generation performance in the lightweight Air design.',
        'source': 'https://support.apple.com/en-us/126320',
        'image_source': 'https://cdsassets.apple.com/live/7WUAS350/images/tech-specs/macbook-air-13-inch-m5.png',
    },
    # MacBook Pro con pantalla PROLED XDR (OLED táctil, oct. 2026). Van ANTES de la M6 para que
    # salgan primero en la lista y en el carrusel. Su foto sale del visor de la portada
    # (assets/img/product-viewer/hero.avif, fondo negro), no de una URL.
    {
        'slug': 'macbook-pro-14-touch-2026', 'year': 2026, 'name': 'MacBook Pro 14" M5 Pro Touch 2026',
        'chip': 'Apple M5 Pro · CPU de 15 núcleos', 'chip_card': 'Chip M5 Pro', 'ram': 24, 'storage': '1 TB',
        'display': '14.2" PROLED XDR · OLED Touch · 120 Hz', 'graphics': 'GPU de 16 núcleos',
        'prices': [2300, 2525, 2750],
        'tagline': 'La primera Mac táctil: pantalla OLED PROLED XDR.',
        'tagline_en': 'The first Mac with Touch: a PROLED XDR OLED display.',
        'description': 'MacBook Pro 2026 de 14 pulgadas con pantalla PROLED XDR: un panel OLED en tándem con Touch, hasta 2000 nits de brillo y ProMotion de 120 Hz. Lleva chip Apple M5 Pro con CPU de 15 núcleos y GPU de 16 núcleos, 24 GB de memoria unificada y 1 TB SSD. Suma tres puertos Thunderbolt 5, HDMI, ranura SDXC, MagSafe, Wi-Fi 7, Bluetooth 6, cámara Center Stage de 12 MP, seis bocinas y Touch ID.',
        'description_en': '14-inch 2026 MacBook Pro with the PROLED XDR display: a tandem OLED panel with Touch, up to 2000 nits of brightness, and 120 Hz ProMotion. It runs the Apple M5 Pro chip with a 15-core CPU and 16-core GPU, 24 GB of unified memory, and a 1 TB SSD. It adds three Thunderbolt 5 ports, HDMI, an SDXC slot, MagSafe, Wi-Fi 7, Bluetooth 6, a 12 MP Center Stage camera, six speakers, and Touch ID.',
        'source': 'https://www.apple.com/newsroom/2026/10/apple-unveils-groundbreaking-macbook-pro-with-proled-xdr-display/',
        'image_source': 'assets/img/product-viewer/hero.avif', 'fondo': (0, 0, 0),
        'fotos_extra': [
            {'source': 'assets/img/product-viewer/touch-poster.avif', 'alt': 'Una mano toca la pantalla táctil de la MacBook Pro', 'alt_en': 'A hand touching the MacBook Pro Touch display'},
            {'source': 'assets/img/product-viewer/connectivity.avif', 'alt': 'Puertos de la MacBook Pro: MagSafe, Thunderbolt 5, HDMI y SDXC', 'alt_en': 'MacBook Pro ports: MagSafe, Thunderbolt 5, HDMI, and SDXC'},
        ],
    },
    {
        'slug': 'macbook-pro-16-touch-2026', 'year': 2026, 'name': 'MacBook Pro 16" M5 Pro Touch 2026',
        'chip': 'Apple M5 Pro · CPU de 18 núcleos', 'chip_card': 'Chip M5 Pro', 'ram': 24, 'storage': '1 TB',
        'display': '16.3" PROLED XDR · OLED Touch · 120 Hz', 'graphics': 'GPU de 20 núcleos',
        'prices': [2725, 2975, 3225],
        'tagline': 'Pantalla OLED táctil de 16.3 pulgadas y chip M5 Pro.',
        'tagline_en': 'A 16.3-inch OLED Touch display and the M5 Pro chip.',
        'description': 'MacBook Pro 2026 de 16 pulgadas con pantalla PROLED XDR de 16.3 pulgadas: un panel OLED en tándem con Touch, hasta 2000 nits de brillo y ProMotion de 120 Hz. Lleva chip Apple M5 Pro con CPU de 18 núcleos y GPU de 20 núcleos, 24 GB de memoria unificada y 1 TB SSD. Suma tres puertos Thunderbolt 5, HDMI, ranura SDXC, MagSafe, Wi-Fi 7, Bluetooth 6, cámara Center Stage de 12 MP, seis bocinas y Touch ID.',
        'description_en': '16-inch 2026 MacBook Pro with a 16.3-inch PROLED XDR display: a tandem OLED panel with Touch, up to 2000 nits of brightness, and 120 Hz ProMotion. It runs the Apple M5 Pro chip with an 18-core CPU and 20-core GPU, 24 GB of unified memory, and a 1 TB SSD. It adds three Thunderbolt 5 ports, HDMI, an SDXC slot, MagSafe, Wi-Fi 7, Bluetooth 6, a 12 MP Center Stage camera, six speakers, and Touch ID.',
        'source': 'https://www.apple.com/newsroom/2026/10/apple-unveils-groundbreaking-macbook-pro-with-proled-xdr-display/',
        'image_source': 'assets/img/product-viewer/hero.avif', 'fondo': (0, 0, 0),
        'fotos_extra': [
            {'source': 'assets/img/product-viewer/touch-poster.avif', 'alt': 'Una mano toca la pantalla táctil de la MacBook Pro', 'alt_en': 'A hand touching the MacBook Pro Touch display'},
            {'source': 'assets/img/product-viewer/connectivity.avif', 'alt': 'Puertos de la MacBook Pro: MagSafe, Thunderbolt 5, HDMI y SDXC', 'alt_en': 'MacBook Pro ports: MagSafe, Thunderbolt 5, HDMI, and SDXC'},
        ],
    },
    {
        'slug': 'macbook-pro-2026', 'year': 2026, 'name': 'MacBook Pro 14" M6 2026',
        'chip': 'Apple M6 · CPU de 12 núcleos', 'chip_card': 'Chip M6', 'ram': 16, 'storage': '1 TB',
        'display': '14.2" Liquid Retina XDR · 120 Hz', 'graphics': 'GPU de 12 núcleos',
        'prices': [1600, 1750, 1900],
        'tagline': 'La Pro más reciente: chip M6 y 1 TB de almacenamiento.',
        'tagline_en': 'The latest Pro: M6 chip and 1 TB of storage.',
        'description': 'MacBook Pro 2026 de 14 pulgadas con chip Apple M6, 16 GB de memoria unificada y 1 TB SSD. Su CPU y GPU de 12 núcleos, doble Neural Engine de 16 núcleos y pantalla Liquid Retina XDR de 120 Hz la preparan para trabajo profesional. Añade Wi-Fi 7, Bluetooth 6, cámara Center Stage de 12 MP, HDMI, SDXC y MagSafe 3.',
        'description_en': '14-inch 2026 MacBook Pro with the Apple M6 chip, 16 GB of unified memory, and a 1 TB SSD. Its 12-core CPU and GPU, dual 16-core Neural Engine, and 120 Hz Liquid Retina XDR display are built for professional work. It adds Wi-Fi 7, Bluetooth 6, a 12 MP Center Stage camera, HDMI, SDXC, and MagSafe 3.',
        'source': 'https://support.apple.com/en-us/148300',
        'image_source': 'https://cdsassets.apple.com/live/7WUAS350/images/tech-specs/macbook-pro-14-inch-m6.png',
    },
]

CONDICIONES = [('Bueno', 'Good', 'bueno'), ('Muy bueno', 'Very good', 'muybueno'), ('Excelente', 'Excellent', 'excelente')]
CART_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h2.2l2.1 10.2a1.6 1.6 0 0 0 1.6 1.3h8.4a1.6 1.6 0 0 0 1.6-1.2L20.5 8H6.2"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/><path d="M13 9.5v4M11 11.5h4"/></svg>'
ARROW_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>'
CAL_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M8 2.5v4M16 2.5v4M3 10h18"/></svg>'


def e(value):
    return html.escape(str(value), quote=True)


def money(value):
    return '$' + format(value, ',d')


def img_path(model):
    return 'assets/img/macbooks/' + model['slug'] + '.jpg'


def img_extra(model, n):
    return 'assets/img/macbooks/' + model['slug'] + '-' + str(n) + '.jpg'


def foto_extra(origen, salida, fondo):
    """Foto ancha del visor → 1200x1200: se ajusta al ancho y se funde arriba y abajo con el fondo."""
    from PIL import Image
    src = Image.open(origen).convert('RGB')
    alto = round(src.height * 1200 / src.width)
    src = src.resize((1200, alto), Image.Resampling.LANCZOS)
    canvas = Image.new('RGB', (1200, 1200), tuple(fondo))
    mascara = Image.new('L', (1200, alto), 255)
    px = mascara.load()
    borde = 70
    for y in range(borde):
        v = round(255 * y / borde)
        for x in range(1200):
            px[x, y] = v
            px[x, alto - 1 - y] = v
    canvas.paste(src, (0, (1200 - alto) // 2), mascara)
    canvas.save(salida, 'JPEG', quality=89, optimize=True, progressive=True)


def specs(model):
    return f"{model['chip_card']} · {model['ram']} GB RAM · {model['storage']} SSD"


def guardar(ruta, contenido):
    destino = os.path.join(ROOT, ruta)
    with open(destino, 'w', encoding='utf-8', newline='\n') as f:
        f.write(contenido)
    print('ok', ruta)


def descargar_imagenes(solo=None):
    """Arma las fotos 1200x1200. `solo` = lista de slugs (--imagenes=a,b); sin ella, todas."""
    from PIL import Image, ImageChops
    destino = os.path.join(ROOT, 'assets', 'img', 'macbooks')
    os.makedirs(destino, exist_ok=True)
    for model in MODELOS:
        if solo and model['slug'] not in solo:
            continue
        fondo_lienzo = model.get('fondo', (245, 245, 247))
        if model['image_source'].startswith('http'):
            req = urllib.request.Request(model['image_source'], headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=45) as response:
                source = Image.open(io.BytesIO(response.read())).convert('RGBA')
        else:
            # Foto que ya está en el proyecto (p. ej. la del visor de la portada).
            source = Image.open(os.path.join(ROOT, model['image_source'])).convert('RGBA')
        alpha = source.getchannel('A')
        if alpha.getextrema()[0] < 255:
            recorte = alpha.getbbox()
        else:
            rgb = source.convert('RGB')
            fondo = Image.new('RGB', rgb.size, rgb.getpixel((0, 0)))
            recorte = ImageChops.difference(rgb, fondo).convert('L').point(lambda v: 255 if v > 12 else 0).getbbox()
        canvas = Image.new('RGBA', (1200, 1200), tuple(fondo_lienzo) + (255,))
        if recorte and 'fondo' in model:
            # Foto con su propio fondo (oscuro): NO se recorta, porque el reflejo del piso se
            # cortaría en seco. Se escala la foto entera y se centra el equipo en el lienzo.
            ancho, alto = recorte[2] - recorte[0], recorte[3] - recorte[1]
            escala = min(1080 / ancho, 760 / alto)
            source = source.resize((round(source.width * escala), round(source.height * escala)), Image.Resampling.LANCZOS)
            cx = (recorte[0] + recorte[2]) / 2 * escala
            cy = (recorte[1] + recorte[3]) / 2 * escala
            canvas.paste(source, (round(600 - cx), round(600 - cy)), source)
        else:
            if recorte:
                source = source.crop(recorte)
            escala = min(1080 / source.width, 760 / source.height)
            source = source.resize((round(source.width * escala), round(source.height * escala)), Image.Resampling.LANCZOS)
            x = (1200 - source.width) // 2
            y = (1200 - source.height) // 2
            canvas.alpha_composite(source, (x, y))
        salida = os.path.join(destino, model['slug'] + '.jpg')
        canvas.convert('RGB').save(salida, 'JPEG', quality=89, optimize=True, progressive=True)
        print('foto', model['slug'], '1200x1200')
        for n, extra in enumerate(model.get('fotos_extra', []), start=2):
            foto_extra(os.path.join(ROOT, extra['source']), os.path.join(ROOT, img_extra(model, n)), fondo_lienzo)
            print('foto', model['slug'] + '-' + str(n), '1200x1200')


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

    extras = ''.join(
        f'''
                            <figure class="pp-slide"><img draggable="false" src="{img_extra(model, n)}" alt="{e(x['alt'])}" data-en-alt="{e(x['alt_en'])}" loading="lazy" width="1200" height="1200"></figure>'''
        for n, x in enumerate(model.get('fotos_extra', []), start=2))

    opciones = []
    for i, (cond, cond_en, _) in enumerate(CONDICIONES):
        opciones.append(f'''                        <button type="button" class="condition-option{' active' if i == 0 else ''}" role="radio" aria-checked="{'true' if i == 0 else 'false'}" data-cond="{cond}" data-price="{model['prices'][i]}">
                            <strong data-en="{cond_en}">{cond}</strong>
                            <span data-en="{money(model['prices'][i])}">{money(model['prices'][i])}</span>
                        </button>''')

    filas = [
        ('Processor', 'Procesador', model['chip'], model['chip'], 'Rendimiento para el uso diario y profesional', 'Performance for everyday and professional use'),
        ('Memory', 'Memoria', f"{model['ram']} GB RAM", f"{model['ram']} GB unified memory" if model['chip'].startswith('Apple') else f"{model['ram']} GB RAM", 'Multitarea fluida', 'Smooth multitasking'),
        ('Storage', 'Almacenamiento', model['storage'] + ' SSD', model['storage'] + ' SSD', 'Arranque y acceso rápido a tus archivos', 'Fast startup and file access'),
        ('Display', 'Pantalla', model['display'], model['display'], 'Nítida, brillante y cómoda para trabajar', 'Sharp, bright, and comfortable for work'),
        ('Graphics', 'Gráficos', model['graphics'], model['graphics'], 'Gráficos integrados', 'Integrated graphics'),
        ('Condition', 'Condición', 'Bueno / Muy bueno / Excelente', 'Good / Very good / Excellent', 'Todas funcionales; cambia el estado estético', 'All fully functional; cosmetic condition varies'),
        ('Color', 'Color', 'Según disponibilidad', 'Subject to availability', 'La foto es ilustrativa del modelo', 'Photo is illustrative of the model'),
        ('Includes', 'Incluye', 'Cargador', 'Charger', 'Cargador incluido en el precio', 'Charger included in the price'),
        ('Warranty', 'Garantía', '30 días', '30 days', 'Garantía en tienda incluida', 'In-store warranty included'),
    ]
    lista = '\n'.join(f'''                <div><dt><span class="component-label" data-en="{e(en)}">{e(es)}</span></dt><dd><b><span class="component-value" data-en="{e(value_en)}">{e(value)}</span></b><span class="component-desc" data-en="{e(desc_en)}">{e(desc)}</span></dd></div>''' for en, es, value, value_en, desc, desc_en in filas)

    main = f'''    <main class="pp">
        <!-- Generado por server/scripts/producto/agregar_macbooks.py; edita los datos ahí. -->
        <section class="pp-top container" data-inv="{slug}">
            <a class="pp-migas" href="/products"><span aria-hidden="true">←</span> <span data-en="Products">Productos</span></a>
            <div class="pp-grid">
                <div class="pp-gal">
                    <div class="pp-foto">
                        <span class="card-badge" data-en="Available">Disponible</span>
                        <div class="pp-pista" id="ppPista" tabindex="0" aria-label="Fotos del equipo" data-en-aria="Device photos">
                            <figure class="pp-slide"><img style="view-transition-name: prod-{slug}; view-transition-class: producto" draggable="false" src="{img}" alt="Imagen ilustrativa de {e(name)}" data-en-alt="Illustrative image of {e(name)}" fetchpriority="high" width="1200" height="1200"></figure>{extras}
                        </div>
                        <div class="pp-puntos" id="ppPuntos" aria-hidden="true"></div>
                    </div>
                    <p class="pp-foto-nota" data-en="Illustrative Apple photo. Color and cosmetic details depend on the unit and the condition you choose.">Foto ilustrativa de Apple. El color y los detalles estéticos dependen de la unidad y de la condición que elijas.</p>
                    <div class="pp-minis" id="ppMinis"></div>
                </div>
                <div class="pp-panel">
                    <span class="eyebrow" data-en="macOS">MacOS</span>
                    <h1 data-en="{e(name)}">{e(name)}</h1>
                    <p class="sub" data-en="{e(spec)} · Choose the condition.">{e(spec)} · Elige la condición.</p>
                    <div class="pp-precio price-detail">
                        <small data-en="from">desde</small>
                        <span class="amount" id="priceAmount" data-en="{money(model['prices'][0])}">{money(model['prices'][0])}</span>
                        <small id="priceNote" data-en="free shipping · charger included · 30-day warranty">envío gratis · cargador incluido · garantía 30 días</small>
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
            <p class="pp-desc reveal" data-en="{e(model['description_en'])} Illustrative photo; color and cosmetic details depend on the selected unit and condition. Free tracked shipping and a 30-day warranty included.">{e(model['description'])} Foto ilustrativa; el color y los detalles estéticos dependen de la unidad y la condición elegida. Incluye envío gratis con rastreo y garantía de 30 días.</p>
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
    return f'''            <article class="pr-card" data-cat="macos" data-inv="{slug}" data-orden="0" data-precio="{price}" data-precio-texto="{money(price)}" data-href="/{slug}" data-img="{img}" data-nombre="{e(name)}" data-nombre-en="{e(name)}">
                <a class="pr-link" href="/{slug}" aria-label="{e(name)}" data-en-aria="{e(name)}"></a>
                <div class="pr-media"><img style="view-transition-name: prod-{slug}; view-transition-class: producto" draggable="false" src="{img}" alt="Imagen ilustrativa de {e(name)}" data-en-alt="Illustrative image of {e(name)}" width="1200" height="1200" loading="lazy" decoding="async"><span class="pr-badge" data-en="Available">Disponible</span><span class="pr-ilustrativa" data-en="Illustrative photo">Foto ilustrativa</span></div>
                <div class="pr-body">
                    <span class="pr-cat" data-en="MacBook">MacBook</span>
                    <h3 data-en="{e(name)}">{e(name)}</h3>
                    <p class="pr-frase" data-en="{e(model['tagline_en'])}">{e(model['tagline'])}</p>
                    <p class="pr-specs" data-en="{e(spec)}">{e(spec)}</p>
                    <div class="pr-pie"><div class="pr-precio"><small data-en="from">desde</small><b>{money(price)}</b><small class="pr-envio" data-en="Free shipping">Envío gratis</small></div><button type="button" class="pr-carro add-cart-card"
                        data-id="{slug}" data-name="{e(name)}" data-desc="{e(spec)}" data-desc-en="{e(spec)}" data-price="{price}"
                        data-cond="Bueno" data-ship="0" data-img="{img}" aria-label="Agregar al carrito" data-en-aria="Add to cart">{CART_SVG}<span class="pr-oculto" data-en="Add to cart">Agregar al carrito</span></button></div>
                </div>
            </article>'''


def tarjeta_inicio(model):
    slug = model['slug']
    name = model['name']
    img = img_path(model)
    spec = specs(model)
    price = model['prices'][0]
    return f'''                    <li class="pc-item" data-inv="{slug}">
                        <a class="pc-card" href="/{slug}" draggable="false">
                            <span class="pc-media">
                                <img style="view-transition-name: prod-{slug}; view-transition-class: producto" src="{img}" alt="Imagen ilustrativa de {e(name)}" data-en-alt="Illustrative image of {e(name)}" width="1200" height="1200" loading="lazy" decoding="async" draggable="false">
                                <span class="pc-badge" data-en="Available">Disponible</span><span class="pc-ilustrativa" data-en="Illustrative photo">Foto ilustrativa</span>
                            </span>
                            <span class="pc-body">
                                <span class="pc-cat" data-en="MacBook">MacBook</span>
                                <h3 class="pc-name" data-en="{e(name)}">{e(name)}</h3>
                                <span class="pc-tag" data-en="{e(model['tagline_en'])}">{e(model['tagline'])}</span>
                                <span class="pc-foot">
                                    <span class="pc-precio"><small data-en="from">desde</small><b>{money(price)}</b><small class="pc-envio" data-en="Free shipping">Envío gratis</small></span>
                                    <span class="pc-ver" aria-hidden="true">{ARROW_SVG}</span>
                                </span>
                            </span>
                        </a>
                    </li>'''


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
    start = '  // MACBOOKS_NUEVAS_INICIO'
    end = '  // MACBOOKS_NUEVAS_FIN'
    nuevo = start + ' (generado por server/scripts/producto/agregar_macbooks.py)\n' + texto + '\n' + end
    if start in source:
        source = re.sub(re.escape(start) + r'.*?' + re.escape(end), lambda _: nuevo, source, count=1, flags=re.S)
    else:
        ancla = '};\n\nfunction getItem'
        if ancla not in source:
            raise ValueError('No encontré el cierre del catálogo')
        source = source.replace(ancla, nuevo + '\n};\n\nfunction getItem', 1)
    guardar(ruta, source)


def main():
    for arg in sys.argv[1:]:
        if arg == '--imagenes':
            descargar_imagenes()
        elif arg.startswith('--imagenes='):
            descargar_imagenes([s for s in arg.split('=', 1)[1].split(',') if s])
    for model in MODELOS:
        if not os.path.exists(os.path.join(ROOT, img_path(model))):
            raise FileNotFoundError('Falta ' + img_path(model) + '; ejecuta con --imagenes')
        for n, _ in enumerate(model.get('fotos_extra', []), start=2):
            if not os.path.exists(os.path.join(ROOT, img_extra(model, n))):
                raise FileNotFoundError('Falta ' + img_extra(model, n) + '; ejecuta con --imagenes=' + model['slug'])

    with open(os.path.join(ROOT, 'macbook-pro-2020.html'), encoding='utf-8') as f:
        plantilla = f.read()
    confianza = re.search(r'<ul class="pp-conf">.*?</ul>', plantilla, re.S).group(0)
    for model in MODELOS:
        pagina(model, plantilla, confianza)

    mas_recientes = sorted(MODELOS, key=lambda m: (m['year'], 'pro' in m['slug']), reverse=True)
    bloque('products.html', 'MACBOOKS_NUEVAS', '        <section class="pr-grid container" id="prGrid">', '\n'.join(tarjeta(m) for m in mas_recientes))
    with open(os.path.join(ROOT, 'products.html'), encoding='utf-8') as f:
        productos = f.read()
    contador = iter(range(1000))
    productos = re.sub(r'data-orden="\d+"', lambda _: f'data-orden="{next(contador)}"', productos)
    guardar('products.html', productos)

    destacados = [m for m in mas_recientes if m['year'] == 2026]
    bloque('index.html', 'MACBOOKS_DESTACADAS', '                <ul class="pc-track" aria-label="Equipos disponibles" data-en-aria="Available devices">', '\n'.join(tarjeta_inicio(m) for m in destacados))

    rutas = '\n'.join(f"  '/{m['slug']}': '{m['slug']}.html'," for m in sorted(MODELOS, key=lambda m: m['slug']))
    bloque('server/index.js', 'MACBOOKS_NUEVAS', "  '/macbook-air-13': 'macbook-air-13.html',", rutas)
    copias = '\n'.join(f"  '{m['slug']}.html'," for m in sorted(MODELOS, key=lambda m: m['slug']))
    bloque('server/scripts/copy-frontend.js', 'MACBOOKS_NUEVAS', "  'macbook-air-13.html',", copias)
    actualizar_catalogo()
    print('\nPrecios: Bueno / Muy bueno / Excelente')
    for model in sorted(MODELOS, key=lambda m: m['slug']):
        print(model['name'], '/'.join(money(p) for p in model['prices']))


if __name__ == '__main__':
    main()

# Contenido de las 3 páginas legales (es, en). Decisiones del dueño (2026-11-30):
# equipos: garantía 90 días (reparar → cambiar → reembolsar); reparaciones: 90 días;
# diagnóstico gratis; equipo no recogido: 60 días. En inglés, apóstrofo ’ siempre.

CORREO = 'electronicservicetechnology@gmail.com'
MAIL = '<a href="mailto:' + CORREO + '">' + CORREO + '</a>'
SMS = '<a href="sms:+13854612042">(385) 461-2042</a>'
WA = 'https://wa.me/18018017359?text=Hola%2C%20me%20gustar%C3%ADa%20hablar%20con%20un%20agente.'

FECHA = ('Última actualización: 30 de noviembre de 2026', 'Last updated: November 30, 2026')

CONTACTO = {
    'id': 'contacto', 'h': ('Contacto', 'Contact'),
    'b': [
        ('ul', [
            ('<b>ElectronicST</b> · 3659 Lorna Rd Suite 157, Hoover, AL 35216', '<b>ElectronicST</b> · 3659 Lorna Rd Suite 157, Hoover, AL 35216'),
            ('Correo: ' + MAIL, 'Email: ' + MAIL),
            ('Mensajes de texto: ' + SMS + ' (solo mensajes)', 'Text messages: ' + SMS + ' (text only)'),
            ('WhatsApp: <a href="' + WA + '" target="_blank" rel="noopener">escríbenos aquí</a>', 'WhatsApp: <a href="' + WA + '" target="_blank" rel="noopener">message us here</a>'),
            ('Horario: lunes a sábado, de 10 a.m. a 3 p.m. (hora del centro)', 'Hours: Monday to Saturday, 10 a.m. to 3 p.m. (Central Time)'),
        ]),
    ],
}

LIMITE = ('En la medida que la ley lo permita, nuestra responsabilidad total por cualquier reclamo sobre un producto o servicio no pasa de lo que pagaste por ese producto o servicio, y no respondemos por daños indirectos, como ganancias perdidas o información perdida. Nada de esto limita la responsabilidad que la ley no permite limitar.',
          'To the extent permitted by law, our total liability for any claim about a product or service will not exceed what you paid for that product or service, and we are not liable for indirect damages, such as lost profits or lost data. Nothing here limits liability that cannot be limited by law.')

# ------------------------------------------------------------------
TERMINOS = {
    'archivo': 'terms.html', 'ruta': '/terms',
    'titulo': ('Términos y condiciones', 'Terms and Conditions'),
    'fecha': ('Última actualización: 7 de diciembre de 2026', 'Last updated: December 7, 2026'),  # garantía de 90 días
    'meta': ('Términos y condiciones de ElectronicST: compras, pagos, envíos, garantía de 90 días, devoluciones y uso de la página.',
             'ElectronicST terms and conditions: purchases, payments, shipping, 90-day warranty, returns and use of the website.'),
    'intro': ('Estos términos explican cómo funcionan las compras, los envíos, la garantía y el uso de nuestra página. Las reparaciones tienen sus propios <a href="/repair-terms">términos del servicio técnico</a>.',
              'These terms explain how purchases, shipping, the warranty and the use of our website work. Repairs have their own <a href="/repair-terms">repair service terms</a>.'),
    'corto': [
        ('Vendemos equipos originales, nuevos y usados, revisados en nuestro taller.', 'We sell genuine devices, new and pre-owned, checked in our shop.'),
        ('<b>Garantía de 90 días</b>: si el equipo falla, lo reparamos; si no se puede, lo cambiamos o te devolvemos el dinero.', '<b>90-day warranty</b>: if the device fails, we repair it; if we can’t, we replace it or refund you.'),
        ('Enviamos solo dentro de Estados Unidos, con número de rastreo. También puedes recoger en la tienda.', 'We ship within the United States only, with a tracking number. You can also pick up at the store.'),
        ('Pagas con Stripe o PayPal: nunca vemos los datos completos de tu tarjeta.', 'You pay with Stripe or PayPal: we never see your full card details.'),
        ('Somos una tienda independiente: no somos Apple ni estamos afiliados a Apple.', 'We are an independent store: we are not Apple and are not affiliated with Apple.'),
    ],
    'secciones': [
        {'id': 'aceptacion', 'h': ('Quiénes somos y aceptación', 'Who we are and acceptance'), 'b': [
            ('p', 'ElectronicST (“ElectronicST” o “nosotros”) es una tienda y taller de tecnología en 3659 Lorna Rd Suite 157, Hoover, Alabama 35216. Al usar electronicservicetechnology.com, comprar, reservar una cita, escribirnos o usar el chat, aceptas estos términos. Si no estás de acuerdo, por favor no uses la página.',
                  'ElectronicST (“ElectronicST” or “we”) is a technology store and repair shop at 3659 Lorna Rd Suite 157, Hoover, Alabama 35216. By using electronicservicetechnology.com, making a purchase, booking an appointment, messaging us or using the chat, you accept these terms. If you don’t agree, please don’t use the website.'),
            ('p', 'Para comprar debes tener al menos 18 años o hacerlo con permiso de tu padre, madre o tutor.',
                  'To make a purchase you must be at least 18 years old or have permission from a parent or guardian.'),
        ]},
        {'id': 'productos', 'h': ('Los equipos que vendemos', 'The devices we sell'), 'b': [
            ('ul', [
                ('Vendemos equipos <b>nuevos</b> y <b>usados</b>. La página de cada equipo dice su estado, lo que incluye (cargador, caja, accesorios) y, cuando aplica, la salud de la batería.',
                 'We sell <b>new</b> and <b>pre-owned</b> devices. Each device’s page states its condition, what’s included (charger, box, accessories) and, when relevant, battery health.'),
                ('Todos los equipos se prueban en nuestro taller antes de venderse. Los usados pueden tener marcas leves de uso, salvo que la página diga otra cosa.',
                 'Every device is tested in our shop before it’s sold. Pre-owned devices may show light signs of use unless the page says otherwise.'),
                ('Los equipos se entregan sin cuentas ni bloqueos (iCloud, Buscar mi iPhone o parecidos).',
                 'Devices are delivered free of accounts and locks (iCloud, Find My or similar).'),
                ('Hacemos lo posible para que fotos, descripciones y existencias estén correctas. Si un equipo se vende al mismo tiempo que lo compras, o hay un error, te avisamos y te devolvemos todo tu dinero.',
                 'We do our best to keep photos, descriptions and stock accurate. If a device sells at the same time you buy it, or there’s an error, we’ll let you know and refund you in full.'),
            ]),
        ]},
        {'id': 'precios', 'h': ('Precios, impuestos y descuentos', 'Prices, taxes and discounts'), 'b': [
            ('ul', [
                ('Los precios están en dólares estadounidenses (USD).', 'Prices are in U.S. dollars (USD).'),
                ('El impuesto de venta se calcula al pagar y siempre lo ves antes de confirmar. Con PayPal depende de tu dirección de envío: dentro de Hoover, la tasa de Hoover (9.5%); en el resto de Alabama, el 4% del estado; en otros estados, sin impuesto. Con tarjeta se cobra por ahora el 4% del estado de Alabama en todos los pedidos. En la tienda se cobra la tasa de Hoover.', 'Sales tax is calculated at checkout and you always see it before you confirm. With PayPal it depends on your shipping address: Hoover addresses, the Hoover rate (9.5%); the rest of Alabama, the 4% state sales tax; other states, no sales tax. Card payments are currently charged the 4% Alabama state sales tax on every order. In-store purchases are charged the Hoover rate.'),
                ('Si un precio sale mal por error, podemos cancelar el pedido antes de enviarlo y devolverte todo tu dinero.', 'If a price is shown incorrectly by mistake, we may cancel the order before it ships and refund you in full.'),
                ('Los códigos de descuento valen solo para lo que dicen, uno por pedido, no se cambian por dinero y pueden terminar en cualquier momento.', 'Discount codes apply only to what they say, one per order, have no cash value and may end at any time.'),
            ]),
        ]},
        {'id': 'pagos', 'h': ('Pagos', 'Payments'), 'b': [
            ('ul', [
                ('En la página pagas con tarjeta por medio de <b>Stripe</b>, o con <b>PayPal</b> (incluido PayPal Credit, sujeto a la aprobación de PayPal).',
                 'On the website you pay by card through <b>Stripe</b>, or with <b>PayPal</b> (including PayPal Credit, subject to PayPal’s approval).'),
                ('Nosotros no vemos ni guardamos el número completo de tu tarjeta.', 'We never see or store your full card number.'),
                ('Tu pedido queda confirmado cuando el pago se aprueba. Te llega un correo con tu recibo y el enlace para seguir tu pedido.',
                 'Your order is confirmed once payment is approved. You’ll get an email with your receipt and a link to track your order.'),
                ('En la tienda también puedes pagar en persona.', 'You can also pay in person at the store.'),
                ('Si tienes un problema con un cargo, escríbenos primero: casi siempre lo resolvemos más rápido que un reclamo con el banco. Si abres un reclamo, le daremos al banco o a PayPal la información del pedido (factura, rastreo y mensajes).',
                 'If you have a problem with a charge, please contact us first: we can almost always solve it faster than a bank dispute. If you open a dispute, we’ll give the bank or PayPal the order information (invoice, tracking and messages).'),
            ]),
        ]},
        {'id': 'envios', 'h': ('Envíos y recoger en tienda', 'Shipping and store pickup'), 'b': [
            ('ul', [
                ('Enviamos solo a direcciones dentro de Estados Unidos.', 'We only ship to addresses within the United States.'),
                ('El costo del envío se ve en el carrito antes de pagar: un costo fijo por pedido, o gratis en los productos marcados “Envío gratis”.',
                 'Shipping cost is shown in the cart before you pay: a flat fee per order, or free for products marked “Free shipping”.'),
                ('Todos los envíos llevan número de rastreo. Puedes seguir tu pedido en <a href="/track">Mi pedido</a>.',
                 'All shipments include a tracking number. You can follow your order at <a href="/track">My order</a>.'),
                ('Las fechas de entrega son estimadas por la paquetería y pueden cambiar.', 'Delivery dates are carrier estimates and may change.'),
                ('Revisa bien tu dirección. Si la paquetería devuelve el paquete porque la dirección estaba mal, el nuevo envío corre por tu cuenta.',
                 'Please double-check your address. If the carrier returns the package because the address was wrong, reshipping is at your cost.'),
                ('Si tu paquete llega dañado o no llega, escríbenos dentro de las 48 horas siguientes a la entrega (o a la fecha estimada), con fotos si está dañado. Hacemos el reclamo con la paquetería y te mandamos otro igual o te devolvemos el dinero.',
                 'If your package arrives damaged or doesn’t arrive, contact us within 48 hours of delivery (or of the estimated date), with photos if it’s damaged. We’ll file the claim with the carrier and send you a replacement or refund you.'),
                ('Para recoger en la tienda, agenda una cita y trae una identificación con el nombre de la compra.',
                 'To pick up at the store, book an appointment and bring an ID matching the name on the order.'),
            ]),
        ]},
        {'id': 'garantia', 'h': ('Garantía y devoluciones', 'Warranty and returns'), 'b': [
            ('p', 'Todos los equipos que vendemos tienen una <b>garantía limitada de 90 días</b>, contados desde el día en que lo recibes o lo recoges.',
                  'Every device we sell includes a <b>90-day limited warranty</b>, starting the day you receive or pick it up.'),
            ('ul', [
                ('<b>Qué cubre:</b> fallas de funcionamiento que no fueron causadas por el uso; por ejemplo, que no cargue, que no encienda, o que un botón, la cámara o la pantalla deje de funcionar.',
                 '<b>What it covers:</b> functional failures not caused by use; for example, it won’t charge or turn on, or a button, the camera or the screen stops working.'),
                ('<b>Qué hacemos:</b> primero lo revisamos y lo reparamos sin costo. Si no se puede reparar, te lo cambiamos por uno igual o parecido. Si no tenemos con qué cambiarlo, te devolvemos lo que pagaste por el equipo.',
                 '<b>What we do:</b> we first inspect it and repair it at no cost. If it can’t be repaired, we replace it with the same or a similar device. If we don’t have a replacement, we refund what you paid for the device.'),
                ('<b>Qué no cubre:</b> golpes, caídas, pantallas o vidrios rotos, líquidos, mal uso, equipos abiertos o reparados por otra persona, rayones y desgaste normal, problemas de software o de cuentas, accesorios que no son originales del equipo y la pérdida de información.',
                 '<b>What it doesn’t cover:</b> drops, impacts, cracked screens or glass, liquid damage, misuse, devices opened or repaired by someone else, scratches and normal wear, software or account issues, non-original accessories and loss of data.'),
                ('<b>Si no es como se describe:</b> si el equipo no coincide con lo que decía su página, puedes devolverlo dentro de los 30 días y te devolvemos todo tu dinero, incluido el envío.',
                 '<b>If it’s not as described:</b> if the device doesn’t match what its page said, you can return it within 30 days for a full refund, including shipping.'),
                ('<b>Cambio de opinión:</b> no aceptamos devoluciones solo porque ya no quieres el equipo, salvo que te lo ofrezcamos por escrito.',
                 '<b>Change of mind:</b> we don’t accept returns simply because you no longer want the device, unless we offer it to you in writing.'),
                ('<b>Cómo usarla:</b> escríbenos con tu número de pedido o de factura y cuéntanos qué pasa. Antes de entregarnos el equipo, quita tu cuenta (Buscar mi iPhone / iCloud) y respalda tu información. Si compraste en línea y la falla está cubierta, nosotros pagamos el envío de ida y vuelta.',
                 '<b>How to use it:</b> contact us with your order or invoice number and tell us what’s happening. Before handing over the device, remove your account (Find My / iCloud) and back up your data. If you bought online and the failure is covered, we pay shipping both ways.'),
                ('<b>Reembolsos:</b> se hacen al mismo método de pago. El banco o PayPal puede tardar de 5 a 10 días hábiles en mostrarlo.',
                 '<b>Refunds:</b> go back to the original payment method. Your bank or PayPal may take 5 to 10 business days to show it.'),
            ]),
            ('nota', 'Esta garantía no quita los derechos que te da la ley. En la medida que la ley lo permita, cualquier garantía implícita dura lo mismo que esta garantía (90 días); algunos estados no permiten limitar cuánto dura una garantía implícita, así que esa limitación puede no aplicarte. Si tu equipo todavía tiene garantía de Apple o de otro fabricante, esa garantía es aparte y la da el fabricante, no nosotros.',
                     'This warranty does not take away the rights the law gives you. To the extent permitted by law, any implied warranty lasts as long as this warranty (90 days); some states don’t allow limits on how long an implied warranty lasts, so that limit may not apply to you. If your device still has a warranty from Apple or another manufacturer, that warranty is separate and comes from the manufacturer, not from us.'),
        ]},
        {'id': 'citas', 'h': ('Citas', 'Appointments'), 'b': [
            ('ul', [
                ('Puedes reservar en la página, por el chat, por WhatsApp o por mensaje. La cita depende de la disponibilidad y de nuestra confirmación.',
                 'You can book on the website, through the chat, on WhatsApp or by text. Appointments depend on availability and our confirmation.'),
                ('Danos datos de contacto reales para poder confirmarte.', 'Please give us real contact details so we can confirm.'),
                ('Si no puedes venir, avísanos para darle el espacio a otra persona.', 'If you can’t make it, let us know so we can give the slot to someone else.'),
                ('Si surge algo de nuestro lado, podemos cambiar o cancelar la cita avisándote antes.', 'If something comes up on our side, we may reschedule or cancel the appointment with prior notice.'),
            ]),
        ]},
        {'id': 'sms', 'h': ('Mensajes de texto y WhatsApp', 'Text messages and WhatsApp'), 'b': [
            ('p', 'Si aceptas recibir mensajes (la casilla es opcional al reservar), te escribimos desde el ' + SMS + ' o por WhatsApp solo sobre tu cita, tu pedido o tu reparación: confirmaciones, recordatorios y avisos de cómo va.',
                  'If you agree to receive messages (the checkbox is optional when booking), we’ll text you from ' + SMS + ' or message you on WhatsApp only about your appointment, order or repair: confirmations, reminders and status updates.'),
            ('ul', [
                ('La cantidad de mensajes depende de tu cita, pedido o reparación; por lo general son pocos.', 'Message frequency depends on your appointment, order or repair; it’s usually just a few.'),
                ('Pueden aplicarse tarifas de mensajes y datos de tu compañía.', 'Message and data rates may apply.'),
                ('Responde <b>STOP</b> para dejar de recibirlos o <b>HELP</b> para pedir ayuda. También puedes escribirnos a ' + MAIL + '.',
                 'Reply <b>STOP</b> to stop receiving them or <b>HELP</b> for help. You can also email us at ' + MAIL + '.'),
                ('Aceptar los mensajes no es requisito para comprar ni para reparar. No te mandamos publicidad sin un permiso aparte.',
                 'Agreeing to messages is not required to buy or repair. We won’t send you marketing without separate permission.'),
                ('No compartimos tu número ni tu permiso de mensajes con nadie para su publicidad.', 'We don’t share your number or your messaging consent with anyone for their marketing.'),
            ]),
        ]},
        {'id': 'chat', 'h': ('El chat de la página', 'The website chat'), 'b': [
            ('ul', [
                ('El chat lo atiende un asistente con inteligencia artificial, no una persona. Puede equivocarse.', 'The chat is handled by an AI assistant, not a person. It can make mistakes.'),
                ('Lo que vale es lo que dicen la página del producto, el carrito y nuestra confirmación. Si el chat dice algo distinto sobre un precio, la disponibilidad o una garantía, manda la página o lo que nosotros te confirmemos.',
                 'What counts is what the product page, the cart and our confirmation say. If the chat says something different about a price, availability or a warranty, the page or our confirmation prevails.'),
                ('Si el chat te agenda una cita, es una cita real en nuestro sistema.', 'If the chat books an appointment for you, it’s a real appointment in our system.'),
                ('No escribas en el chat números de tarjeta, contraseñas ni otra información delicada.', 'Don’t type card numbers, passwords or other sensitive information in the chat.'),
                ('¿Prefieres una persona? Toca WhatsApp debajo del chat o escríbenos al ' + SMS + '.', 'Prefer a person? Tap WhatsApp below the chat or text us at ' + SMS + '.'),
            ]),
        ]},
        {'id': 'uso', 'h': ('Uso de la página', 'Use of the website'), 'b': [
            ('ul', [
                ('Usa la página solo para fines legales. No intentes dañarla, copiarla con programas automáticos, saturar el chat ni entrar a partes privadas.',
                 'Use the website for lawful purposes only. Don’t try to damage it, copy it with automated tools, flood the chat or access private areas.'),
                ('Los textos, fotos, videos y el logo de ElectronicST son nuestros; no los copies sin permiso.', 'The text, photos, videos and the ElectronicST logo are ours; don’t copy them without permission.'),
                ('La página tiene enlaces a otros sitios (Stripe, PayPal, WhatsApp, mapas). Esos sitios tienen sus propias reglas.', 'The website links to other sites (Stripe, PayPal, WhatsApp, maps). Those sites have their own rules.'),
            ]),
        ]},
        {'id': 'marcas', 'h': ('Marcas', 'Trademarks'), 'b': [
            ('p', 'Apple, iPhone, iPad, MacBook, AirPods y Apple Pay son marcas de Apple Inc. HP, Victus, Alienware y las demás marcas que aparecen en la página son de sus dueños. ElectronicST es una tienda y taller independiente: no somos Apple ni un proveedor de servicio autorizado de Apple, y no estamos afiliados ni patrocinados por Apple ni por las otras marcas que vendemos o reparamos.',
                  'Apple, iPhone, iPad, MacBook, AirPods and Apple Pay are trademarks of Apple Inc. HP, Victus, Alienware and the other brands shown on the website belong to their owners. ElectronicST is an independent store and repair shop: we are not Apple or an Apple Authorized Service Provider, and we are not affiliated with or sponsored by Apple or the other brands we sell or repair.'),
        ]},
        {'id': 'responsabilidad', 'h': ('Límite de responsabilidad', 'Limitation of liability'), 'b': [('p',) + LIMITE]},
        {'id': 'ley', 'h': ('Ley y reclamos', 'Governing law and disputes'), 'b': [
            ('p', 'Estos términos se rigen por las leyes del estado de Alabama. Si tienes un problema, escríbenos primero: queremos resolverlo. Si no llegamos a un acuerdo, el reclamo se presenta ante los tribunales de Alabama, incluido el tribunal de reclamos menores (small claims).',
                  'These terms are governed by the laws of the State of Alabama. If you have a problem, please contact us first: we want to fix it. If we can’t reach an agreement, the claim will be brought before the courts of Alabama, including small claims court.'),
        ]},
        {'id': 'cambios', 'h': ('Cambios a estos términos', 'Changes to these terms'), 'b': [
            ('p', 'Podemos actualizar estos términos. La fecha de arriba dice cuándo cambiaron. Cada compra se rige por los términos que estaban publicados el día en que la hiciste.',
                  'We may update these terms. The date at the top shows when they changed. Each purchase is governed by the terms posted on the day you made it.'),
        ]},
        CONTACTO,
    ],
}

# ------------------------------------------------------------------
SERVICIO = {
    'archivo': 'repair-terms.html', 'ruta': '/repair-terms',
    'titulo': ('Términos del servicio técnico', 'Repair Service Terms'),
    'fecha': ('Última actualización: 7 de diciembre de 2026', 'Last updated: December 7, 2026'),  # garantía de 90 días
    'meta': ('Términos del servicio técnico de ElectronicST: diagnóstico gratis, presupuesto antes de reparar, garantía de 90 días y cómo cuidamos tu equipo y tu información.',
             'ElectronicST repair service terms: free diagnosis, an estimate before any repair, a 90-day warranty and how we care for your device and your data.'),
    'intro': ('Estos términos aplican cuando nos dejas un equipo para revisar o reparar. También aplican nuestros <a href="/terms">términos y condiciones</a> y nuestra <a href="/privacy">política de privacidad</a>.',
              'These terms apply when you leave a device with us for diagnosis or repair. Our <a href="/terms">terms and conditions</a> and our <a href="/privacy">privacy policy</a> also apply.'),
    'corto': [
        ('<b>Revisar tu equipo es gratis.</b> Solo pagas si apruebas la reparación.', '<b>Diagnosis is free.</b> You only pay if you approve the repair.'),
        ('Te damos el precio antes de empezar. No reparamos nada sin tu aprobación.', 'We give you the price before we start. We never repair anything without your approval.'),
        ('<b>Garantía de 90 días</b> en la pieza que cambiamos y en nuestro trabajo.', '<b>90-day warranty</b> on the part we replace and on our work.'),
        ('Respalda tu información antes de traer tu equipo.', 'Back up your data before bringing in your device.'),
        ('Si no recoges tu equipo en <b>60 días</b> después de avisarte, se considera abandonado.', 'If you don’t pick up your device within <b>60 days</b> after we notify you, it’s considered abandoned.'),
    ],
    'secciones': [
        {'id': 'alcance', 'h': ('Qué cubren estos términos', 'What these terms cover'), 'b': [
            ('p', 'Aplican a la revisión, la reparación y el mantenimiento de teléfonos, tabletas, laptops y otros equipos que recibimos en nuestro taller en Hoover, Alabama.',
                  'They apply to the diagnosis, repair and maintenance of phones, tablets, laptops and other devices we receive at our shop in Hoover, Alabama.'),
        ]},
        {'id': 'recepcion', 'h': ('Cuando dejas tu equipo', 'Dropping off your device'), 'b': [
            ('ul', [
                ('Anotamos el equipo, su estado visible (golpes, rayones, pantalla) y la falla que nos cuentas. Recibes un número de reparación (REP-…) para seguirla.',
                 'We record the device, its visible condition (dents, scratches, screen) and the problem you describe. You get a repair number (REP-…) to follow it.'),
                ('Al dejarlo confirmas que el equipo es tuyo o que tienes permiso de su dueño. No recibimos equipos robados ni reportados, y podemos pedirte una identificación.',
                 'By leaving it you confirm the device is yours or that you have the owner’s permission. We don’t accept stolen or reported devices, and we may ask for ID.'),
                ('Quita la funda, la tarjeta SIM y la memoria si no hacen falta. No respondemos por accesorios que no anotemos al recibir el equipo.',
                 'Remove the case, SIM card and memory card if they’re not needed. We’re not responsible for accessories we don’t record when receiving the device.'),
            ]),
        ]},
        {'id': 'diagnostico', 'h': ('Revisión y presupuesto', 'Diagnosis and estimate'), 'b': [
            ('ul', [
                ('La revisión (diagnóstico) es <b>gratis</b>. Si decides no reparar, te devolvemos el equipo sin costo.', 'The diagnosis is <b>free</b>. If you decide not to repair, we return the device at no cost.'),
                ('Después de revisarlo te damos el precio y el tiempo estimado. No empezamos sin tu aprobación (en persona, por mensaje, WhatsApp o correo).',
                 'After the diagnosis we give you the price and the estimated time. We don’t start without your approval (in person, by text, WhatsApp or email).'),
                ('Si durante la reparación aparece otra falla que cambia el precio, te preguntamos antes de seguir.', 'If another problem that changes the price shows up during the repair, we ask you before continuing.'),
                ('El presupuesto vale por 7 días, porque el precio de las piezas cambia.', 'The estimate is valid for 7 days, because part prices change.'),
                ('Los tiempos son estimados: pueden cambiar si la pieza se retrasa o la reparación se complica.', 'Timeframes are estimates: they may change if a part is delayed or the repair gets complicated.'),
            ]),
        ]},
        {'id': 'abonos', 'h': ('Abonos y pagos', 'Deposits and payment'), 'b': [
            ('ul', [
                ('Para pedir una pieza podemos pedirte un abono. El abono se descuenta del precio final.', 'To order a part we may ask for a deposit. The deposit is deducted from the final price.'),
                ('Si cancelas antes de que pidamos la pieza, te devolvemos todo el abono. Si la pieza ya se pidió y no se puede devolver al proveedor, descontamos su costo y te devolvemos el resto (y la pieza es tuya si la quieres).',
                 'If you cancel before we order the part, we refund the full deposit. If the part was already ordered and can’t be returned to the supplier, we deduct its cost and refund the rest (and the part is yours if you want it).'),
                ('El resto se paga cuando recoges el equipo, y te damos tu factura.', 'The balance is paid when you pick up the device, and we give you your invoice.'),
            ]),
        ]},
        {'id': 'piezas', 'h': ('Piezas', 'Parts'), 'b': [
            ('ul', [
                ('Usamos piezas de buena calidad: originales cuando se consiguen, o compatibles de alta calidad. Si importa para tu equipo, te decimos cuál usaremos antes de empezar.',
                 'We use quality parts: genuine when available, or high-quality compatible parts. When it matters for your device, we tell you which one we’ll use before we start.'),
                ('En algunos iPhone, el sistema puede mostrar un aviso de “pieza desconocida” o apagar funciones como True Tone o la salud de la batería cuando la pieza no es original de Apple o no se puede emparejar. Te lo decimos antes.',
                 'On some iPhones, the system may show an “unknown part” notice or turn off features such as True Tone or battery health when the part isn’t genuine Apple or can’t be paired. We’ll tell you beforehand.'),
                ('Si quieres la pieza vieja, pídela antes de la reparación (salvo las que el proveedor pide de regreso).', 'If you want the old part, ask for it before the repair (except parts the supplier requires back).'),
                ('Cuando hay que pedir la pieza, te damos un enlace para seguirla hasta que llega al taller. Las fechas de llegada son estimadas por la paquetería.',
                 'When a part has to be ordered, we give you a link to follow it until it arrives at the shop. Arrival dates are carrier estimates.'),
            ]),
        ]},
        {'id': 'datos', 'h': ('Tu información y contraseñas', 'Your data and passcodes'), 'b': [
            ('ul', [
                ('<b>Haz un respaldo antes de traer tu equipo.</b> Una reparación puede borrar la información, y no respondemos por información perdida.',
                 '<b>Back up your device before bringing it in.</b> A repair can erase data, and we’re not responsible for lost data.'),
                ('Para probar el equipo podemos pedirte la contraseña o el código. Es tu decisión: sin ella, algunas pruebas no se pueden hacer. Solo la usamos para probar tu equipo.',
                 'To test the device we may ask for its passcode. It’s your choice: without it, some tests can’t be done. We only use it to test your device.'),
                ('No revisamos tus fotos, mensajes ni archivos, ni copiamos tu información, más allá de lo necesario para comprobar que el equipo funciona.',
                 'We don’t look through your photos, messages or files, or copy your data, beyond what’s needed to check that the device works.'),
                ('Para algunas reparaciones hay que apagar Buscar mi iPhone o cerrar tu cuenta; te diremos si hace falta.', 'Some repairs require turning off Find My or signing out of your account; we’ll tell you if needed.'),
            ]),
        ]},
        {'id': 'riesgos', 'h': ('Riesgos de la reparación', 'Repair risks'), 'b': [
            ('ul', [
                ('Los equipos mojados, doblados, muy golpeados, con la batería inflada o reparados antes por otra persona tienen más riesgo: al abrirlos pueden aparecer otras fallas o el equipo puede dejar de funcionar. Te lo decimos antes y tú decides.',
                 'Devices that are wet, bent, badly damaged, have a swollen battery or were repaired before by someone else carry more risk: opening them may reveal other problems or the device may stop working. We tell you beforehand and you decide.'),
                ('No respondemos por fallas que el equipo ya tenía y que no se veían al recibirlo.', 'We’re not responsible for problems the device already had that weren’t visible when we received it.'),
                ('Si no lo podemos reparar, no te cobramos y te lo devolvemos lo más parecido posible a como llegó.', 'If we can’t repair it, we don’t charge you and we return it as close as possible to how it arrived.'),
            ]),
        ]},
        {'id': 'garantia', 'h': ('Garantía de la reparación', 'Repair warranty'), 'b': [
            ('p', 'Cada reparación tiene una <b>garantía de 90 días</b> desde que recoges el equipo, en la pieza que cambiamos y en nuestro trabajo.',
                  'Every repair has a <b>90-day warranty</b> from the day you pick up the device, on the part we replaced and on our work.'),
            ('ul', [
                ('<b>Cubre:</b> que la pieza que pusimos falle o que nuestro trabajo tenga un problema. Lo arreglamos sin costo; si no se puede, te devolvemos lo que pagaste por esa reparación.',
                 '<b>It covers:</b> failure of the part we installed or a problem with our work. We fix it at no cost; if we can’t, we refund what you paid for that repair.'),
                ('<b>No cubre:</b> golpes, caídas, pantallas rotas, presión o líquidos después de la reparación; equipos abiertos por otra persona; problemas de software; ni otras partes que no reparamos.',
                 '<b>It doesn’t cover:</b> drops, impacts, cracked screens, pressure or liquid after the repair; devices opened by someone else; software issues; or other parts we didn’t repair.'),
                ('Para usarla, trae el equipo con tu número de reparación o tu factura.', 'To use it, bring the device with your repair number or invoice.'),
            ]),
            ('nota', 'Somos un taller independiente, no un proveedor de servicio autorizado de Apple. Si tu equipo todavía tiene garantía de Apple o AppleCare, considera usarla primero: Apple puede negarse a cubrir daños causados por una reparación externa o por piezas que no son originales.',
                     'We are an independent repair shop, not an Apple Authorized Service Provider. If your device is still under Apple’s warranty or AppleCare, consider using it first: Apple may decline to cover damage caused by an outside repair or by non-genuine parts.'),
        ]},
        {'id': 'recoger', 'h': ('Recoger tu equipo', 'Picking up your device'), 'b': [
            ('ul', [
                ('Te avisamos cuando esté listo, por correo, mensaje o WhatsApp. Puedes recogerlo de lunes a sábado de 10 a.m. a 3 p.m., o <a href="/book-appointment">agendar la hora</a>.',
                 'We let you know when it’s ready, by email, text or WhatsApp. You can pick it up Monday to Saturday, 10 a.m. to 3 p.m., or <a href="/book-appointment">book a time</a>.'),
                ('Lo entregamos a quien muestre una identificación con el nombre de la reparación o el número de reparación. Si va otra persona, avísanos antes.',
                 'We hand it over to whoever shows an ID matching the name on the repair or the repair number. If someone else is coming, let us know first.'),
                ('Revisa tu equipo antes de irte y dinos si notas algo.', 'Check your device before you leave and tell us if you notice anything.'),
            ]),
        ]},
        {'id': 'abandonados', 'h': ('Equipos que no se recogen', 'Unclaimed devices'), 'b': [
            ('p', 'Si no recoges tu equipo dentro de los <b>60 días</b> después de que te avisamos que está listo (o de que decidiste no repararlo), y después de intentar contactarte al menos dos veces por mensaje y por correo, el equipo se considera abandonado. En la medida que lo permita la ley de Alabama, podremos venderlo, reciclarlo o desecharlo para cubrir lo que se debe, después de borrar la información. Si necesitas más tiempo, avísanos antes y te lo guardamos.',
                  'If you don’t pick up your device within <b>60 days</b> after we notify you it’s ready (or that you chose not to repair it), and after we try to reach you at least twice by text and email, the device is considered abandoned. To the extent permitted by Alabama law, we may sell, recycle or dispose of it to cover any amount owed, after erasing the data. If you need more time, let us know beforehand and we’ll hold it for you.'),
        ]},
        {'id': 'responsabilidad', 'h': ('Límite de responsabilidad', 'Limitation of liability'), 'b': [
            ('p', 'En la medida que la ley lo permita, nuestra responsabilidad total por una reparación no pasa de lo que pagaste por esa reparación, y no respondemos por información perdida ni por daños indirectos. Nada de esto limita la responsabilidad que la ley no permite limitar.',
                  'To the extent permitted by law, our total liability for a repair will not exceed what you paid for that repair, and we are not liable for lost data or indirect damages. Nothing here limits liability that cannot be limited by law.'),
        ]},
        CONTACTO,
    ],
}

# ------------------------------------------------------------------
PRIVACIDAD = {
    'archivo': 'privacy.html', 'ruta': '/privacy',
    'titulo': ('Política de privacidad', 'Privacy Policy'),
    'fecha': ('Última actualización: 7 de diciembre de 2026', 'Last updated: December 7, 2026'),  # + coincidencias avanzadas del píxel (sin teléfono)
    'meta': ('Política de privacidad de ElectronicST: qué datos recogemos, para qué, con quién los compartimos y cómo pedir verlos o borrarlos.',
             'ElectronicST privacy policy: what data we collect, why, who we share it with and how to ask to see or delete it.'),
    'intro': ('Aquí te explicamos qué datos recogemos, para qué los usamos, con quién los compartimos y cómo puedes pedirnos verlos o borrarlos.',
              'Here we explain what data we collect, how we use it, who we share it with and how you can ask us to see or delete it.'),
    'corto': [
        ('Solo pedimos los datos que necesitamos para venderte, repararte y atenderte.', 'We only ask for the data we need to sell to you, repair your device and help you.'),
        ('<b>No vendemos tus datos.</b> Usamos el píxel de Meta solo para medir y mostrar nuestros propios anuncios.', '<b>We don’t sell your data.</b> We use the Meta pixel only to measure and show our own ads.'),
        ('No vemos tu tarjeta: los pagos los procesan Stripe y PayPal.', 'We never see your card: payments are processed by Stripe and PayPal.'),
        ('Usamos una sola herramienta de publicidad, el píxel de Meta, y puedes apagarla cuando quieras.', 'We use a single advertising tool, the Meta pixel, and you can turn it off anytime.'),
        ('Puedes pedirnos ver, corregir o borrar tus datos en ' + MAIL + '.', 'You can ask us to see, correct or delete your data at ' + MAIL + '.'),
    ],
    'secciones': [
        {'id': 'responsable', 'h': ('Quién es responsable', 'Who is responsible'), 'b': [
            ('p', 'ElectronicST, 3659 Lorna Rd Suite 157, Hoover, AL 35216, es responsable de tus datos. Esta política aplica a electronicservicetechnology.com, al chat de la página, a las citas, las compras y las reparaciones, y a los mensajes que nos mandas por WhatsApp, Instagram o mensaje de texto.',
                  'ElectronicST, 3659 Lorna Rd Suite 157, Hoover, AL 35216, is responsible for your data. This policy applies to electronicservicetechnology.com, the website chat, appointments, purchases and repairs, and the messages you send us on WhatsApp, Instagram or by text.'),
        ]},
        {'id': 'datos', 'h': ('Qué datos recogemos', 'What data we collect'), 'b': [
            ('ul', [
                ('<b>Citas:</b> nombre, teléfono, correo (opcional), el servicio, la fecha y la hora.', '<b>Appointments:</b> name, phone, email (optional), the service, date and time.'),
                ('<b>Compras:</b> nombre, correo, teléfono, dirección de envío, los productos y el total. Del pago solo recibimos la confirmación y datos limitados (por ejemplo, el tipo de tarjeta); el número completo lo maneja Stripe o PayPal.',
                 '<b>Purchases:</b> name, email, phone, shipping address, the products and the total. From the payment we only receive the confirmation and limited details (for example, the card type); the full number is handled by Stripe or PayPal.'),
                ('<b>Reparaciones:</b> nombre, teléfono, correo, el equipo y su falla, cómo va la reparación, el precio, los abonos y el número de rastreo de la pieza. Si nos das la contraseña de tu equipo, la usamos solo para probarlo.',
                 '<b>Repairs:</b> name, phone, email, the device and its problem, repair status, price, deposits and the tracking number of the part. If you give us your device passcode, we only use it to test the device.'),
                ('<b>Facturas:</b> los datos de la compra o la reparación (nombre, contacto, dirección y artículos).', '<b>Invoices:</b> the details of the purchase or repair (name, contact, address and items).'),
                ('<b>Chat de la página:</b> lo que escribes, la página que estás viendo y el idioma. Si agendas por el chat, tu nombre y tu teléfono.',
                 '<b>Website chat:</b> what you type, the page you’re viewing and the language. If you book through the chat, your name and phone number.'),
                ('<b>WhatsApp, Instagram y mensajes de texto:</b> tu número o usuario y los mensajes que nos mandas, incluidas las notas de voz.',
                 '<b>WhatsApp, Instagram and text messages:</b> your number or username and the messages you send us, including voice notes.'),
                ('<b>Datos técnicos:</b> la dirección IP y el tipo de navegador, que nuestros servidores registran para que la página funcione y para evitar abusos (por ejemplo, el límite de mensajes del chat).',
                 '<b>Technical data:</b> your IP address and browser type, which our servers log to run the website and prevent abuse (for example, the chat message limit).'),
            ]),
        ]},
        {'id': 'navegador', 'h': ('Cookies y lo que se guarda en tu navegador', 'Cookies and what’s stored in your browser'), 'b': [
            ('p', 'Tu navegador guarda, solo en tu equipo:',
                  'Your browser stores, only on your device:'),
            ('ul', [
                ('tu carrito y el código de descuento que pusiste;', 'your cart and the discount code you entered;'),
                ('la conversación del chat, por 24 horas, para que siga si cambias de página;', 'the chat conversation, for 24 hours, so it continues if you change pages;'),
                ('si ya viste el saludo del chat en esta visita;', 'whether you’ve already seen the chat greeting during this visit;'),
                ('un número al azar que no dice quién eres, para contar tus visitas en nuestras estadísticas.', 'a random number that doesn’t say who you are, to count your visits in our statistics.'),
            ]),
            ('p', 'Puedes borrarlo cuando quieras desde los ajustes de tu navegador. Cuando pagas, Stripe y PayPal pueden usar sus propias cookies para procesar el pago y evitar fraudes.',
                  'You can clear it anytime in your browser settings. When you pay, Stripe and PayPal may use their own cookies to process the payment and prevent fraud.'),
            ('p', '<b>Estadísticas de visitas (nuestras).</b> Para saber cuánta gente visita la página y qué le interesa, la página le avisa a nuestro propio servidor qué página ves, si tienes algo en el carrito, si empiezas a pagar o compras, qué tipo de aparato usas, de qué sitio llegaste y la ciudad aproximada de tu conexión. No guardamos tu dirección IP, tu nombre ni tus datos de contacto, no se comparte con nadie y se borra a los 90 días.',
                  '<b>Visit statistics (our own).</b> To know how many people visit the website and what they’re interested in, the website tells our own server which page you’re viewing, whether you have something in your cart, start checkout or buy, what kind of device you use, which site you came from and the approximate city of your connection. We don’t store your IP address, your name or your contact details, it isn’t shared with anyone, and it’s deleted after 90 days.'),
            ('p', '<b>Píxel de Meta.</b> Para saber si nuestros anuncios en Facebook e Instagram funcionan y mostrárselos a quien le pueden interesar, la página usa el píxel de Meta. Pone cookies de Meta y le avisa a Meta cuando visitas una página, ves un equipo, lo agregas al carrito, empiezas a pagar, compras (con el monto y los productos), haces una cita o tocas WhatsApp, mensaje o llamar, junto con datos técnicos como tu dirección IP y tu navegador. Cuando empiezas a pagar y cuando compras, nuestro servidor también se lo avisa a Meta con esos mismos datos (monto, productos, IP, navegador y las cookies del píxel), para que se cuente aunque tu navegador bloquee el píxel; si lo apagaste, tampoco lo hace. Si escribes tu nombre, tu correo, tu ciudad, estado, código postal o país en un formulario de la página (por ejemplo, al hacer una cita), el píxel también puede mandarle a Meta esos datos convertidos en un código cifrado (hash), solo para reconocer si tienes una cuenta de Meta y contar mejor los resultados de los anuncios. Nunca le mandamos tu número de teléfono, y el píxel no se usa en la página de seguimiento de tu pedido. Meta usa esa información según su propia política de privacidad y puede usarla para mejorar sus anuncios.',
                  '<b>Meta pixel.</b> To learn whether our ads on Facebook and Instagram work and to show them to people who may be interested, the website uses the Meta pixel. It sets Meta cookies and tells Meta when you visit a page, view a device, add it to your cart, start checkout, buy (with the amount and the products), book an appointment or tap WhatsApp, text or call, along with technical data such as your IP address and browser. When you start checkout and when you buy, our server also tells Meta with the same data (amount, products, IP, browser and the pixel cookies), so it’s counted even if your browser blocks the pixel; if you turned the pixel off, it doesn’t. If you type your name, email, city, state, ZIP code or country into a form on the website (for example, when booking an appointment), the pixel may also send Meta that information converted into an encrypted code (a hash), only to recognize whether you have a Meta account and to better count our ads’ results. We never send it your phone number, and the pixel isn’t used on your order tracking page. Meta uses that information under its own privacy policy and may use it to improve its ads.'),
            ('p', 'Para no participar: <a href="#" class="lg-px" data-px-opt>No compartir mis visitas con Meta</a> (se guarda en este navegador). También respetamos la señal <i>Global Privacy Control</i> de tu navegador, y puedes bloquear las cookies de terceros o cambiar tus preferencias de anuncios en Facebook o Instagram.',
                  'To opt out: <a href="#" class="lg-px" data-px-opt>Stop sharing my visits with Meta</a> (saved in this browser). We also honor your browser’s <i>Global Privacy Control</i> signal, and you can block third-party cookies or change your ad preferences on Facebook or Instagram.'),
        ]},
        {'id': 'uso', 'h': ('Para qué usamos tus datos', 'How we use your data'), 'b': [
            ('ul', [
                ('Para procesar y enviar tus pedidos y mandarte tus recibos y facturas.', 'To process and ship your orders and send you receipts and invoices.'),
                ('Para manejar tus citas y reparaciones y avisarte cómo van.', 'To manage your appointments and repairs and keep you updated.'),
                ('Para contestarte en el chat, por WhatsApp, Instagram, mensaje o correo.', 'To reply to you in the chat, on WhatsApp, Instagram, by text or email.'),
                ('Para atender garantías, devoluciones y reclamos.', 'To handle warranties, returns and claims.'),
                ('Para evitar fraudes y abusos y proteger la página.', 'To prevent fraud and abuse and protect the website.'),
                ('Para saber cuánta gente visita la página y mejorarla (estadísticas propias, sin datos personales).', 'To know how many people visit the website and improve it (our own statistics, without personal data).'),
                ('Para medir y mostrar nuestros anuncios en Facebook e Instagram (píxel de Meta; puedes apagarlo).', 'To measure and show our ads on Facebook and Instagram (Meta pixel; you can turn it off).'),
                ('Para cumplir con impuestos, contabilidad y otras leyes.', 'To comply with tax, accounting and other legal requirements.'),
            ]),
            ('p', 'Los correos que te mandamos son sobre tu compra, tu cita o tu reparación. Si algún día mandamos promociones, será solo con tu permiso y podrás darte de baja cuando quieras.',
                  'The emails we send are about your purchase, appointment or repair. If we ever send promotions, it will only be with your permission and you can unsubscribe anytime.'),
        ]},
        {'id': 'compartir', 'h': ('Con quién compartimos tus datos', 'Who we share your data with'), 'b': [
            ('p', 'Solo con los servicios que necesitamos para funcionar, y solo lo necesario:', 'Only with the services we need to operate, and only what’s necessary:'),
            ('ul', [
                ('<b>Stripe y PayPal</b>, para cobrar los pagos.', '<b>Stripe and PayPal</b>, to process payments.'),
                ('<b>Google</b>: mandamos los correos y recibos con Gmail. La página también carga la letra desde Google Fonts, así que tu navegador se conecta a Google.',
                 '<b>Google</b>: we send emails and receipts with Gmail. The website also loads its font from Google Fonts, so your browser connects to Google.'),
                ('<b>USPS y otras paqueterías</b> (UPS, FedEx, DHL) y servicios de rastreo: el número de rastreo y lo necesario para entregar tu paquete.',
                 '<b>USPS and other carriers</b> (UPS, FedEx, DHL) and tracking services: the tracking number and what’s needed to deliver your package.'),
                ('<b>Mapbox</b>, que muestra los mapas. En la página de seguimiento, tu navegador le manda a Mapbox la dirección de envío para dibujar la ruta.',
                 '<b>Mapbox</b>, which displays the maps. On the tracking page, your browser sends Mapbox the shipping address to draw the route.'),
                ('<b>Inteligencia artificial</b>: los mensajes del chat de la página, de WhatsApp y de Instagram los procesa un proveedor externo de IA (hoy Moonshot AI, con su modelo Kimi) para contestarte, y puede procesarlos en servidores fuera de Estados Unidos. Las notas de voz se pasan a texto con un servicio de transcripción (Groq).',
                 '<b>Artificial intelligence</b>: messages from the website chat, WhatsApp and Instagram are processed by an outside AI provider (currently Moonshot AI, with its Kimi model) to reply to you, and it may process them on servers outside the United States. Voice notes are converted to text with a transcription service (Groq).'),
                ('<b>Meta</b> (Facebook, Instagram y WhatsApp): si nos escribes por ahí, también aplican sus políticas. Además, el píxel de Meta de la página le manda lo que explicamos en «Cookies y lo que se guarda en tu navegador».',
                 '<b>Meta</b> (Facebook, Instagram and WhatsApp): if you message us there, their policies also apply. The Meta pixel on the website also sends it what we explain in “Cookies and what’s stored in your browser.”'),
                ('<b>Avisos para nosotros</b>: cuando haces una cita o una compra, nos llega un aviso por WhatsApp (por medio de CallMeBot) y por correo con tus datos de contacto, para atenderte.',
                 '<b>Notifications to us</b>: when you book or buy, we receive a notice on WhatsApp (via CallMeBot) and by email with your contact details, so we can help you.'),
                ('<b>Alojamiento</b>: la página está en Vercel, y el servidor y la base de datos en Railway.', '<b>Hosting</b>: the website runs on Vercel, and the server and database on Railway.'),
                ('<b>Autoridades</b>, si la ley nos obliga, o para proteger nuestros derechos o evitar un fraude.', '<b>Authorities</b>, if the law requires it, or to protect our rights or prevent fraud.'),
                ('<b>Si el negocio cambia de dueño</b>, tus datos pasarían al nuevo dueño con esta misma política.', '<b>If the business changes owners</b>, your data would pass to the new owner under this same policy.'),
            ]),
            ('p', 'No vendemos tus datos. Para publicidad solo compartimos lo del píxel de Meta, para nuestros propios anuncios, y puedes apagarlo. No compartimos tu número de teléfono ni tu permiso de mensajes de texto con nadie para su publicidad.',
                  'We don’t sell your data. For advertising we only share what the Meta pixel sends, for our own ads, and you can turn it off. We don’t share your phone number or your text messaging consent with anyone for their marketing.'),
        ]},
        {'id': 'tiempo', 'h': ('Cuánto tiempo los guardamos', 'How long we keep it'), 'b': [
            ('ul', [
                ('<b>Compras y facturas:</b> el tiempo que piden las leyes de impuestos y contabilidad (por lo general, hasta 7 años).', '<b>Purchases and invoices:</b> as long as tax and accounting laws require (generally up to 7 years).'),
                ('<b>Citas y reparaciones:</b> mientras te damos servicio y hasta 3 años después de tu última visita, por la garantía y tu historial.', '<b>Appointments and repairs:</b> while we serve you and up to 3 years after your last visit, for warranty and your history.'),
                ('<b>Chat y mensajes:</b> solo el tiempo necesario para atenderte.', '<b>Chat and messages:</b> only as long as needed to help you.'),
            ]),
            ('p', 'Cuando ya no hacen falta, los borramos.', 'When they’re no longer needed, we delete them.'),
        ]},
        {'id': 'seguridad', 'h': ('Cómo los protegemos', 'How we protect it'), 'b': [
            ('p', 'La página usa conexión segura (HTTPS), nuestro panel tiene contraseña y solo nuestro equipo puede ver tus datos. Ningún sistema es 100% seguro: si pasara algo que afecte tus datos, te avisaremos como lo pide la ley de Alabama.',
                  'The website uses a secure connection (HTTPS), our back office is password-protected and only our team can see your data. No system is 100% secure: if something happens that affects your data, we’ll notify you as Alabama law requires.'),
        ]},
        {'id': 'derechos', 'h': ('Tus derechos', 'Your rights'), 'b': [
            ('ul', [
                ('Pedirnos una copia de tus datos.', 'Ask us for a copy of your data.'),
                ('Corregir datos que estén mal.', 'Correct data that’s wrong.'),
                ('Pedirnos que los borremos (salvo los que la ley nos obliga a guardar, como las facturas).', 'Ask us to delete it (except what the law requires us to keep, such as invoices).'),
                ('Dejar de recibir mensajes: responde STOP o escríbenos.', 'Stop receiving messages: reply STOP or contact us.'),
                ('Dejar de compartir tus visitas con Meta: con el botón de «Cookies y lo que se guarda en tu navegador».', 'Stop sharing your visits with Meta: with the button in “Cookies and what’s stored in your browser.”'),
            ]),
            ('p', 'Escríbenos a ' + MAIL + ' o al ' + SMS + '. Te contestamos dentro de 30 días y, para protegerte, podemos pedirte que confirmes que eres tú. Si vives en un estado con leyes de privacidad propias (como California), respetamos los derechos que te dan.',
                  'Email us at ' + MAIL + ' or text ' + SMS + '. We reply within 30 days and, to protect you, we may ask you to confirm it’s you. If you live in a state with its own privacy laws (such as California), we honor the rights they give you.'),
        ]},
        {'id': 'menores', 'h': ('Menores de edad', 'Children'), 'b': [
            ('p', 'La página no está hecha para menores de 13 años y no recogemos sus datos a sabiendas. Si crees que un menor nos dio sus datos, escríbenos y los borramos. Para comprar o reparar, los menores de 18 años necesitan permiso de su padre, madre o tutor.',
                  'The website is not meant for children under 13 and we don’t knowingly collect their data. If you think a child gave us their data, contact us and we’ll delete it. To buy or repair, minors under 18 need permission from a parent or guardian.'),
        ]},
        {'id': 'cambios', 'h': ('Cambios a esta política', 'Changes to this policy'), 'b': [
            ('p', 'Podemos actualizar esta política. La fecha de arriba dice cuándo cambió. Si el cambio es importante, lo diremos en la página.',
                  'We may update this policy. The date at the top shows when it changed. If the change is significant, we’ll say so on the website.'),
        ]},
        CONTACTO,
    ],
}

DOCS = [TERMINOS, SERVICIO, PRIVACIDAD]

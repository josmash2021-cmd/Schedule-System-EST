// Herramientas del asistente del panel.
// - LEER (se ejecutan al momento): números del negocio, reparaciones, órdenes,
//   citas, inventario, ventas, facturas, clientes, gastos, tareas, equipo y
//   "En vivo". Devuelven poco y al grano (el modelo no necesita todo).
// - HACER (se preparan, no se ejecutan): cada una deja una ACCIÓN en la
//   propuesta; el panel muestra "Hazlo por mí" / "Enséñame" y solo se hace
//   cuando el dueño toca (o cuando pidió hacerlo directo: `empezar`). Las
//   acciones se ejecutan con la API del panel (./panel.js → ./acciones.js).
const { get, diaDe, hoy, mover } = require('./panel');

const usd = (n) => Math.round((Number(n) || 0) * 100) / 100;
const txt = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const tiene = (texto, ...campos) => {
  const q = txt(texto).trim();
  if (!q) return true;
  const todo = txt(campos.filter(Boolean).join(' '));
  return q.split(/\s+/).every((w) => todo.includes(w));
};
const repNum = (id) => `REP-${1000 + Number(id)}`;
const rango = (a) => {
  const h = hoy();
  const desde = /^\d{4}-\d{2}-\d{2}$/.test(a.desde || '') ? a.desde : mover(h, -29);
  const hasta = /^\d{4}-\d{2}-\d{2}$/.test(a.hasta || '') ? a.hasta : h;
  return { desde, hasta };
};

// Todas las ventas con la MISMA definición que Ventas y el Dashboard:
// reparación entregada + venta de mostrador (incluye las de facturas) + orden.
async function todasLasVentas(ctx) {
  const [r, s, o] = await Promise.all([get(ctx, '/repairs'), get(ctx, '/sales'), get(ctx, '/orders')]);
  return [
    ...(r.tickets || []).filter((t) => t.status === 'entregado' && t.delivered_at).map((t) => ({
      id: 'r' + t.id, tipo: 'reparacion', dia: diaDe(t.delivered_at), monto: usd(t.final_price), costo: 0,
      quien: t.customer_name || null, que: [t.device_brand, t.device_model].filter(Boolean).join(' ') || 'Reparación', rep: repNum(t.id),
    })),
    ...(s.sales || []).map((v) => ({
      id: 'v' + v.id, venta_id: v.id, tipo: 'mostrador', dia: diaDe(v.created_at), monto: usd(v.total),
      costo: usd((v.items || []).reduce((a, i) => a + (Number(i.cost) || 0) * (Number(i.qty) || 0), 0)),
      quien: v.invoice_buyer || null, que: (v.items || []).map((i) => `${i.qty > 1 ? i.qty + '× ' : ''}${i.name}`).join(', ') || 'Venta',
      factura: v.invoice_number || null, pago: v.payment_method || null,
    })),
    ...(o.orders || []).map((x) => ({
      id: 'o' + x.id, orden_id: x.id, tipo: x.origen === 'fb_marketplace' ? 'fb' : 'web', dia: diaDe(x.created_at), monto: usd(x.total), costo: usd(x.costo),
      quien: x.customer_name || null, que: (x.items || []).map((i) => i.name || i.description).filter(Boolean).join(', ') || 'Pedido',
    })),
  ];
}

// ---------------------------------------------------------------------------
// LEER
// ---------------------------------------------------------------------------
const LEER = {
  async resumen_negocio(ctx, a) {
    const { desde, hasta } = rango(a);
    const [ventas, g] = await Promise.all([todasLasVentas(ctx), get(ctx, '/expenses')]);
    const en = ventas.filter((v) => v.dia >= desde && v.dia <= hasta);
    const gastos = (g.expenses || []).filter((e) => { const d = diaDe(e.created_at); return d >= desde && d <= hasta; });
    const total = usd(en.reduce((x, v) => x + v.monto, 0));
    const costo = usd(en.reduce((x, v) => x + v.costo, 0));
    const gastosT = usd(gastos.reduce((x, e) => x + (Number(e.amount) || 0), 0));
    const porTipo = {};
    for (const v of en) porTipo[v.tipo] = usd((porTipo[v.tipo] || 0) + v.monto);
    const porDia = {};
    for (const v of en) porDia[v.dia] = usd((porDia[v.dia] || 0) + v.monto);
    const dias = Object.keys(porDia).sort();
    const mejor = dias.reduce((b, d) => (b && porDia[b] >= porDia[d] ? b : d), null);
    return {
      desde, hasta, ventas_total: total, cantidad_ventas: en.length, por_tipo: porTipo,
      costo_de_lo_vendido: costo, gastos: gastosT, ganancia: usd(total - costo - gastosT),
      mejor_dia: mejor ? { dia: mejor, monto: porDia[mejor] } : null,
      por_dia: dias.length <= 31 ? porDia : undefined,
      nota: 'Ventas = reparaciones entregadas + ventas de mostrador (incluye facturas) + pedidos web y FB. Ganancia = ventas − costo de los equipos − gastos.',
    };
  },

  async buscar_ventas(ctx, a) {
    const { desde, hasta } = rango(a);
    const ventas = (await todasLasVentas(ctx))
      .filter((v) => v.dia >= desde && v.dia <= hasta && tiene(a.texto, v.quien, v.que, v.factura, v.rep))
      .sort((x, y) => (x.dia < y.dia ? 1 : -1));
    return { desde, hasta, total: usd(ventas.reduce((x, v) => x + v.monto, 0)), cantidad: ventas.length, ventas: ventas.slice(0, 30) };
  },

  async buscar_reparaciones(ctx, a) {
    const { tickets = [] } = await get(ctx, '/repairs');
    const lista = tickets
      .filter((t) => (a.estado ? t.status === a.estado : a.incluir_entregadas || t.status !== 'entregado'))
      .filter((t) => tiene(a.texto, repNum(t.id), t.customer_name, t.customer_phone, t.customer_email, t.device_brand, t.device_model, t.device_serial, t.problem))
      .sort((x, y) => (x.created_at < y.created_at ? 1 : -1))
      .slice(0, 25)
      .map((t) => ({
        id: t.id, numero: repNum(t.id), estado: t.status, cliente: t.customer_name, telefono: t.customer_phone, correo: t.customer_email,
        equipo: [t.device_brand, t.device_model].filter(Boolean).join(' '), tipo_equipo: t.device_type, servicio: t.service_type,
        problema: t.problem ? String(t.problem).slice(0, 160) : null, diagnostico: t.diagnosis ? String(t.diagnosis).slice(0, 160) : null,
        cotizado: t.quoted_price == null ? null : usd(t.quoted_price), precio_final: t.final_price == null ? null : usd(t.final_price),
        abonado: usd(t.amount_paid), tracking_pieza: t.tracking_number || null, pieza_llego: t.ship_tag === 'Delivered',
        recibido: diaDe(t.created_at), entregado: diaDe(t.delivered_at), asignado_a: t.assigned_to || null,
      }));
    return { cantidad: lista.length, reparaciones: lista };
  },

  async buscar_ordenes(ctx, a) {
    const { orders = [] } = await get(ctx, '/orders');
    const lista = orders
      .filter((o) => !a.estado || o.ship_status === a.estado)
      .filter((o) => tiene(a.texto, o.customer_name, o.email, o.phone, o.tracking_number, o.serie, (o.items || []).map((i) => i.name).join(' ')))
      .sort((x, y) => (x.created_at < y.created_at ? 1 : -1))
      .slice(0, 25)
      .map((o) => ({
        id: o.id, cliente: o.customer_name, correo: o.email, telefono: o.phone, origen: o.origen === 'fb_marketplace' ? 'FB Marketplace' : 'web',
        total: usd(o.total), estado_envio: o.ship_status, tracking: o.tracking_number || null, paqueteria: o.carrier || null,
        fecha: diaDe(o.created_at), articulos: (o.items || []).map((i) => `${i.qty || 1}× ${i.name || i.description}`).join(', '),
        direccion: o.address || null, serie: o.serie || null,
      }));
    return { cantidad: lista.length, ordenes: lista };
  },

  async buscar_citas(ctx, a) {
    const { citas = [] } = await get(ctx, '/api/appointments');
    const desde = a.desde || (a.texto ? '0000-00-00' : hoy());
    const hasta = a.hasta || '9999-12-31';
    const lista = citas
      .map((c) => ({ ...c, fecha: String(c.fecha).slice(0, 10) }))
      .filter((c) => c.fecha >= desde && c.fecha <= hasta && (!a.estado || c.estado === a.estado))
      .filter((c) => tiene(a.texto, c.nombre, c.telefono, c.correo, c.servicio))
      .sort((x, y) => (`${x.fecha} ${x.hora}` < `${y.fecha} ${y.hora}` ? -1 : 1))
      .slice(0, 30)
      .map((c) => ({ id: c.id, fecha: c.fecha, hora: String(c.hora).slice(0, 5), nombre: c.nombre, telefono: c.telefono, correo: c.correo, servicio: c.servicio, estado: c.estado, origen: c.origen }));
    return { cantidad: lista.length, citas: lista };
  },

  async buscar_inventario(ctx, a) {
    const { items = [] } = await get(ctx, '/inventory');
    const lista = items
      .filter((i) => (a.solo_agotados ? (Number(i.stock) || 0) <= 0 : true))
      .filter((i) => tiene(a.texto, i.name, i.sku, i.category))
      .slice(0, 40)
      .map((i) => ({ id: i.id, nombre: i.name, sku: i.sku, categoria: i.category, stock: Number(i.stock) || 0, minimo: Number(i.min_stock) || 0, precio: usd(i.price), costo: usd(i.cost) }));
    return { cantidad: lista.length, productos: lista };
  },

  async buscar_facturas(ctx, a) {
    const { invoices = [] } = await get(ctx, '/invoices');
    const lista = invoices
      .filter((f) => tiene(a.texto, f.invoice_number, f.buyer_name, f.buyer_email, f.buyer_phone))
      .slice(0, 25)
      .map((f) => ({ id: f.id, numero: f.invoice_number, cliente: f.buyer_name, correo: f.buyer_email, total: usd(f.total), fecha: f.sale_date || diaDe(f.created_at), venta_id: f.sale_id, reparacion_id: f.repair_id, orden_id: f.order_id }));
    return { cantidad: lista.length, facturas: lista };
  },

  async buscar_clientes(ctx, a) {
    const { customers = [] } = await get(ctx, '/customers');
    const lista = customers.filter((c) => tiene(a.texto, c.name, c.email, c.phone)).slice(0, 20)
      .map((c) => ({ nombre: c.name, correo: c.email, telefono: c.phone, direccion: c.address || null, facturas: c.facturas, total_comprado: usd(c.total), ultima_compra: c.ultima ? diaDe(c.ultima) : null }));
    return { cantidad: lista.length, clientes: lista };
  },

  async ver_gastos(ctx, a) {
    const { desde, hasta } = rango(a);
    const { expenses = [] } = await get(ctx, '/expenses');
    const lista = expenses.map((e) => ({ id: e.id, dia: diaDe(e.created_at), descripcion: e.description, categoria: e.category, monto: usd(e.amount) }))
      .filter((e) => e.dia >= desde && e.dia <= hasta).sort((x, y) => (x.dia < y.dia ? 1 : -1));
    return { desde, hasta, total: usd(lista.reduce((x, e) => x + e.monto, 0)), gastos: lista.slice(0, 40) };
  },

  async ver_tareas(ctx, a) {
    const { tasks = [] } = await get(ctx, '/tasks');
    const lista = tasks.filter((t) => !a.estado || t.status === a.estado).slice(0, 40)
      .map((t) => ({ id: t.id, titulo: t.title, detalle: t.description ? String(t.description).slice(0, 160) : null, estado: t.status, vence: t.due_date ? String(t.due_date).slice(0, 10) : null, asignada_a: t.assignee_username || null }));
    return { cantidad: lista.length, tareas: lista };
  },

  async ver_equipo(ctx) {
    const [u, t] = await Promise.all([get(ctx, '/users').catch(() => ({})), get(ctx, '/time').catch(() => ({}))]);
    const h = hoy();
    const entradas = (t.recent || []).filter((e) => diaDe(e.clock_in) === h);
    return {
      trabajadores: (u.users || []).map((x) => ({ id: x.id, usuario: x.username, rol: x.role, activo: x.active !== false })),
      fichados_ahora: (t.open || []).map((e) => e.username),
      asistencia_hoy: entradas.map((e) => ({ usuario: e.username, entrada: e.clock_in, salida: e.clock_out || null })),
    };
  },

  async ver_en_vivo(ctx) {
    const d = await get(ctx, '/vivo');
    return {
      personas_ahora: (d.ahora || []).length,
      ahora: (d.ahora || []).slice(0, 10).map((p) => ({ pagina: p.pagina?.titulo || p.pagina?.path, lugar: p.lugar?.estado || p.lugar?.nombre || p.lugar?.pais || null, aparato: p.aparato, carrito: p.carrito?.n || 0, pagando: !!p.pagando })),
      hoy: d.hoy ? { sesiones: d.hoy.sesiones, visitantes: d.hoy.visitantes, agregaron_al_carrito: d.hoy.carrito, fueron_a_pagar: d.hoy.pagando, compraron: d.hoy.compraron } : null,
    };
  },
};

// ---------------------------------------------------------------------------
// Definiciones para el modelo (formato de funciones de OpenAI).
// ---------------------------------------------------------------------------
const S = (d) => ({ type: 'string', description: d });
const N = (d) => ({ type: 'number', description: d });
const I = (d) => ({ type: 'integer', description: d });
const B = (d) => ({ type: 'boolean', description: d });
const E = (vals, d) => ({ type: 'string', enum: vals, description: d });
const fn = (name, description, properties = {}, required = []) => ({ type: 'function', function: { name, description, parameters: { type: 'object', properties, required } } });
const FECHA = 'YYYY-MM-DD (hora de Hoover)';
const EMPEZAR = B('true SOLO si el dueño ya pidió hacerlo directo ("hazlo", "créala", "ponle", "márcala", "hazlo por mí") con todos los datos: se hace al momento. Si no, false: el panel muestra "Hazlo por mí" / "Enséñame".');
const ITEMS_VENTA = {
  type: 'array', description: 'Líneas: con item_id (producto del inventario, el precio es opcional) o con name + price (concepto libre: un servicio, una reparación).',
  items: { type: 'object', properties: { item_id: I('id del producto (de buscar_inventario)'), name: S('concepto libre'), qty: I('cantidad (1 si no dice)'), price: N('precio de UNA unidad en dólares') }, required: ['qty'] },
};

const DEF_LEER = [
  fn('resumen_negocio', 'Números del negocio en un período: ventas totales, por tipo, ganancia, gastos, mejor día y ventas por día. Para "¿cuánto vendí…?", "¿cuánto gané…?".', { desde: S(FECHA + '; si falta, hace 30 días'), hasta: S(FECHA + '; si falta, hoy') }),
  fn('buscar_ventas', 'Lista de ventas (reparaciones entregadas, mostrador, web, FB) de un período, con filtro de texto (cliente, artículo, factura).', { desde: S(FECHA), hasta: S(FECHA), texto: S('palabras a buscar') }),
  fn('buscar_reparaciones', 'Reparaciones (tickets REP-1xxx) con su estado, cliente, equipo, precios, abono y pieza. Por defecto solo las que siguen en el taller.', { texto: S('cliente, teléfono, equipo, REP-…'), estado: E(['recibido', 'diagnostico', 'reparacion', 'listo', 'entregado'], 'filtrar por estado'), incluir_entregadas: B('incluir las ya entregadas') }),
  fn('buscar_ordenes', 'Pedidos de envío (web y FB Marketplace) con estado (pendiente = por enviar, enviado, entregado), tracking y cliente.', { texto: S('cliente, correo, artículo, tracking'), estado: E(['pendiente', 'enviado', 'entregado'], 'estado de envío') }),
  fn('buscar_citas', 'Citas del taller. Por defecto de hoy en adelante.', { desde: S(FECHA), hasta: S(FECHA), texto: S('nombre, teléfono, servicio'), estado: E(['pendiente', 'confirmada', 'atendida', 'cancelada'], 'estado') }),
  fn('buscar_inventario', 'Productos del inventario con stock, precio, costo y mínimo.', { texto: S('nombre, sku o categoría'), solo_agotados: B('solo los que no tienen stock') }),
  fn('buscar_facturas', 'Facturas (Bill of Sale) por número o cliente.', { texto: S('número EST-…, cliente, correo') }),
  fn('buscar_clientes', 'Clientes (de las facturas): contacto, cuántas compras y total comprado.', { texto: S('nombre, correo o teléfono') }, ['texto']),
  fn('ver_gastos', 'Gastos registrados en un período.', { desde: S(FECHA), hasta: S(FECHA) }),
  fn('ver_tareas', 'Tareas del equipo.', { estado: E(['pending', 'in_progress', 'done'], 'pending = pendiente, in_progress = en curso, done = hecha') }),
  fn('ver_equipo', 'Trabajadores (usuarios del panel) y quién marcó entrada hoy.'),
  fn('ver_en_vivo', 'Personas en la página web ahora mismo y lo de hoy.'),
];

const DEF_HACER = [
  fn('crear_reparacion', 'Prepara una reparación nueva (ticket).', {
    customer_name: S('nombre del cliente'), customer_phone: S('teléfono'), customer_email: S('correo'),
    device_type: E(['telefono', 'tablet', 'laptop'], 'tipo de equipo'), device_brand: S('marca'), device_model: S('modelo'), device_serial: S('serie/IMEI'),
    service_type: E(['revision', 'reparacion', 'mantenimiento'], 'servicio'), problem: S('qué le pasa'), quoted_price: N('precio cotizado'), amount_paid: N('lo que ya abonó'),
    empezar: EMPEZAR,
  }, ['customer_name']),
  fn('actualizar_reparacion', 'Prepara cambios a una reparación existente: estado (recibido → diagnostico → reparacion → listo → entregado), diagnóstico, precios, abono, tracking de la pieza, contacto. Al pasar a "listo" el cliente recibe solo su correo de "lista para recoger".', {
    id: I('id de la reparación (de buscar_reparaciones; REP-1023 → id 23)'), status: E(['recibido', 'diagnostico', 'reparacion', 'listo', 'entregado'], 'estado nuevo'),
    diagnosis: S('diagnóstico'), problem: S('problema'), quoted_price: N('precio cotizado'), final_price: N('precio final'), amount_paid: N('total abonado (no lo que se suma: el total)'),
    tracking_number: S('número de rastreo de la pieza'), carrier: E(['usps', 'ups', 'fedex', 'dhl'], 'paquetería'), customer_email: S('correo'), customer_phone: S('teléfono'),
    empezar: EMPEZAR,
  }, ['id']),
  fn('crear_venta', 'Prepara una venta de mostrador (descuenta stock de los productos del inventario).', { items: ITEMS_VENTA, payment_method: E(['efectivo', 'tarjeta', 'transferencia', 'otro'], 'cómo pagó'), note: S('nota'), empezar: EMPEZAR }, ['items']),
  fn('crear_cita', 'Prepara una cita nueva.', { nombre: S('cliente'), telefono: S('teléfono'), correo: S('correo'), servicio: S('qué servicio'), fecha: S(FECHA), hora: S('HH:MM 24 h'), empezar: EMPEZAR }, ['nombre', 'telefono', 'servicio', 'fecha', 'hora']),
  fn('actualizar_cita', 'Prepara cambios a una cita: confirmarla, marcarla atendida, cancelarla o moverla.', { id: I('id de la cita (de buscar_citas)'), estado: E(['pendiente', 'confirmada', 'atendida', 'cancelada'], 'estado'), fecha: S(FECHA), hora: S('HH:MM 24 h'), nombre: S('nombre'), telefono: S('teléfono'), correo: S('correo'), servicio: S('servicio'), empezar: EMPEZAR }, ['id']),
  fn('actualizar_orden', 'Prepara cambios a un pedido de envío: ponerle tracking (pasa a "enviado" y le llega su correo al cliente), marcarlo entregado, o anotar la serie del equipo / si va con firma.', { id: I('id del pedido (de buscar_ordenes)'), tracking_number: S('número de rastreo'), carrier: E(['usps', 'ups', 'fedex', 'dhl'], 'paquetería'), ship_status: E(['pendiente', 'enviado', 'entregado'], 'estado de envío'), serie: S('número de serie del equipo enviado'), con_firma: B('el envío pide firma'), empezar: EMPEZAR }, ['id']),
  fn('crear_orden_fb', 'Prepara un pedido de FB Marketplace para enviar.', { customer_name: S('cliente'), address: S('dirección de envío completa'), email: S('correo'), phone: S('teléfono'), items: { type: 'array', items: { type: 'object', properties: { name: S('artículo'), qty: I('cantidad'), price: N('precio') }, required: ['name', 'qty', 'price'] } }, costo: N('lo que le costó al dueño la mercancía'), empezar: EMPEZAR }, ['customer_name', 'address', 'items']),
  fn('crear_factura', 'Prepara una factura (Bill of Sale). Por defecto también registra su venta (aparece en Ventas y descuenta stock).', {
    buyer_name: S('cliente'), buyer_phone: S('teléfono'), buyer_email: S('correo'), buyer_address: S('dirección'),
    items: { type: 'array', items: { type: 'object', properties: { description: S('qué se vende'), item_id: I('id del producto del inventario, si es de ahí'), qty: I('cantidad'), price: N('precio por unidad') }, required: ['description', 'qty', 'price'] } },
    tax_rate: N('impuesto en % (por ejemplo 9.5); 0 si no lleva'), payment_method: E(['efectivo', 'tarjeta', 'transferencia', 'otro'], 'pago (Zelle = transferencia)'), notes: S('notas'),
    registrar_venta: B('true (por defecto) para que cuente como venta'), repair_id: I('si es la factura de una reparación'), empezar: EMPEZAR,
  }, ['buyer_name', 'items']),
  fn('enviar_correo', 'Prepara el envío de un correo al cliente: la factura de un pedido, la factura de una reparación (con su PDF) o el link de seguimiento de la pieza de una reparación.', { tipo: E(['factura_pedido', 'factura_reparacion', 'seguimiento_reparacion'], 'qué correo'), id: I('id del pedido o de la reparación'), empezar: EMPEZAR }, ['tipo', 'id']),
  fn('crear_producto', 'Prepara un producto nuevo en el inventario.', { name: S('nombre'), sku: S('sku'), category: S('categoría'), price: N('precio de venta'), cost: N('costo'), stock: I('unidades iniciales'), min_stock: I('mínimo antes de avisar'), description: S('descripción'), empezar: EMPEZAR }, ['name']),
  fn('actualizar_producto', 'Prepara cambios a un producto (precio, costo, nombre, mínimo, categoría).', { id: I('id del producto'), name: S('nombre'), sku: S('sku'), category: S('categoría'), price: N('precio'), cost: N('costo'), min_stock: I('mínimo'), empezar: EMPEZAR }, ['id']),
  fn('ajustar_stock', 'Prepara un ajuste de stock: suma (llegaron unidades) o resta (se dañó, se perdió).', { id: I('id del producto'), delta: I('cuántas unidades: positivo suma, negativo resta'), reason: S('motivo corto'), note: S('nota'), empezar: EMPEZAR }, ['id', 'delta']),
  fn('registrar_gasto', 'Prepara un gasto del negocio.', { description: S('en qué'), amount: N('monto en dólares'), category: S('categoría (renta, piezas, envíos, publicidad…)'), empezar: EMPEZAR }, ['description', 'amount']),
  fn('crear_tarea', 'Prepara una tarea para el equipo.', { title: S('título'), description: S('detalle'), assigned_to: I('id del trabajador (de ver_equipo)'), due_date: S(FECHA), empezar: EMPEZAR }, ['title']),
  fn('actualizar_tarea', 'Prepara cambios a una tarea (marcarla hecha, empezarla, reabrirla, cambiar título o fecha).', { id: I('id de la tarea'), status: E(['pending', 'in_progress', 'done'], 'estado'), title: S('título'), description: S('detalle'), due_date: S(FECHA), assigned_to: I('id del trabajador'), empezar: EMPEZAR }, ['id']),
  fn('borrar', 'Prepara borrar UNA cosa. Siempre lo confirma el dueño con su toque.', { tipo: E(['reparacion', 'cita', 'venta', 'gasto', 'producto', 'factura', 'tarea'], 'qué'), id: I('su id') }, ['tipo', 'id']),
  fn('api_panel', 'Para algo del panel que ninguna otra herramienta cubre: una llamada a la API del panel. Úsala solo si conoces la ruta y los campos.', { metodo: E(['POST', 'PATCH', 'PUT', 'DELETE'], 'método'), ruta: S('ruta bajo /x/s, por ejemplo /settings/dropoffs'), cuerpo: { type: 'object', description: 'cuerpo JSON' }, resumen: S('qué hace, en una línea para el dueño'), empezar: EMPEZAR }, ['metodo', 'ruta', 'resumen']),
];

const DEF_UI = [
  fn('ir_a', 'Lleva al dueño a una página del panel (la burbuja vuela, toca el menú y la abre). Para "llévame a…", "ábreme…", "¿dónde veo…?".', { ruta: E(['/', '/en-vivo', '/reparaciones', '/citas', '/ventas', '/ordenes', '/inventario', '/facturas', '/clientes', '/tareas', '/equipo', '/trabajadores', '/ajustes'], 'la página'), detalle: S('opcional: ?fecha=YYYY-MM-DD en Citas/Ventas, ?ver=ID en Facturas') }, ['ruta']),
  fn('tour', 'Recorrido por el panel, página por página, diciendo para qué sirve cada una. Para "hazme un tour", "enséñame el panel", "¿cómo funciona?".', { empezar: EMPEZAR }),
];

const HERRAMIENTAS = [...DEF_LEER, ...DEF_HACER, ...DEF_UI];
const NOMBRES_HACER = new Set(DEF_HACER.map((d) => d.function.name));

module.exports = { LEER, HERRAMIENTAS, NOMBRES_HACER, repNum, todasLasVentas };

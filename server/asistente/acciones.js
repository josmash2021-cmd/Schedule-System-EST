// Acciones del asistente: lo que el modelo PREPARA con una herramienta de
// "hacer" se guarda como acción y solo se ejecuta cuando el dueño toca
// "Hazlo por mí" (o cuando pidió hacerlo directo). Cada acción sabe:
// - resumen: una línea para el dueño ("Venta de $200: Pantalla iPhone 12").
// - ensenar: a qué página ir y qué tocar para hacerlo él mismo ("Enséñame").
// - ejecutar: la llamada a la API del panel (./panel.js) y dónde mostrar el
//   resultado (la burbuja vuela ahí y lo marca: data-ab="rep-23").
const { llamar, get, hoy, horaAhora } = require('./panel');
const { repNum } = require('./herramientas');

const usdF = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const dinero = (n) => usdF.format(Number(n) || 0);
const limpio = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => v !== undefined && v !== null && v !== '' && k !== 'empezar'));
const ESTADO_REP = { recibido: 'Recibido', diagnostico: 'Diagnóstico', reparacion: 'Reparando', listo: 'Listo', entregado: 'Entregado' };
const ESTADO_TAREA = { pending: 'pendiente', in_progress: 'en curso', done: 'hecha' };
const NUEVO = '.ph-act .btn-primary';

/** De la llamada del modelo a una acción con su resumen y su "Enséñame". Devuelve { error } si falta algo. */
function preparar(nombre, a) {
  const d = limpio(a);
  switch (nombre) {
    case 'crear_reparacion': {
      const equipo = [d.device_brand, d.device_model].filter(Boolean).join(' ') || 'equipo';
      return {
        tipo: nombre, datos: d,
        resumen: `Reparación nueva: ${equipo} de ${d.customer_name}${d.quoted_price ? ` · cotizado ${dinero(d.quoted_price)}` : ''}${d.amount_paid ? ` · abonó ${dinero(d.amount_paid)}` : ''}`,
        ensenar: { ruta: '/reparaciones', sel: NUEVO, texto: `Toca "+ Nueva reparación", escribe el cliente y el equipo (${equipo}) y guarda.` },
      };
    }
    case 'actualizar_reparacion': {
      if (!d.id) return { error: 'Falta el id de la reparación.' };
      const partes = [];
      if (d.status) partes.push(`pasa a ${ESTADO_REP[d.status] || d.status}`);
      if (d.final_price != null) partes.push(`precio final ${dinero(d.final_price)}`);
      if (d.quoted_price != null) partes.push(`cotizado ${dinero(d.quoted_price)}`);
      if (d.amount_paid != null) partes.push(`abonado ${dinero(d.amount_paid)}`);
      if (d.tracking_number) partes.push(`tracking de la pieza ${d.tracking_number}`);
      if (d.diagnosis) partes.push('diagnóstico');
      if (d.customer_email || d.customer_phone) partes.push('contacto');
      if (!partes.length && !d.problem && !d.carrier) return { error: 'No dijiste qué cambiar (status, precios, abono, diagnóstico, tracking o contacto).' };
      return {
        tipo: nombre, datos: d,
        resumen: `${repNum(d.id)}: ${partes.join(', ') || 'cambios'}`,
        ensenar: { ruta: '/reparaciones', sel: `[data-ab="rep-${d.id}"]`, texto: `Abre ${repNum(d.id)} y cambia ${partes.join(', ') || 'lo que necesitas'}.` },
      };
    }
    case 'crear_venta': {
      const items = (Array.isArray(a.items) ? a.items : []).map((i) => limpio({ item_id: i.item_id, name: i.name, qty: Number(i.qty) || 1, price: i.price }));
      if (!items.length) return { error: 'Falta qué se vendió.' };
      const total = items.reduce((x, i) => x + (Number(i.price) || 0) * i.qty, 0);
      const que = items.map((i) => `${i.qty > 1 ? i.qty + '× ' : ''}${i.name || 'producto #' + i.item_id}`).join(', ');
      return {
        tipo: nombre, datos: { items, payment_method: d.payment_method, note: d.note },
        resumen: `Venta${total ? ` de ${dinero(total)}` : ''}: ${que}${d.payment_method ? ` · ${d.payment_method}` : ''}`,
        ensenar: { ruta: '/ventas', sel: NUEVO, texto: 'Toca "+ Nueva venta", elige el producto (o escribe el concepto), pon el precio y guarda.' },
      };
    }
    case 'crear_cita':
      return {
        tipo: nombre, datos: d,
        resumen: `Cita: ${d.nombre} · ${d.servicio} · ${d.fecha} a las ${d.hora}`,
        ensenar: { ruta: '/citas', sel: NUEVO, texto: `Toca "+ Nueva cita" y pon ${d.nombre}, el ${d.fecha} a las ${d.hora}.` },
      };
    case 'actualizar_cita': {
      if (!d.id) return { error: 'Falta el id de la cita.' };
      const partes = [];
      if (d.estado) partes.push(d.estado === 'cancelada' ? 'cancelarla' : d.estado === 'atendida' ? 'marcarla atendida' : d.estado === 'confirmada' ? 'confirmarla' : 'dejarla pendiente');
      if (d.fecha || d.hora) partes.push(`moverla al ${d.fecha || 'mismo día'}${d.hora ? ` a las ${d.hora}` : ''}`);
      if (d.nombre || d.telefono || d.servicio || d.correo) partes.push('cambiar sus datos');
      if (!partes.length) return { error: 'No dijiste qué cambiar de la cita (estado, fecha, hora o datos).' };
      return {
        tipo: nombre, datos: d,
        resumen: `Cita #${d.id}: ${partes.join(', ') || 'cambios'}`,
        ensenar: { ruta: '/citas', sel: `[data-ab="cita-${d.id}"]`, texto: `Toca la cita para ${partes.join(' y ') || 'cambiarla'}.` },
      };
    }
    case 'actualizar_orden': {
      if (!d.id) return { error: 'Falta el id del pedido.' };
      // Con tracking el pedido ya pasa solo a "enviado".
      if (d.tracking_number && d.ship_status === 'enviado') delete d.ship_status;
      const partes = [];
      if (d.tracking_number) partes.push(`tracking ${d.tracking_number}${d.carrier ? ` (${d.carrier.toUpperCase()})` : ''} → enviado, con su correo al cliente`);
      if (d.ship_status) partes.push(`marcar ${d.ship_status}`);
      if (d.serie) partes.push(`serie ${d.serie}`);
      if (d.con_firma != null) partes.push(d.con_firma ? 'con firma' : 'sin firma');
      if (!partes.length) return { error: 'No dijiste qué cambiar del pedido: tracking_number (+ carrier), ship_status, serie o con_firma.' };
      return {
        tipo: nombre, datos: d,
        resumen: `Pedido #${d.id}: ${partes.join(', ') || 'cambios'}`,
        ensenar: { ruta: '/ordenes', sel: `[data-ab="orden-${d.id}"]`, texto: d.tracking_number ? 'Pega el número de rastreo en la tarjeta del pedido y toca "Enviar".' : 'Toca el pedido para abrirlo y hacer el cambio.' },
      };
    }
    case 'crear_orden_fb': {
      const items = (Array.isArray(a.items) ? a.items : []).map((i) => ({ name: String(i.name || '').trim(), qty: Number(i.qty) || 1, price: Number(i.price) || 0 }));
      if (!items.length) return { error: 'Faltan los artículos del pedido.' };
      const total = items.reduce((x, i) => x + i.price * i.qty, 0);
      return {
        tipo: nombre, datos: { ...d, items },
        resumen: `Pedido de FB Marketplace: ${d.customer_name} · ${dinero(total)} · ${items.map((i) => i.name).join(', ')}`,
        ensenar: { ruta: '/ordenes', sel: NUEVO, texto: 'Toca "+ Nueva orden", llena el cliente, la dirección y los artículos, y guarda.' },
      };
    }
    case 'crear_factura': {
      const items = (Array.isArray(a.items) ? a.items : []).map((i) => limpio({ description: i.description, item_id: i.item_id, qty: Number(i.qty) || 1, price: Number(i.price) || 0 }));
      if (!items.length) return { error: 'Falta qué va en la factura.' };
      const sub = items.reduce((x, i) => x + i.price * i.qty, 0);
      const rate = Number(d.tax_rate) || 0;
      const total = Math.round((sub + Math.round(sub * rate) / 100) * 100) / 100;
      return {
        tipo: nombre, datos: { ...d, items },
        resumen: `Factura para ${d.buyer_name}: ${dinero(total)}${rate ? ` (con ${rate}% de impuesto)` : ''}${d.registrar_venta === false ? ' · sin venta' : ' · cuenta como venta'}`,
        ensenar: { ruta: '/facturas', sel: NUEVO, texto: 'Toca "+ Nueva factura", llena el cliente y los artículos, y guarda.' },
      };
    }
    case 'enviar_correo': {
      const que = { factura_pedido: `la factura del pedido #${d.id}`, factura_reparacion: `la factura de ${repNum(d.id)}`, seguimiento_reparacion: `el link de seguimiento de la pieza de ${repNum(d.id)}` }[d.tipo];
      if (!que) return { error: 'No sé qué correo mandar.' };
      const enRep = d.tipo !== 'factura_pedido';
      return {
        tipo: nombre, datos: d,
        resumen: `Mandar por correo ${que}`,
        ensenar: { ruta: enRep ? '/reparaciones' : '/ordenes', sel: enRep ? `[data-ab="rep-${d.id}"]` : `[data-ab="orden-${d.id}"]`, texto: 'Ábrelo y toca el botón de correo (✉).' },
      };
    }
    case 'crear_producto':
      return {
        tipo: nombre, datos: d,
        resumen: `Producto nuevo: ${d.name}${d.price != null ? ` · ${dinero(d.price)}` : ''}${d.stock ? ` · ${d.stock} en stock` : ''}`,
        ensenar: { ruta: '/inventario', sel: NUEVO, texto: 'Toca "+ Nuevo producto", pon el nombre, el precio y cuántos hay, y guarda.' },
      };
    case 'actualizar_producto': {
      if (!d.id) return { error: 'Falta el id del producto.' };
      const partes = [];
      if (d.price != null) partes.push(`precio ${dinero(d.price)}`);
      if (d.cost != null) partes.push(`costo ${dinero(d.cost)}`);
      if (d.name) partes.push(`nombre "${d.name}"`);
      if (d.min_stock != null) partes.push(`mínimo ${d.min_stock}`);
      if (!partes.length && !d.sku && !d.category) return { error: 'No dijiste qué cambiar del producto.' };
      return {
        tipo: nombre, datos: d,
        resumen: `Producto #${d.id}: ${partes.join(', ') || 'cambios'}`,
        ensenar: { ruta: '/inventario', sel: `[data-ab="inv-${d.id}"]`, texto: 'Toca el producto para abrirlo y cambia lo que necesitas.' },
      };
    }
    case 'ajustar_stock': {
      const n = Number(d.delta);
      if (!d.id || !Number.isInteger(n) || !n) return { error: 'Faltan el producto o cuántas unidades.' };
      return {
        tipo: nombre, datos: d,
        resumen: `Producto #${d.id}: ${n > 0 ? '+' : '−'}${Math.abs(n)} en stock${d.reason ? ` (${d.reason})` : ''}`,
        ensenar: { ruta: '/inventario', sel: `[data-ab="inv-${d.id}"]`, texto: `Usa el ${n > 0 ? '+' : '−'} de la tarjeta del producto ${Math.abs(n)} ${Math.abs(n) === 1 ? 'vez' : 'veces'}.` },
      };
    }
    case 'registrar_gasto':
      return {
        tipo: nombre, datos: d,
        resumen: `Gasto: ${d.description} · ${dinero(d.amount)}${d.category ? ` · ${d.category}` : ''}`,
        ensenar: { ruta: '/ventas', sel: NUEVO, texto: 'En Ventas, pestaña Gastos, toca "+ Nuevo gasto", pon en qué y cuánto, y guarda.' },
      };
    case 'crear_tarea':
      return {
        tipo: nombre, datos: d,
        resumen: `Tarea nueva: ${d.title}${d.due_date ? ` · para el ${d.due_date}` : ''}`,
        ensenar: { ruta: '/tareas', sel: NUEVO, texto: 'Toca "+ Nueva tarea", escribe el título, a quién y para cuándo, y guarda.' },
      };
    case 'actualizar_tarea': {
      if (!d.id) return { error: 'Falta el id de la tarea.' };
      if (!d.status && !d.title && !d.description && !d.due_date && !d.assigned_to) return { error: 'No dijiste qué cambiar de la tarea.' };
      return {
        tipo: nombre, datos: d,
        resumen: `Tarea #${d.id}: ${d.status ? `marcarla ${ESTADO_TAREA[d.status] || d.status}` : 'cambios'}`,
        ensenar: { ruta: '/tareas', sel: `[data-ab="tarea-${d.id}"]`, texto: d.status === 'done' ? 'Toca el círculo de la tarea para marcarla hecha.' : 'Toca la tarea para abrirla y cambiarla.' },
      };
    }
    case 'borrar': {
      const nom = { reparacion: repNum(d.id), cita: `la cita #${d.id}`, venta: `la venta #${d.id}`, gasto: `el gasto #${d.id}`, producto: `el producto #${d.id}`, factura: `la factura #${d.id}`, tarea: `la tarea #${d.id}` }[d.tipo];
      if (!nom || !d.id) return { error: 'No sé qué borrar.' };
      return { tipo: nombre, datos: d, peligro: true, resumen: `Borrar ${nom} (no se puede deshacer)`, ensenar: null };
    }
    case 'api_panel': {
      const ruta = String(d.ruta || '');
      if (!/^\/[a-z0-9/_\-?=&.]+$/i.test(ruta) || /^\/(auth|users)(\/|$)/.test(ruta)) return { error: 'Esa ruta no la puedo usar.' };
      // Siempre con el toque del dueño (nunca al momento): es la herramienta más abierta.
      return { tipo: nombre, datos: { metodo: d.metodo, ruta, cuerpo: a.cuerpo || null }, peligro: true, resumen: String(d.resumen || `${d.metodo} ${ruta}`).slice(0, 160), ensenar: null };
    }
    default:
      return { error: 'No conozco esa acción.' };
  }
}

/** Ejecuta UNA acción con la API del panel. Devuelve { ok, texto, mostrar } o lanza el error del panel. */
async function ejecutar(ctx, acc) {
  const d = acc.datos || {};
  switch (acc.tipo) {
    case 'crear_reparacion': {
      const { ticket } = await llamar(ctx, 'POST', '/repairs', limpio(d));
      return { texto: `${repNum(ticket.id)} creada`, mostrar: { ruta: '/reparaciones', sel: `[data-ab="rep-${ticket.id}"]` } };
    }
    case 'actualizar_reparacion': {
      const { id, ...resto } = d;
      const { ticket } = await llamar(ctx, 'PATCH', `/repairs/${id}`, resto);
      const de = ticket && ticket.customer_name ? ` de ${ticket.customer_name}` : '';
      const estado = d.status ? { recibido: 'recibida', diagnostico: 'en diagnóstico', reparacion: 'en reparación', listo: 'lista', entregado: 'entregada' }[d.status] : 'actualizada';
      return { texto: `${repNum(id)}${de} ${estado}`, mostrar: { ruta: '/reparaciones', sel: `[data-ab="rep-${id}"]` } };
    }
    case 'crear_venta': {
      const { sale } = await llamar(ctx, 'POST', '/sales', limpio(d));
      return { texto: `Venta de ${dinero(sale.total)} registrada`, mostrar: { ruta: `/ventas?fecha=${hoy()}`, sel: `[data-ab="venta-v${sale.id}"]` } };
    }
    case 'crear_cita': {
      const { cita } = await llamar(ctx, 'POST', '/appointments', limpio(d));
      const f = String(cita.fecha).slice(0, 10);
      return { texto: `Cita de ${cita.nombre} apuntada`, mostrar: { ruta: `/citas?fecha=${f}`, sel: `[data-ab="cita-${cita.id}"]` } };
    }
    case 'actualizar_cita': {
      const { id, ...resto } = d;
      const { cita } = await llamar(ctx, 'PATCH', `/api/appointments/${id}`, resto);
      const f = String(cita.fecha).slice(0, 10);
      return { texto: `Cita de ${cita.nombre} actualizada`, mostrar: { ruta: `/citas?fecha=${f}`, sel: `[data-ab="cita-${id}"]` } };
    }
    case 'actualizar_orden': {
      const { id } = d;
      // La API cambia una cosa a la vez: serie/firma, estado o tracking.
      if (d.serie !== undefined || d.con_firma !== undefined) await llamar(ctx, 'PATCH', `/orders/${id}`, limpio({ serie: d.serie, con_firma: d.con_firma }));
      if (d.tracking_number) await llamar(ctx, 'PATCH', `/orders/${id}`, limpio({ tracking_number: d.tracking_number, carrier: d.carrier }));
      if (d.ship_status) await llamar(ctx, 'PATCH', `/orders/${id}`, { ship_status: d.ship_status });
      const { orders = [] } = await get(ctx, '/orders').catch(() => ({}));
      const o = orders.find((x) => Number(x.id) === Number(id));
      const quien = o && o.customer_name ? `de ${o.customer_name}` : `#${id}`;
      const como = d.tracking_number ? 'enviado con su tracking' : d.ship_status === 'entregado' ? 'entregado' : 'actualizado';
      return { texto: `Pedido ${quien} ${como}`, mostrar: { ruta: '/ordenes', sel: `[data-ab="orden-${id}"]` } };
    }
    case 'crear_orden_fb': {
      const r = await llamar(ctx, 'POST', '/orders', limpio(d));
      const id = (r.order && r.order.id) || r.id;
      return { texto: 'Pedido de FB Marketplace creado', mostrar: { ruta: '/ordenes', sel: id ? `[data-ab="orden-${id}"]` : null } };
    }
    case 'crear_factura': {
      // Los datos del vendedor y la garantía salen de la última factura hecha.
      const { invoices = [] } = await get(ctx, '/invoices').catch(() => ({}));
      const ult = invoices.find((f) => f.seller_name) || {};
      const sub = d.items.reduce((x, i) => x + i.price * i.qty, 0);
      const rate = Number(d.tax_rate) || 0;
      const tax = Math.round(sub * rate) / 100;
      const cuerpo = limpio({
        seller_name: ult.seller_name || 'ElectronicST, LLC', seller_address: ult.seller_address, seller_phone: ult.seller_phone, seller_email: ult.seller_email,
        buyer_name: d.buyer_name, buyer_phone: d.buyer_phone, buyer_email: d.buyer_email, buyer_address: d.buyer_address,
        sale_date: hoy(), sale_time: horaAhora(), payment_method: d.payment_method || 'efectivo', tax_rate: rate,
        items: d.items, subtotal: Math.round(sub * 100) / 100, tax_total: tax, total: Math.round((sub + tax) * 100) / 100,
        warranty_text: ult.warranty_text || '90-Day Limited Warranty', terms_text: ult.terms_text, notes: d.notes, repair_id: d.repair_id,
      });
      cuerpo.register_sale = d.registrar_venta !== false && !d.repair_id;
      const { invoice } = await llamar(ctx, 'POST', '/invoices', cuerpo);
      return { texto: `Factura ${invoice.invoice_number || '#' + invoice.id} hecha`, mostrar: { ruta: '/facturas', sel: `[data-ab="fac-${invoice.id}"]` } };
    }
    case 'enviar_correo': {
      const ruta = { factura_pedido: `/orders/${d.id}/send-invoice`, factura_reparacion: `/repairs/${d.id}/send-invoice`, seguimiento_reparacion: `/repairs/${d.id}/send-tracking` }[d.tipo];
      await llamar(ctx, 'POST', ruta, {});
      const enRep = d.tipo !== 'factura_pedido';
      return { texto: 'Correo enviado', mostrar: { ruta: enRep ? '/reparaciones' : '/ordenes', sel: enRep ? `[data-ab="rep-${d.id}"]` : `[data-ab="orden-${d.id}"]` } };
    }
    case 'crear_producto': {
      const r = await llamar(ctx, 'POST', '/inventory', limpio(d));
      const id = (r.item && r.item.id) || r.id;
      return { texto: `${d.name} agregado al inventario`, mostrar: { ruta: '/inventario', sel: id ? `[data-ab="inv-${id}"]` : null } };
    }
    case 'actualizar_producto': {
      const { id, ...resto } = d;
      await llamar(ctx, 'PATCH', `/inventory/${id}`, resto);
      return { texto: 'Producto actualizado', mostrar: { ruta: '/inventario', sel: `[data-ab="inv-${id}"]` } };
    }
    case 'ajustar_stock': {
      const r = await llamar(ctx, 'POST', `/inventory/${d.id}/adjust`, limpio({ delta: Number(d.delta), reason: d.reason, note: d.note }));
      const stock = r.item ? r.item.stock : null;
      return { texto: `Stock ajustado${stock != null ? `: quedan ${stock}` : ''}`, mostrar: { ruta: '/inventario', sel: `[data-ab="inv-${d.id}"]` } };
    }
    case 'registrar_gasto':
      await llamar(ctx, 'POST', '/expenses', limpio(d));
      return { texto: `Gasto de ${dinero(d.amount)} registrado`, mostrar: { ruta: '/ventas', sel: null } };
    case 'crear_tarea': {
      const r = await llamar(ctx, 'POST', '/tasks', limpio(d));
      const id = (r.task && r.task.id) || r.id;
      return { texto: 'Tarea creada', mostrar: { ruta: '/tareas', sel: id ? `[data-ab="tarea-${id}"]` : null } };
    }
    case 'actualizar_tarea': {
      const { id, status, ...resto } = d;
      if (Object.keys(resto).length) await llamar(ctx, 'PATCH', `/tasks/${id}`, resto);
      if (status) await llamar(ctx, 'PATCH', `/tasks/${id}/status`, { status });
      return { texto: 'Tarea actualizada', mostrar: { ruta: '/tareas', sel: `[data-ab="tarea-${id}"]` } };
    }
    case 'borrar': {
      const ruta = { reparacion: `/repairs/${d.id}`, cita: `/api/appointments/${d.id}`, venta: `/sales/${d.id}`, gasto: `/expenses/${d.id}`, producto: `/inventory/${d.id}`, factura: `/invoices/${d.id}`, tarea: `/tasks/${d.id}` }[d.tipo];
      await llamar(ctx, 'DELETE', ruta);
      const pag = { reparacion: '/reparaciones', cita: '/citas', venta: '/ventas', gasto: '/ventas', producto: '/inventario', factura: '/facturas', tarea: '/tareas' }[d.tipo];
      return { texto: 'Borrado', mostrar: { ruta: pag, sel: null } };
    }
    case 'api_panel':
      await llamar(ctx, d.metodo, d.ruta, d.cuerpo);
      return { texto: 'Listo', mostrar: null };
    default:
      throw new Error('No conozco esa acción.');
  }
}

module.exports = { preparar, ejecutar };

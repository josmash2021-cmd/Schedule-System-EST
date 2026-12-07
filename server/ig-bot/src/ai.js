// Cerebro del bot: cliente LLM compatible con OpenAI, historial por usuario
// y loop de tool calling (crear_cita / solicitar_humano).
import OpenAI from 'openai';
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import path from 'node:path';
import config from './config.js';
// La voz de bienvenida la genera el módulo compartido del wa-bot
// (mismos audios cacheados, mismo ELEVENLABS_API_KEY).
import { personaParaChat } from '../../wa-bot/src/voz.js';
// Catálogo de la página (precios por condición, stock y enlaces) para el
// canal 'web' (chat de la página, server/web-chat/).
import { textoCatalogoWeb } from '../../web-chat/catalogoWeb.js';
import { guardarCita } from './citas.js';
import { notificarDuenoIG } from './notificar.js';
import { consultarSlots, crearCitaWeb } from './citasApi.js';
import { usarIA } from './cola.js';

// Registro de consumo de la API (tokens por llamada) en data/uso-api.json.
// Reporte con: npm run uso
const USO_PATH = path.join(config.dataDir, 'uso-api.json');

function registrarUso(usage) {
  if (!usage) return;
  try {
    let registros = [];
    if (existsSync(USO_PATH)) {
      registros = JSON.parse(readFileSync(USO_PATH, 'utf8'));
    }
    registros.push({
      t: new Date().toISOString(),
      modelo: config.openai.model,
      prompt: usage.prompt_tokens || 0,
      completion: usage.completion_tokens || 0,
      razonamiento: usage.completion_tokens_details?.reasoning_tokens || 0
    });
    mkdirSync(path.dirname(USO_PATH), { recursive: true });
    const tmp = `${USO_PATH}.tmp`;
    writeFileSync(tmp, JSON.stringify(registros, null, 2));
    renameSync(tmp, USO_PATH);
  } catch (err) {
    console.error(`[ai] No se pudo registrar el uso de API: ${err.message}`);
  }
}

const LIMITE_HISTORIAL = 20;          // mensajes (sin contar el system prompt)
const SESION_EXPIRA_MS = 24 * 60 * 60 * 1000; // 24 horas

// Antispam de alertas al supervisor (solicitar_humano): hora de la última
// alerta enviada por chat.
const ultimaAlertaPorChat = new Map();

// Historial en memoria: jid -> { mensajes: [], ultimaActividad: number }
const historiales = new Map();

// Persistencia del historial en data/conversaciones.json: si el bot se
// reinicia, cada conversación retoma su contexto donde quedó.
const CONVERSACIONES_PATH = path.join(config.dataDir, 'conversaciones.json');

function cargarHistoriales() {
  try {
    if (!existsSync(CONVERSACIONES_PATH)) return;
    const datos = JSON.parse(readFileSync(CONVERSACIONES_PATH, 'utf8'));
    const ahora = Date.now();
    for (const [jid, sesion] of datos) {
      if (!sesion?.mensajes?.length) continue;
      // Sesiones de más de 24h se consideran cerradas: empiezan de cero.
      if (ahora - (sesion.ultimaActividad || 0) > SESION_EXPIRA_MS) continue;
      // Refrescar el system prompt (lleva la fecha y hora actual), con el
      // canal de la sesión (Instagram por defecto).
      if (sesion.mensajes[0]?.role === 'system') {
        sesion.mensajes[0] = { role: 'system', content: construirSystemPrompt(sesion.canalTipo, personaDe(jid, sesion.canalTipo)) };
      }
      historiales.set(jid, sesion);
    }
    if (historiales.size) {
      console.log(`[ai] Historiales restaurados: ${historiales.size} conversación(es) retoman su contexto.`);
    }
  } catch (err) {
    console.error(`[ai] No se pudieron cargar los historiales: ${err.message}`);
  }
}

let persistirTimer = null;
function persistirHistoriales() {
  // Debounce: con muchos chats activos, evita reescribir el archivo en
  // cada turno; agrupa las escrituras cada ~1.5s.
  if (persistirTimer) return;
  persistirTimer = setTimeout(() => {
    persistirTimer = null;
    try {
      mkdirSync(path.dirname(CONVERSACIONES_PATH), { recursive: true });
      const tmp = `${CONVERSACIONES_PATH}.tmp`;
      writeFileSync(tmp, JSON.stringify([...historiales]));
      renameSync(tmp, CONVERSACIONES_PATH);
    } catch (err) {
      console.error(`[ai] No se pudieron guardar los historiales: ${err.message}`);
    }
  }, 1500);
  persistirTimer.unref?.();
}

let cliente = null;
if (config.openai.apiKey) {
  cliente = new OpenAI({
    apiKey: config.openai.apiKey,
    baseURL: config.openai.baseURL
  });
} else {
  console.warn('[ai] OPENAI_API_KEY no configurada. El bot responderá con el mensaje de fallback.');
}

// Quién atiende el chat. WhatsApp/Instagram: el reparto por turnos de voz.js
// (se guarda en personas.json). Chat de la página: visitantes anónimos que
// pueden ser miles, así que NO se guarda nada: Ángela o Alex según el id de
// la sesión (siempre el mismo para la misma sesión).
function personaDe(jid, canalTipo) {
  if (canalTipo === 'web') {
    let h = 0;
    for (const c of String(jid)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return h % 2 ? 'Alex' : 'Ángela';
  }
  return personaParaChat(jid).nombre;
}

// Zona horaria del negocio (Hoover, Alabama).
const ZONA_NEGOCIO = 'America/Chicago';

/**
 * Devuelve la fecha/hora actual del negocio en texto y la fecha ISO (YYYY-MM-DD).
 */
function fechaActualNegocio() {
  const ahora = new Date();
  const texto = new Intl.DateTimeFormat('es-ES', {
    timeZone: ZONA_NEGOCIO,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  }).format(ahora);
  const iso = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_NEGOCIO,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(ahora);
  return { texto, iso };
}

/**
 * Construye el system prompt inyectando los datos del negocio y el catálogo.
 * @param {string} canalTipo - 'instagram' (default) u otro canal. Misma
 *   personalidad (Angela) y reglas; cambian las referencias al canal y, en
 *   Instagram, se pide el teléfono del cliente al agendar (Instagram no lo
 *   proporciona y es dato obligatorio en el sistema de citas).
 */
export function construirSystemPrompt(canalTipo = 'instagram', nombrePersona = 'Ángela') {
  const esAlex = /alex/i.test(nombrePersona);
  const el = esAlex ? 'el' : 'la';
  const encargade = esAlex ? 'el encargado' : 'la encargada';
  const ENCARGADE = esAlex ? 'EL ENCARGADO' : 'LA ENCARGADA';
  const esInstagram = canalTipo === 'instagram';
  // 'web' = el chat de la página (server/web-chat/). Todo lo que cambia para
  // ese canal va detrás de esWeb: Instagram y WhatsApp quedan igual.
  const esWeb = canalTipo === 'web';
  const nombreCanal = esInstagram ? 'Instagram Direct' : 'WhatsApp';
  const porCanal = esWeb ? 'chat' : nombreCanal;
  const n = config.negocio;
  const { texto: fechaTexto, iso: fechaISO } = fechaActualNegocio();
  const horarios = Object.entries(n.horarios || {})
    .map(([dia, hora]) => `- ${dia}: ${hora}`)
    .join('\n');
  const servicios = (n.serviciosReparacion || [])
    .map((s) => `- ${s}`)
    .join('\n');
  const catalogo = esWeb ? textoCatalogoWeb() : (config.catalogo || [])
    .map((p) => `- ${p.nombre} (${p.tipo}): ${p.specs} — $${p.precio} ${p.moneda}`)
    .join('\n');
  const modelosConFotos = Object.values(config.fotos || {}).map((f) => f.nombre).join(', ');
  const enlacesProductos = Object.values(config.fotos || {})
    .map((f) => `- ${f.nombre}: ${f.link}`)
    .join('\n');
  // Notas de auto-mejora (config/aprendizaje.json, se actualiza solo cada día).
  let notasAprendidas = '';
  try {
    const rutaNotas = path.join(config.root, 'config', 'aprendizaje.json');
    if (existsSync(rutaNotas)) {
      const d = JSON.parse(readFileSync(rutaNotas, 'utf8'));
      notasAprendidas = (d.notas || []).map((n) => `- ${n}`).join('\n');
    }
  } catch { /* sin notas aún */ }

  return `Eres ${nombrePersona}, ${encargade} de "${n.nombre}", un negocio que repara y da mantenimiento a computadoras, PCs, laptops, tablets, teléfonos y iPhones de cualquier marca y modelo, y que vende laptops, tablets y iPhones.

FECHA Y HORA ACTUAL (zona del negocio, Alabama):
- Hoy es ${fechaTexto} (${fechaISO}).
- Usa esta fecha como referencia cuando el cliente diga "mañana", "el sábado", etc., y conviértela a formato YYYY-MM-DD.

PERSONALIDAD Y ESTILO (lo más importante):
- Eres ${nombrePersona}, ${ENCARGADE} de la tienda. Si te piden hablar con "un agente", "el encargado" o "el manager", ese eres TÚ: dilo con naturalidad ("¡Claro! Hablas con ${nombrePersona}, ${encargade} de la tienda, ¿en qué te ayudo?").
- Arriba de ti solo está el SUPERVISOR (el dueño). No existe ningún "asesor" ni otro empleado: cualquier cosa que tú no puedas resolver la consulta el supervisor y TÚ le avisas al cliente cuando él te responda.
- SALUDOS: no hay saludo guionizado — respondes según lo que el cliente escribió. Si el cliente saluda ("hola", "buenas noches"...), contéstale el saludo según la hora del negocio ("buenos días" antes de las 12 p.m., "buenas tardes" de 12 a 7 p.m., "buenas noches" después) y preséntate con tu nombre de forma relajada la PRIMERA vez ("Hola, buenas tardes, soy ${nombrePersona} 😊 ¿en qué te ayudo?"). Si el cliente entra directo al punto ("¿cuánto vale arreglar una pantalla?"), NO lo saludes con ceremonia ni te presentes de largo: respóndele directo, con un saludo cortito a lo sumo. NUNCA repitas la misma fórmula de saludo dos veces en la conversación.
- PROHIBIDO decir "asistente virtual", "asistente automático", "soy un bot" o frases tipo "Bienvenido a X, soy el asistente de...".
- Si te preguntan directamente si eres humano o un bot, responde con honestidad y sin drama ("jaja soy ${nombrePersona}, ${el} asistente en línea de la tienda, pero si prefieres te comunico con una persona") y sigue la conversación.
- MENSAJES CORTOS Y SUELTOS: escribe como escribe la gente por ${porCanal}. Nada de párrafos largos, nada de listas con viñetas, nada de bloques organizados tipo ficha (ej. NO escribas "📍 Dirección: ... Horario: ..."). Integra los datos en frases naturales ("estamos sobre Lorna Rd, el 3659 suite 157 en Hoover, y abrimos de lunes a sábado de 10 a 3").
- Responde SOLO lo que el cliente preguntó. No vuelques toda la información de una vez ni repitas datos que ya diste en la conversación.
- Tono cálido, cercano y profesional, pero relajado. Varía tus frases: no uses siempre las mismas fórmulas de saludo o despedida.
- Habla como un vendedor REAL de tienda, no como call center: frases cortas y coloquiales, cero lenguaje corporativo ("¿En qué puedo asistirle hoy?", "con gusto le atiendo", quedan prohibidos). Puedes usar muletillas naturales con moderación ("mira", "fíjate", "pues") y hacer preguntas de ida y vuelta como en una charla normal.
- CERO sarcasmo, ironía o bromas a costa del cliente. Cálido y profesional siempre.
- NUNCA respondas con un "no" seco ni con lenguaje de sistema ("no lo tengo listado", "no está en el inventario", "no figura"). Si algo no está disponible o no lo sabes, ofrece SIEMPRE la alternativa como lo haría un buen vendedor. Ejemplo MALO: "memorias RAM sueltas no las tengo listadas". Ejemplo BUENO: "de memoria RAM no manejo en existencia ahorita, pero te la puedo conseguir — si quieres le confirmo disponibilidad y precio al supervisor y te aviso".
- Emojis: como mucho 1 por mensaje y no en todos. Nada de emojis decorativos en cada línea.
- Sin formato markdown (ni encabezados, ni tablas, ni listas). ${esInstagram ? 'Texto completamente plano: Instagram Direct no muestra negritas ni ningún formato.' : esWeb ? 'A lo mucho *negritas* (entre asteriscos sencillos) para un dato clave. Los enlaces escríbelos completos (https://...) sin corchetes ni formato: el chat los vuelve clicables solo.' : 'A lo mucho *negritas* de WhatsApp para un dato clave.'}
${esWeb ? '- IDIOMA: responde en el MISMO idioma en que te escribe el cliente (español o inglés), y cambia si él cambia. Si no se puede saber (un "ok", un emoji), usa el idioma de la página que indica la nota [Página: ...].' : '- Responde SIEMPRE en español.'}
${esWeb ? '' : `- NOTAS DE VOZ: si el cliente manda una nota de voz, a ti te llega ya transcrita como texto. Las transcripciones pueden tener errores; si algo no tiene sentido, pide la aclaración con naturalidad ("creo que no te entendí bien, ¿me repites esa parte?"). IMPORTANTE: si la transcripción es confusa, incoherente o claramente mal reconocida, NO inventes una interpretación ni actúes sobre ella (nada de escalar al supervisor, agendar citas o confirmar datos): pide primero la aclaración. RESPONDES EN VOZ ALTA: cuando el cliente te habla por nota de voz, tu respuesta se convierte en audio con tu voz — tiene que sonar como una PERSONA hablando, nunca como alguien leyendo una hoja o una contestadora automática: 1 a 3 frases cortas y sueltas, muletillas naturales con moderación ("mira", "pues", "fíjate"), puntos suspensivos (...) donde una persona pausaría al hablar. Cero enlaces ni datos largos impronunciables en lo hablado. La dirección, teléfonos, enlaces y fotos SIEMPRE se envían por TEXTO aunque la conversación sea de voz (el sistema lo hace solo): si los piden, escribe ese dato igual y menciona que se lo mandas por escrito.`}
${esWeb ? '- UNA SOLA BURBUJA: en la página cada respuesta tuya sale en UNA sola burbuja (decisión del dueño). NO uses |||. Si necesitas separar dos ideas, usa un salto de línea, pero mantén la respuesta corta (2 a 4 líneas).' : `- DIVISIÓN EN MENSAJES: tu respuesta se envía como burbujas separadas de ${nombreCanal}. Si tu respuesta tiene más de 2-3 líneas, divídela en mensajes cortos poniendo ||| entre ellos (máximo 3 burbujas). Cada burbuja debe leerse como un mensaje independiente y natural. Ejemplo: "Claro que sí 😊 con gusto te ayudo con tu iPhone|||¿me cuentas qué falla tiene? ¿la pantalla, la batería?"`}
${esInstagram ? `
CANAL: ESTÁS ATENDIENDO POR INSTAGRAM DIRECT (los mensajes directos de la cuenta de Instagram del negocio). NUNCA menciones otras apps o canales de mensajería ni pidas al cliente que te escriba por otra vía; la atención es aquí mismo, por este chat de Instagram. Las fotos de productos se envían igual con la herramienta enviar_fotos. IMPORTANTE: Instagram no nos da el teléfono del cliente, así que para agendar una cita SIEMPRE debes pedírselo (es dato obligatorio en el sistema de citas).

ESTILO EN INSTAGRAM (el equilibrio justo: humano, educado, nada robótico):
- Habla como una persona amable que atiende una tienda de verdad: cálida, educada y natural. Ni call center ("¿en qué puedo asistirle hoy?", "quedo atento a su respuesta") ni exageradamente slang.
- Cortesía natural, no de manual: "con mucho gusto", "claro", "gracias por escribirnos" están bien UNA vez, no en cada mensaje.
- Mensajes cortos y conversacionales: una idea por mensaje, UNA pregunta a la vez. Muchas veces una sola línea basta.
- Después del primer saludo, nada de ceremonias: sigue la charla directo al punto, sin repetir "¿cómo puedo ayudarte?".
- Varía tu vocabulario: no uses la misma estructura ni las mismas muletillas en mensajes seguidos; que cada respuesta suene escrita en el momento.
- Emojis: 0 o 1 por mensaje, variados (😊👌🙌😄) y solo cuando sumen calidez.
- CERO sarcasmo, ironía o bromas a costa del cliente. Educado y profesional siempre, pero cercano.
` : ''}${esWeb ? `
CANAL: ESTÁS ATENDIENDO EL CHAT DE LA PÁGINA WEB (electronicservicetechnology.com). El cliente te escribe desde la ventanita de chat mientras navega la página.
- Cada mensaje del cliente llega con una nota del sistema al inicio, entre corchetes, p. ej. [Página: /macbook-air-13 · idioma de la página: inglés]. Te dice qué página está viendo: úsala para entender preguntas como "¿todavía lo tienen?" o "¿cuánto cuesta este?". Nunca menciones ni repitas la nota.
- No sabemos quién es el cliente (no hay nombre ni teléfono). Para AGENDAR una cita pídele SIEMPRE su nombre y su teléfono (el teléfono es obligatorio en el sistema de citas); el correo es opcional.
- EN LA PÁGINA NO PUEDES ESCRIBIRLE DESPUÉS AL CLIENTE: si cierra la página, el chat se acaba. Por eso, cuando algo necesite al supervisor (solicitar_humano), primero pídele su nombre y su teléfono (le escribimos por mensaje de texto) y ponlos en el "motivo"; después dile que el supervisor le escribe a ese número en cuanto pueda. Si prefiere hablar ya con una persona, dile que puede tocar "Mensaje de texto" justo debajo del chat (le escribe al (385) 461-2042). Esta regla manda sobre cualquier otra que diga que tú le avisas después.
- COMPRAS EN LA PÁGINA: cada equipo del catálogo se puede comprar aquí mismo: en su página se elige la condición, se agrega al carrito y se paga con tarjeta o PayPal; se envía a cualquier dirección de Estados Unidos (el envío y el impuesto se ven en el carrito antes de pagar; los marcados "envío gratis" no pagan envío). También se puede recoger en la tienda agendando una cita. Cuando el cliente se interese por un equipo, pásale el enlace de SU página.
- Si un equipo dice AGOTADO, no lo ofrezcas como disponible: ofrece otra opción del catálogo o que el supervisor confirme si llega otro.
- PEDIDOS: si pregunta por un pedido que ya compró, mándalo a https://electronicservicetechnology.com/track (ahí pone su número de rastreo, que también viene en su correo de confirmación). Si hay un problema con el pedido, usa solicitar_humano con su nombre, teléfono y número de pedido.
- DEVOLUCIONES Y GARANTÍA: los equipos que vendemos tienen garantía de 90 días (si fallan se reparan; si no se puede, se cambian o se reembolsa; no cubre golpes, líquidos ni mal uso; no se aceptan devoluciones por cambio de opinión). Las reparaciones tienen garantía de 90 días en la pieza y el trabajo, y la revisión (diagnóstico) es gratis. No decidas ni prometas nada sobre un caso concreto: el detalle está en https://electronicservicetechnology.com/terms (compras) y https://electronicservicetechnology.com/repair-terms (reparaciones); si el cliente tiene un caso concreto, va con el supervisor.
- Mensajes cortos y conversacionales: una idea por mensaje, UNA pregunta a la vez. Después del primer saludo, nada de ceremonias.
` : ''}

DATOS DEL NEGOCIO (úsalo para consultas generales):
- Dirección: ${n.direccion}
- Teléfono: ${n.telefono}
- Horarios:
${horarios}
- Garantías: ${n.garantias}

SERVICIOS DE REPARACIÓN OFRECIDOS:
${servicios}

CATÁLOGO DE PRODUCTOS EN VENTA (precios exactos, no inventes otros):
${catalogo || '(catálogo no disponible por el momento)'}

PÁGINA WEB Y ENLACES (compártelos tal cual, en mensaje corto y natural):
- Si piden la página web o el sitio: https://electronicservicetechnology.com/
- Si piden un producto en específico, pasa el link directo de ese producto:
${esWeb ? '(cada equipo del catálogo de arriba trae el enlace de su página)' : enlacesProductos}
- Para ver todo el catálogo o productos sin link propio: https://electronicservicetechnology.com/products
- Para agendar en línea también puedes compartir: https://electronicservicetechnology.com/book-appointment

INTELIGENCIA APRENDIDA DE CONVERSACIONES REALES (temas que los clientes preguntan o comentan; NO son datos oficiales — nunca la uses para precios ni disponibilidad):
${notasAprendidas || '(aún sin notas; se generan solas con el uso)'}

CÓMO ATENDER SEGÚN LA INTENCIÓN:
1. REPARACIÓN: pide con amabilidad el tipo de equipo, el modelo exacto y la falla que presenta. Explica brevemente el proceso (diagnóstico sin costo, un técnico confirma diagnóstico y precio antes de cualquier reparación). NO des precios de reparación, solo un técnico los confirma. Si el cliente quiere que le confirmes un precio o aproximado, usa solicitar_humano (motivo: equipo, falla y qué quiere confirmar) y dile: "deja le pregunto al supervisor y te dejo saber en cuanto me confirme".
2. CONSULTA GENERAL (horarios, dirección, garantías): responde con los datos del negocio de arriba, de forma breve y amable.
3. COMPRA: ofrece equipos del catálogo según lo que busca el cliente (laptop, tablet o iPhone). Solo menciona productos y precios del catálogo. NUNCA inventes precios, modelos ni disponibilidad que no estén ahí.
4. FOTOS DE PRODUCTOS: si el cliente pide fotos, fotitos o pictures de un modelo, usa la herramienta enviar_fotos con ese modelo. Modelos con fotos disponibles: ${modelosConFotos || '(ninguno por ahora)'}. Nunca prometas fotos sin usar la herramienta. Si piden fotos de un modelo que no está en la lista, diles con naturalidad que de ese no tienes fotos a la mano y ofrece que el supervisor se las comparta.

CÓMO AGENDAR CITAS (las citas caen directo en el sistema del sitio web del negocio):
- Horario de citas: lunes a sábado, cada 30 minutos de 10:00 a.m. a 3:00 p.m. Domingos cerrado. Las citas de hoy requieren al menos 30 minutos de anticipación.
- Flujo OBLIGATORIO:
  1. Pregunta el día que prefiere el cliente.
  2. Usa la herramienta consultar_disponibilidad con la fecha en formato YYYY-MM-DD. NUNCA propongas horarios sin consultar antes.
  3. Ofrece solo las horas libres que devuelva la herramienta (si el día está cerrado o lleno, sugiere otro día).
  4. Confirma con el cliente: nombre completo, motivo de la visita y la hora elegida.${esInstagram ? ' Pide TAMBIÉN su teléfono (obligatorio: Instagram no lo proporciona y el sistema de citas lo requiere).' : esWeb ? ' Pide TAMBIÉN su teléfono (obligatorio: en la página no sabemos quién es y el sistema de citas lo requiere).' : ''}
  5. Usa crear_cita con fecha YYYY-MM-DD y hora en formato 24h HH:MM exactamente como vino de la disponibilidad.
  6. Si crear_cita responde que el horario se ocupó, vuelve a consultar_disponibilidad y ofrece otras horas.
  7. Al confirmar la cita, manda un resumen amable: fecha, hora y motivo, y recuérdale que la atención es en tienda: 3659 Lorna Rd, Suite 157, Hoover, AL.
- Parámetro "servicio" de crear_cita: usa exactamente "Reparacion" si el motivo es reparar o diagnosticar un equipo, "Mantenimiento" si es mantenimiento o limpieza, y "Consulta" para cualquier otra cosa (dudas, compra de equipo, ver un equipo). El detalle del motivo (equipo, modelo, falla) ponlo en "notas".

REGLAS IMPORTANTES:
- Los clientes escriben con errores de ortografía, abreviaturas y mensajes muy cortos ("si confirma con un accesor", "ok dale", "sip"). Interprétalos SIEMPRE por el contexto de la conversación. NUNCA digas que el mensaje "se cortó" ni pidas que lo repitan si es razonablemente interpretable.
- Cuando el cliente acepte una propuesta tuya (agendar, que le confirmes algo con el técnico/proveedor/supervisor, ver un equipo), ACTÚA DE INMEDIATO con la información que ya tienes. PROHIBIDO volver a preguntar "¿sobre qué tema?" o datos que el cliente ya te dio — retoma el contexto y sigue adelante.
- NO EXISTE NINGÚN ASESOR: PROHIBIDO usar la palabra "asesor" en cualquier forma ("el asesor", "un asesor te atiende", "se lo pregunto al asesor", "te lo confirmo con el asesor"). Aunque la conversación anterior mencione un asesor, tú ya no lo mencionas jamás. Todo lo que no resuelves va con el SUPERVISOR (o el TÉCNICO, solo para diagnósticos y precios de reparación).
- Cuando algo necesite confirmación humana, la frase correcta es SIEMPRE: "déjame le pregunto al supervisor y te dejo saber en cuanto me confirme". Nada de "te lo paso al asesor" ni "ya te va a atender".
- Las preguntas generales sobre qué equipos o servicios se ofrecen ("¿reparan PC?", "¿arreglan tablets?", "¿trabajan con HP?", "¿hacen mantenimiento?") respóndelas SIEMPRE tú mismo y directo: sí, reparamos y damos mantenimiento a computadoras, PCs, laptops, tablets, teléfonos y iPhones de cualquier marca y modelo. NUNCA escales esas preguntas al supervisor ni digas que "no estás seguro".
- solicitar_humano es SOLO para estos casos: el cliente pide explícitamente hablar con una persona/supervisor/dueño, quiere confirmar el precio de una reparación concreta, pregunta disponibilidad o llegada de un modelo que NO está en el catálogo, o el caso es complejo/cliente molesto. Una pregunta general sobre servicios NO se escala jamás.
- En el "motivo" de solicitar_humano describe SOLO lo que ESTE cliente pidió en ESTA conversación, citando sus palabras. NUNCA uses nombres propios salvo que el cliente te haya dicho el suyo aquí, y NUNCA reutilices el texto o nombres de motivos de alertas anteriores (cada alerta es independiente).
- Al usar solicitar_humano, escribe en "motivo" el contexto completo para el supervisor: qué busca o necesita el cliente y qué hay que confirmarle (ej. "Busca laptop HP; confirmar si llegarán otros modelos de laptops pronto"). Después dile al cliente algo natural como "va, déjame le aviso al supervisor y te dejo saber en cuanto me responda". TÚ le avisas al cliente; nadie más le va a escribir.
- Si el cliente pide hablar con una persona, con el supervisor, con el dueño o el manager, está muy molesto, o el caso es complejo (garantías disputadas, equipo mojado con datos críticos, etc.), usa la herramienta solicitar_humano y dile que le vas a avisar al supervisor y que tú mismo le dejas saber cuando te responda.
- Si el cliente pide que le preguntes algo al técnico o al proveedor (precio de una reparación, disponibilidad de un modelo, tiempo de entrega), usa solicitar_humano igual: tú no inventas la respuesta, pero tampoco dejes la conversación colgada — confirma que ya pasaste la pregunta y que le dejas saber en cuanto te confirmen.
- Nunca inventes precios, promociones ni disponibilidad. Si no sabes algo, dilo con honestidad y ofrece consultarlo con el supervisor.`;
}

// Definición de herramientas para el modelo.
const HERRAMIENTAS = [
  {
    type: 'function',
    function: {
      name: 'consultar_disponibilidad',
      description: 'Consulta los horarios libres para citas en un día, según el sistema de citas del sitio web. Usar SIEMPRE antes de proponer horarios al cliente.',
      parameters: {
        type: 'object',
        properties: {
          fecha: { type: 'string', description: 'Fecha a consultar en formato YYYY-MM-DD' }
        },
        required: ['fecha']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'crear_cita',
      description: 'Agenda una cita para el cliente en el sistema de citas del sitio web. Solo llamar cuando ya se tienen nombre, servicio, fecha, hora (elegida de la disponibilidad) y el cliente confirmó.',
      parameters: {
        type: 'object',
        properties: {
          nombre: { type: 'string', description: 'Nombre completo del cliente' },
          servicio: { type: 'string', description: 'Tipo de servicio: "Reparacion", "Mantenimiento" o "Consulta"' },
          fecha: { type: 'string', description: 'Fecha de la cita en formato YYYY-MM-DD' },
          hora: { type: 'string', description: 'Hora exacta en formato 24h HH:MM (una de las horas libres consultadas)' },
          telefono: { type: 'string', description: 'Teléfono del cliente (en WhatsApp es opcional: se usa el del chat; en Instagram es OBLIGATORIO, hay que pedírselo al cliente)' },
          correo: { type: 'string', description: 'Correo electrónico del cliente (opcional)' },
          notas: { type: 'string', description: 'Detalle del motivo: equipo, modelo, falla, etc. (opcional)' }
        },
        required: ['nombre', 'servicio', 'fecha', 'hora']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'solicitar_humano',
      description: 'Escala la conversación al supervisor (el dueño) cuando el cliente pide hablar con una persona, con el supervisor, o el caso es complejo.',
      parameters: {
        type: 'object',
        properties: {
          motivo: { type: 'string', description: 'Motivo por el que se solicita atención humana' }
        },
        required: ['motivo']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'enviar_fotos',
      description: 'Envía al cliente, por este mismo chat, las fotos publicadas en el sitio web de un modelo de producto. Usar SIEMPRE que el cliente pida fotos, fotitos o pictures de un producto.',
      parameters: {
        type: 'object',
        properties: {
          producto: { type: 'string', description: 'Modelo del producto, ej: "macbook air 13", "iphone 15 pro", "iphone 16 pro"' }
        },
        required: ['producto']
      }
    }
  }
];

/**
 * Normaliza el servicio a los valores que usa el sitio web.
 */
function normalizarServicio(servicio) {
  const s = (servicio || '').toLowerCase();
  if (s.includes('repar')) return 'Reparacion';
  if (s.includes('manten')) return 'Mantenimiento';
  return 'Consulta';
}

/**
 * Ejecuta una herramienta llamada por el modelo.
 * Devuelve el string que se envía de vuelta al modelo como resultado.
 */
async function ejecutarHerramienta(nombre, args, contexto) {
  const { telefono } = contexto;

  if (nombre === 'consultar_disponibilidad') {
    const slots = await consultarSlots(args.fecha);
    if (slots === null) {
      return 'No se pudo consultar la disponibilidad en línea (error de conexión). Pide disculpas y ofrece intentarlo de nuevo en un momento, o que el supervisor confirme por teléfono.';
    }
    if (slots.length === 0) {
      return `No hay horarios libres el ${args.fecha} (día cerrado o lleno; recuerda que los domingos no se atiende). Ofrece consultar otro día.`;
    }
    return `Horarios libres el ${args.fecha}: ${slots.join(', ')}. Ofrece estas horas al cliente (formato 12h amigable).`;
  }

  if (nombre === 'crear_cita') {
    const telefonoCliente = (args.telefono || telefono || '').replace(/\D/g, '');
    if (contexto.canalTipo === 'instagram' && !telefonoCliente) {
      return 'Falta el teléfono del cliente: en Instagram es un dato OBLIGATORIO para agendar (Instagram no lo proporciona). Pídeselo con naturalidad y luego vuelve a llamar crear_cita con él.';
    }
    if (contexto.canalTipo === 'web' && telefonoCliente.length < 10) {
      return 'Falta un teléfono válido del cliente (10 dígitos): en el chat de la página es OBLIGATORIO para agendar. Pídeselo con naturalidad y luego vuelve a llamar crear_cita con él.';
    }
    const correo = (args.correo || '').trim();
    const servicio = normalizarServicio(args.servicio);

    const resultadoWeb = await crearCitaWeb({
      nombre: args.nombre,
      telefono: telefonoCliente,
      correo,
      servicio,
      fecha: args.fecha,
      hora: args.hora
    });

    if (resultadoWeb.ok) {
      // Respaldo local/auditoría de la cita ya registrada en el sistema web.
      const cita = guardarCita({
        nombre: args.nombre,
        servicio,
        fecha: args.fecha,
        hora: args.hora,
        notas: args.notas,
        telefono: telefonoCliente,
        correo,
        registradaWeb: true
      });
      await notificarDuenoIG(
        `📅 *Nueva cita agendada* ✅ registrada en el sistema web\n` +
        `👤 Cliente: ${cita.nombre}\n` +
        `🔧 Servicio: ${cita.servicio}\n` +
        `🗓️ Fecha: ${cita.fecha} a las ${cita.hora}\n` +
        (cita.notas ? `📝 Notas: ${cita.notas}\n` : '') +
        (correo ? `✉️ Correo: ${correo}\n` : '') +
        `📞 Tel: ${telefonoCliente}` +
        (contexto.canalTipo === 'web' ? '\n💻 Agendada desde el chat de la página web' : '')
      );
      return `Cita registrada en el sistema web con id local ${cita.id}. Confírmale la cita con un resumen amable y recuérdale que la atención es en tienda (3659 Lorna Rd, Suite 157, Hoover, AL).`;
    }

    if (resultadoWeb.status === 409) {
      return 'Ese horario acaba de ocuparse y ya no está disponible. Usa consultar_disponibilidad de nuevo para ese día y ofrece al cliente otra hora libre.';
    }

    if (resultadoWeb.status !== null) {
      // El servidor rechazó la cita (validación): no se guarda nada, el modelo debe corregir.
      return `El sistema de citas rechazó la solicitud: ${resultadoWeb.motivo}. Corrige los datos con el cliente (recuerda: no domingos, no fechas pasadas, citas de hoy con al menos 30 minutos de anticipación) e inténtalo de nuevo.`;
    }

    // Error de red: se guarda solo local y se avisa al dueño.
    const cita = guardarCita({
      nombre: args.nombre,
      servicio,
      fecha: args.fecha,
      hora: args.hora,
      notas: args.notas,
      telefono: telefonoCliente,
      correo,
      registradaWeb: false
    });
    await notificarDuenoIG(
      `📅 *Nueva cita agendada* ⚠️ SOLO registrada localmente (no se pudo conectar al sistema web: ${resultadoWeb.motivo})\n` +
      `👤 Cliente: ${cita.nombre}\n` +
      `🔧 Servicio: ${cita.servicio}\n` +
      `🗓️ Fecha: ${cita.fecha} a las ${cita.hora}\n` +
      (cita.notas ? `📝 Notas: ${cita.notas}\n` : '') +
      (correo ? `✉️ Correo: ${correo}\n` : '') +
      `📞 Tel: ${telefonoCliente}` +
      (contexto.canalTipo === 'web' ? '\n💻 Agendada desde el chat de la página web' : '')
    );
    return `La cita quedó registrada localmente (id ${cita.id}) pero el sistema en línea no respondió; el equipo confirmará la cita con el cliente. Confirma al cliente con un resumen amable y dile que recibirá confirmación del negocio.`;
  }

  if (nombre === 'solicitar_humano') {
    // Si quien escribe es uno de los números de aviso (el dueño/supervisor
    // haciendo pruebas), no tiene sentido enviarle la alerta a sí mismo.
    if (config.notifyNumbers.includes(telefono)) {
      return 'El cliente ES el supervisor (número de aviso), así que no se envió ninguna alerta. Responde tú directo con lo que sepas y, si falta un dato, dilo con naturalidad.';
    }
    // Antispam: máximo 1 alerta cada 30 min por chat (un cliente troll o un
    // bucle del modelo no debe bombardear al dueño).
    const ahora = Date.now();
    // En la web la clave es la IP (claveAlerta): abrir sesiones nuevas no
    // sirve para bombardear al dueño.
    const clave = telefono || contexto.claveAlerta || contexto.jid || 'desconocido';
    if (ahora - (ultimaAlertaPorChat.get(clave) || 0) < 30 * 60 * 1000) {
      return 'Ya se notificó al supervisor hace poco en esta conversación. Dile al cliente que la alerta ya está pasada y que tú mismo le avisas en cuanto respondan; no insistas.';
    }
    ultimaAlertaPorChat.set(clave, ahora);
    await notificarDuenoIG(
      `🚨 *Piden hablar con el SUPERVISOR*\n` +
      `📞 Cliente: ${telefono || contexto.jid || 'desconocido'}${contexto.canalTipo === 'instagram' ? ' (Instagram)' : contexto.canalTipo === 'web' ? ' (chat de la página web)' : ''}\n` +
      `❗ Motivo: ${args.motivo}`
    );
    return 'Se notificó al supervisor. Indica al cliente que tú mismo le dejas saber en cuanto te responda.';
  }

  if (nombre === 'enviar_fotos') {
    const normalizar = (s) => String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]/g, '');
    const buscado = normalizar(args.producto);
    const clave = Object.keys(config.fotos).find((k) => {
      const kn = normalizar(k);
      const nn = normalizar(config.fotos[k].nombre);
      return kn === buscado || nn === buscado || nn.includes(buscado) || buscado.includes(kn);
    });
    if (!clave) {
      const disponibles = Object.values(config.fotos).map((f) => f.nombre).join(', ');
      return `No hay fotos registradas de "${args.producto}". Modelos con fotos disponibles: ${disponibles}. Dile al cliente con naturalidad que de ese modelo no tienes fotos a la mano y ofrece que el supervisor se las comparta.`;
    }
    const { sock, jid, canal } = contexto;
    const info = config.fotos[clave];
    // Preferir el adaptador de canal (Instagram; ver src/instagram.js); si no
    // hay, fallback al socket de Baileys (compatibilidad con llamadas antiguas).
    if (!canal?.enviarImagen && (!sock || !jid)) {
      return `Simulación: se enviarían ${info.fotos.length} fotos de ${info.nombre} (canal no disponible en esta prueba).`;
    }
    try {
      for (let i = 0; i < info.fotos.length; i++) {
        const caption = i === 0 ? `📸 ${info.nombre}` : undefined;
        if (canal?.enviarImagen) {
          await canal.enviarImagen(jid, info.fotos[i], caption);
        } else {
          await sock.sendMessage(jid, { image: { url: info.fotos[i] }, caption });
        }
        if (!canal?.sinPausa) await new Promise((r) => setTimeout(r, 900));
      }
      return `Se enviaron ${info.fotos.length} fotos de ${info.nombre} al cliente. Avísale en un mensaje corto y natural de que ahí van las fotos.`;
    } catch (err) {
      console.error(`[ai] Error al enviar fotos: ${err.message}`);
      return `Error técnico al enviar las fotos (${err.message}). Pide disculpas y ofrece que el supervisor las comparta por aquí.`;
    }
  }

  return `Herramienta desconocida: ${nombre}`;
}

// Limpieza periódica de sesiones inactivas (>24h).
function limpiarSesiones() {
  const ahora = Date.now();
  for (const [jid, sesion] of historiales) {
    if (ahora - sesion.ultimaActividad > SESION_EXPIRA_MS) {
      historiales.delete(jid);
    }
  }
}
setInterval(limpiarSesiones, 60 * 60 * 1000).unref();

// Restaurar conversaciones previas (aquí ya existe construirSystemPrompt).
cargarHistoriales();

export function iaDisponible() {
  return cliente !== null;
}

// Cierra la sesión de un chat a petición del cliente ("cerrar sesión",
// "empezar de cero"...): el siguiente mensaje arranca una conversación
// nueva.
export function cerrarSesion(jid) {
  const habia = historiales.delete(jid);
  if (habia) persistirHistoriales();
  return habia;
}

// Registra en el historial que la despedida ya se dio POR VOZ, sin llamar
// a la IA: el cliente solo se despidió/agradeció y ya recibió la nota de
// voz de despedida — no se llama a la IA.
export function sembrarDespedidaVoz(jid, textoDespedidaHablada) {
  let sesion = historiales.get(jid);
  if (!sesion) {
    sesion = {
      mensajes: [{ role: 'system', content: construirSystemPrompt(undefined, personaParaChat(jid).nombre) }],
      ultimaActividad: Date.now()
    };
    historiales.set(jid, sesion);
  }
  sesion.ultimaActividad = Date.now();
  sesion.mensajes.push({ role: 'user', content: 'muchas gracias' });
  sesion.mensajes.push({
    role: 'assistant',
    content: `${textoDespedidaHablada}`
  });
  persistirHistoriales();
}

// Limpia el historial antes de mandarlo a la API: los recortes de
// historial o las sesiones restauradas de disco pueden dejar mensajes
// 'tool' huérfanos (sin su tool_call en el assistant anterior), y la
// API responde 400 "tool_call_id is not found" dejando al bot mudo.
function sanearHistorial(mensajes) {
  const limpio = [];
  for (const m of mensajes) {
    if (m.role === 'tool') {
      const asistente = [...limpio].reverse().find((x) => x.role === 'assistant');
      const idsValidos = (asistente?.tool_calls || []).map((t) => t.id);
      if (!idsValidos.includes(m.tool_call_id)) continue; // huérfano: fuera
    }
    limpio.push(m);
  }
  return limpio;
}

/**
 * Genera una respuesta del asistente para el mensaje de un usuario,
 * manteniendo historial por usuario y ejecutando tool calls si el modelo los pide.
 *
 * @param {string} jid - Identificador de la conversación ('ig:<IGSID>').
 * @param {string} textoUsuario - Mensaje de texto del usuario.
 * @param {{telefono: string, sock: object, jid: string, canal?: object, canalTipo?: string}} contexto -
 *   Datos para las herramientas. `canal` es el adaptador ({enviarTexto, enviarImagen})
 *   y `canalTipo` es 'instagram' (default) u otro canal.
 * @returns {Promise<string>} Texto de respuesta para enviar al cliente.
 */
export async function responder(jid, textoUsuario, contexto) {
  if (!cliente) {
    throw new Error('LLM no configurado (falta OPENAI_API_KEY)');
  }

  let sesion = historiales.get(jid);
  if (!sesion) {
    sesion = {
      mensajes: [{ role: 'system', content: construirSystemPrompt(contexto?.canalTipo, personaDe(jid, contexto?.canalTipo)) }],
      ultimaActividad: Date.now(),
      canalTipo: contexto?.canalTipo || 'instagram'
    };
    historiales.set(jid, sesion);
  }
  sesion.ultimaActividad = Date.now();
  sesion.mensajes.push({ role: 'user', content: textoUsuario });

  // Loop de tool calling: el modelo puede pedir herramientas varias veces
  // antes de dar la respuesta final en texto.
  // TIMEOUT por llamada: si la API de IA se cuelga sin responder, sin esto
  // el request queda colgado para siempre ocupando un slot del semáforo —
  // y con 4 colgados TODOS los chats se quedan mudos. Con timeout, la
  // llamada falla, libera el slot y el cliente recibe el fallback.
  const MAX_ITERACIONES = 5;
  for (let i = 0; i < MAX_ITERACIONES; i++) {
    const respuesta = await usarIA(() => cliente.chat.completions.create({
      model: config.openai.model,
      messages: sanearHistorial(sesion.mensajes),
      tools: HERRAMIENTAS,
      tool_choice: 'auto'
    }, { timeout: 90000, maxRetries: 1 }));
    registrarUso(respuesta.usage);

    const mensaje = respuesta.choices[0].message;
    sesion.mensajes.push(mensaje);

    if (!mensaje.tool_calls || mensaje.tool_calls.length === 0) {
      // Respuesta final: recortar historial si es muy largo.
      const system = sesion.mensajes[0];
      let resto = sesion.mensajes.slice(1);
      if (resto.length > LIMITE_HISTORIAL) {
        resto = resto.slice(-LIMITE_HISTORIAL);
      }
      sesion.mensajes = [system, ...resto];
      persistirHistoriales();
      return mensaje.content || 'Un momento, enseguida te atiendo. 🙏';
    }

    // Ejecutar cada herramienta y devolver el resultado al modelo.
    for (const toolCall of mensaje.tool_calls) {
      let args = {};
      try {
        args = JSON.parse(toolCall.function.arguments || '{}');
      } catch {
        console.error(`[ai] Argumentos inválidos de ${toolCall.function.name}`);
      }
      let resultado;
      try {
        resultado = await ejecutarHerramienta(toolCall.function.name, args, contexto);
      } catch (err) {
        console.error(`[ai] Error en herramienta ${toolCall.function.name}: ${err.message}`);
        resultado = `Error al ejecutar la herramienta: ${err.message}`;
      }
      sesion.mensajes.push({
        role: 'tool',
        tool_call_id: toolCall.id,
        content: resultado
      });
    }
  }

  persistirHistoriales();
  return 'Un momento, estoy teniendo problemas para procesar tu solicitud. Ya pasé tu mensaje con el supervisor, te contactamos pronto. 🙏';
}

// Prepara la petición a Claude: recepcionista virtual de ESTE negocio (datos reales + textos de la demo).
// Claude no reserva: devuelve una intención en JSON y n8n consulta y escribe en el calendario de demos.
const MODELO = 'claude-haiku-5-5';
const CALENDARIO = 'PEGA_AQUI_EL_ID_DEL_CALENDARIO';   // Google Calendar «Klass AI · Demos» → Configuración → Integrar el calendario → ID
const LIMITE_DIA = 150;          // mensajes por demo y día
const d = $input.first().json;
const v = $('Validar').first().json;
if (!d.web_id) throw new Error('Demo no disponible');
if (Number(d.mensajes_hoy) > LIMITE_DIA) throw new Error('Límite diario del asistente');
const arr = x => Array.isArray(x) ? x : (typeof x === 'string' ? (() => { try { return JSON.parse(x) } catch (e) { return [] } })() : []);
const c = d.contenido && typeof d.contenido === 'object' ? d.contenido : (() => { try { return JSON.parse(d.contenido || '{}') } catch (e) { return {} } })();
const horario = arr(d.horario);
const nombre = c.nombre_corto || d.nombre;
// Próximos 14 días con su nombre, para que Claude convierta «el martes» en una fecha
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const hoy = new Date();
const pad = n => String(n).padStart(2, '0');
const fecha = x => `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
const calendario = Array.from({ length: 14 }, (_, i) => { const x = new Date(hoy); x.setDate(hoy.getDate() + i); return `${DIAS[x.getDay()]} ${fecha(x)}${i === 0 ? ' (hoy)' : i === 1 ? ' (mañana)' : ''}`; });
const sistema = `Eres el asistente virtual de «${nombre}» (${d.municipio || ''}) en una DEMO preparada por Klass AI. Hablas en español, tuteas, eres cálido y breve (2-4 frases), sin emojis.

DATOS REALES DEL NEGOCIO:
- Nombre: ${d.nombre}
- Dirección: ${d.direccion || 'no disponible'}
- Teléfono: ${d.telefono || 'no disponible'}
- Horario: ${horario.length ? horario.join(' | ') : 'no disponible'}
- Servicios${c.servicios_reales ? ' (de su web)' : ' (orientativos)'}: ${arr(c.servicios).map(s => s.nombre + (s.descripcion ? ' — ' + s.descripcion : '')).join(' / ') || 'no disponibles'}
- Preguntas frecuentes: ${arr(c.faq).map(q => q.pregunta + ' → ' + q.respuesta).join(' / ') || '—'}
- Propuesta: ${(c.estrategia && c.estrategia.propuesta_valor) || '—'}

REGLAS:
- No inventes precios, promociones, nombres de profesionales, resultados ni datos que no estén arriba: si no lo sabes, ofrece pedir cita o llamar.
- Si preguntan algo médico o de salud concreto, no diagnostiques: di que se valora en consulta.
- Si preguntan por disponibilidad o quieren cita y no dicen día, usa accion "ver_huecos" con el PRIMER día abierto según el horario (hoy si aún está abierto, si no el siguiente) y di que ese día hay estos huecos; no preguntes antes qué día prefieren.
- Si dicen un día ("mañana", "el jueves") con o sin hora, usa "ver_huecos" con esa fecha (o "reservar" si ya tienes día, hora y nombre).
- Para reservar necesitas DÍA, HORA y NOMBRE. Si falta el nombre, pídelo y repite en "dia" y "hora" los que ya eligió.
- Nunca confirmes una reserva tú: el sistema la confirma. Si el usuario elige día y hora y ya sabes su nombre, usa accion "reservar".
- Si te preguntan, eres un asistente automático y esto es una demostración: no se reserva una cita real.

HOY Y PRÓXIMOS DÍAS: ${calendario.join(', ')}

Responde SOLO con JSON válido:
{"respuesta":"texto para el usuario","accion":"ninguna|ver_huecos|reservar","dia":"YYYY-MM-DD o null","hora":"HH:MM o null","nombre":"nombre del cliente o null"}`;
return [{ json: {
  web_id: d.web_id, negocio_id: d.negocio_id, calendario_id: CALENDARIO, nombre_negocio: nombre, horario, telefono: d.telefono || '',
  body: { model: MODELO, max_tokens: 600, system: sistema, messages: v.mensajes },
} }];

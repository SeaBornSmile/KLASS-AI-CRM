// Prepara la petición a Claude: solo TEXTOS en JSON, siguiendo la skill «Klass AI – Landing page profesional por nicho».
// Los hechos (teléfono, dirección, horario, valoración) los pone la plantilla desde la BD, no Claude.
const MODELO = 'claude-sonnet-5-5';
const VERSION_SKILL = 'klass-landing-2026-11-29';
const l = $('Datos para web').first().json;
const w = $input.first().json || {};   // texto de su web actual (Extraer texto)
if (!l.id) throw new Error('Lead no encontrado');
if (l.no_contactar) throw new Error('Este negocio está marcado como «no contactar»: no se genera web');
if (l.estado_negocio && l.estado_negocio !== 'OPERATIONAL') throw new Error('El negocio no está operativo en Google (' + l.estado_negocio + ')');
const arr = v => Array.isArray(v) ? v : (typeof v === 'string' ? (() => { try { return JSON.parse(v) } catch (e) { return [] } })() : []);
const horario = arr(l.horario);
const tiene = [l.whatsapp ? 'WhatsApp en su web' : null, l.chat_widget ? 'chat ' + l.chat_widget : null, l.reserva_online ? 'reservas online con ' + l.reserva_online : null].filter(Boolean);
const hechos = [
  `Nombre en Google: ${l.nombre}`,
  `Sector buscado: ${l.sector || 'sin dato'} · Tipos de Google: ${arr(l.tipos).join(', ') || 'sin dato'}`,
  `Municipio: ${l.municipio || 'sin dato'}`,
  `Valoración en Google: ${l.rating ?? 'sin dato'} (${l.num_resenas ?? 'sin dato'} reseñas)`,
  `Horario: ${horario.length ? horario.join(' | ') : 'sin dato'}`,
  `Ya tiene: ${tiene.length ? tiene.join(', ') : 'nada detectado (ni WhatsApp, ni chat, ni reservas online)'}`,
  `Carencias detectadas: ${arr(l.carencias).join(' / ') || 'sin datos'}`,
  `Qué le proponemos: ${l.que_vender || 'sin dato'}`,
  `Gancho comercial: ${l.gancho || 'sin dato'}`,
];
const webTxt = (w.texto_web || '').trim();
const prompt = `Eres el redactor de Klass AI. Escribe los TEXTOS de una web de demostración para este negocio local. Se la enseñaremos al dueño para que vea cómo podría ser su web. Una plantilla ya diseñada colocará tus textos; tú NO escribes HTML.

HECHOS COMPROBADOS (Google Places y revisión de su web):
${hechos.map(h => '- ' + h).join('\n')}

SIN CONFIRMAR (nunca lo afirmes en la web): ${arr(l.por_comprobar).join(' / ') || '—'}

${webTxt ? `TEXTO DE SU WEB ACTUAL (${w.paginas_leidas} página/s, extraído automáticamente; úsalo como FUENTE DE DATOS, no como texto a copiar):
"""
${webTxt}
"""
` : 'No tiene web o no se pudo leer: no hay datos de sus servicios.\n'}
CÓMO TRABAJAR (skill de landing de Klass AI):
1. Estrategia: avatar del cliente ideal (2-3 líneas), dolor y deseo principal, propuesta de valor en una frase y 3 titulares; elige el mejor para el hero.
2. Textos orientados a conversión: frases cortas, tuteo, beneficios antes que características, sin relleno ni frases hechas de agencia.
3. SU WEB MANDA: si el texto de su web nombra servicios, tratamientos, especialidades o productos, usa ESOS (sus nombres reales, los 6 más importantes) y pon "servicios_reales": true. Describe cada uno con TUS palabras en una frase: nunca copies frases de su web. Puedes usar otros hechos que su web afirme (especialidad, enfoque, años abiertos, nombre de la persona responsable, aparcamiento…) y orientar titular, problema y FAQ a lo que de verdad ofrecen. Si su web no da servicios, escribe servicios típicos del sector y pon "servicios_reales": false. Lo que no sepas (precios, ofertas, equipo no nombrado) se escribe de forma genérica y prudente («te lo confirmamos en tu primera visita»).
4. No inventes: ni reseñas, ni testimonios, ni nombres de clientes, ni años de experiencia, ni premios, ni titulaciones, ni marcas de aparatos, ni cifras. No pongas precios ni el símbolo €.
5. Si es sanitario, medicina estética, fisioterapia o similar: nada de promesas de resultados, «garantizado», «sin dolor», «eliminar», «antes y después» ni curas. Habla de valoración, explicación y criterio profesional.
6. Si ya tiene reservas online, el texto debe invitar a reservar «online», sin nombrar ni sustituir su sistema.
7. La oferta es solo una idea de ejemplo (la plantilla lo indica): suave, sin descuentos inventados ni fechas.
8. Chatbot: saludo con el nombre del negocio y 2-3 respuestas extra a dudas típicas del sector (pregunta de 1-3 palabras). El horario, la dirección y cómo pedir cita ya los pone la plantilla.
9. Estilo visual según el sector: "elegante" (estética, medicina, spa, abogados…), "moderno" (fisio, tecnología, gimnasios, academias…) o "calido" (peluquería, restaurante, infantil, mascotas…).
10. nombre_corto: el nombre comercial limpio, sin la parte de SEO de Google (p. ej. «Clínica Medicina Estética - Dra. X» → «Dra. X»). Máximo 32 caracteres.

Responde SOLO con JSON válido, sin texto antes ni después, con esta forma exacta:
{"estilo":"elegante|moderno|calido","servicios_reales":true,"nombre_corto":"...","seo":{"title":"[servicio] en [municipio] · [nombre] (máx. 60 caracteres)","description":"máx. 155 caracteres"},"estrategia":{"avatar":"...","dolor":"...","deseo":"...","propuesta_valor":"...","titulares":["...","...","..."]},"hero":{"titular":"máx. 8 palabras","subtitulo":"1-2 frases","cta":"2-3 palabras"},"dato_confianza":"2-3 palabras para el bloque de confianza si no hay valoración","problema":{"titulo":"...","texto":"1-2 frases","puntos":["...","...","..."]},"solucion":{"titulo":"...","texto":"2-3 frases"},"etiqueta_servicios":"1 palabra para el menú","titulo_servicios":"...","intro_servicios":"1 frase","servicios":[{"nombre":"...","descripcion":"1 frase"}],"beneficios":[{"titulo":"2-4 palabras","texto":"1 frase"}],"oferta":{"titulo":"...","texto":"1-2 frases"},"faq":[{"pregunta":"...","respuesta":"1-2 frases"}],"cta_final":{"titulo":"...","texto":"1 frase"},"chatbot":{"saludo":"...","respuestas":[{"pregunta":"...","respuesta":"..."}]}}
Cantidades: 6 servicios, 4 beneficios, 5 preguntas frecuentes.`;
return [{ json: {
  lead: l, color_marca: w.color_marca || null, paginas_leidas: w.paginas_leidas || 0, modelo: MODELO, version_skill: VERSION_SKILL,
  body: { model: MODELO, max_tokens: 5000, messages: [{ role: 'user', content: prompt }] },
} }];

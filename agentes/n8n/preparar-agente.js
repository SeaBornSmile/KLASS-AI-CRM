// Prepara la petición a Claude: «base de conocimiento» del agente de ESTE negocio, sacada de su web actual y de Google.
// Claude solo ordena y redacta lo que hay; los hechos (teléfono, horario, dirección) los lee el chat de la BD en cada mensaje.
const MODELO = 'claude-sonnet-5-5';
const l = $('Datos del agente').first().json;
const w = $input.first().json || {};   // texto de su web actual (Extraer texto)
if (!l.id) throw new Error('Lead no encontrado');
if (l.no_contactar) throw new Error('Este negocio está marcado como «no contactar»: no se crea agente');
if (l.estado_negocio && l.estado_negocio !== 'OPERATIONAL') throw new Error('El negocio no está operativo en Google (' + l.estado_negocio + ')');
const arr = v => Array.isArray(v) ? v : (typeof v === 'string' ? (() => { try { return JSON.parse(v) } catch (e) { return [] } })() : []);
const horario = arr(l.horario);
const hechos = [
  `Nombre en Google: ${l.nombre}`,
  `Sector: ${l.sector || 'sin dato'} · Tipos de Google: ${arr(l.tipos).join(', ') || 'sin dato'}`,
  `Municipio: ${l.municipio || 'sin dato'} · Dirección: ${l.direccion || 'sin dato'}`,
  `Teléfono: ${l.telefono || 'sin dato'}`,
  `Horario: ${horario.length ? horario.join(' | ') : 'sin dato'}`,
  `Reservas online propias: ${l.reserva_online || 'no detectadas'}`,
];
const webTxt = (w.texto_web || '').trim();
const prompt = `Eres quien configura los asistentes de chat con IA de Klass AI. Vas a preparar la BASE DE CONOCIMIENTO del asistente que atenderá la web de este negocio local: responderá dudas de sus clientes, captará contactos y dará citas.

HECHOS COMPROBADOS (Google Places):
${hechos.map(h => '- ' + h).join('\n')}

${webTxt ? `TEXTO DE SU WEB ACTUAL (${w.paginas_leidas} página/s, extraído automáticamente):
"""
${webTxt}
"""
` : 'No tiene web o no se pudo leer: no hay datos de sus servicios.\n'}
CÓMO TRABAJAR:
1. SOLO HECHOS: usa únicamente lo que dicen los hechos y su web. No inventes servicios concretos, precios, profesionales, años, titulaciones, marcas, promociones ni resultados.
2. Servicios: si su web los nombra, usa SUS nombres reales (hasta 12, los más importantes) y pon "servicios_reales": true; describe cada uno en una frase con tus palabras. Si su web no los da, pon 3-5 servicios típicos del sector, genéricos, y "servicios_reales": false.
3. Precios: solo si aparecen escritos en su web, tal cual («desde 40 €», «45 € la sesión»). Si no, null. Nunca calcules ni estimes.
4. FAQ: 6-8 dudas que de verdad hacen los clientes de este sector. Responde solo con lo que se sabe; si no se sabe, respuesta prudente que invite a consultarlo o a pedir cita («te lo confirman en tu primera visita»).
5. datos_utiles: otros hechos de su web que sirvan al cliente (especialidades, a quién atienden, idiomas, aparcamiento, formas de pago, accesibilidad, persona responsable…). Máximo 10. Nada inventado.
6. Sanitario (medicina estética, fisioterapia, dental, psicología, podología, nutrición…): "sanitario": true. El asistente nunca diagnostica ni promete resultados.
7. saludo: 1-2 frases, cálido, con el nombre comercial, diciendo que es el asistente virtual y en qué ayuda (dudas, citas). Sin emojis.
8. sugerencias: 3 preguntas cortas (2-5 palabras) que un cliente pulsaría, propias de ESTE negocio.
9. aviso_inicial: una frase corta y llamativa (máx. 9 palabras) que aparece junto al botón del chat, p. ej. «¿Dudas con algún tratamiento? Te ayudo».
10. tono: "tu" salvo que su web trate de usted ("usted").
11. nombre_corto: el nombre comercial limpio, sin la parte de SEO de Google. Máximo 32 caracteres.

Responde SOLO con JSON válido, sin texto antes ni después:
{"nombre_corto":"...","tono":"tu|usted","sanitario":false,"servicios_reales":true,"presentacion":"2-3 frases: qué es el negocio y qué ofrece, solo hechos","servicios":[{"nombre":"...","descripcion":"1 frase","precio":null}],"faq":[{"pregunta":"...","respuesta":"1-2 frases"}],"datos_utiles":["..."],"saludo":"...","sugerencias":["...","...","..."],"aviso_inicial":"..."}`;
return [{ json: {
  lead: l, web_url: l.web || '', color_marca: w.color_marca || null, paginas_leidas: w.paginas_leidas || 0, modelo: MODELO,
  body: { model: MODELO, max_tokens: 5000, messages: [{ role: 'user', content: prompt }] },
} }];

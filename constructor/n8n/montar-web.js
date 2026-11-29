// Lee la respuesta de Claude, valida los textos y monta el HTML con la plantilla (render.js, incluida abajo).
const FOTOS = /*@@FOTOS@@*/ {};
/*@@RENDER@@*/
const prep = $('Preparar web').first().json;
const l = prep.lead;
const r = $input.first().json;
let contenido = null, error = null;
try {
  if (r.error) throw new Error('Claude: ' + (typeof r.error === 'string' ? r.error : (r.error.message || JSON.stringify(r.error))));
  if (r.stop_reason === 'max_tokens') throw new Error('La respuesta de Claude salió cortada (sube max_tokens)');
  const text = ((r.content || []).find(c => c.type === 'text') || {}).text || '';
  if (!text.includes('{')) throw new Error('Claude no devolvió JSON');
  contenido = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  const problemas = validarContenido(contenido);
  if (problemas.length) throw new Error('Textos no válidos: ' + problemas.join('; '));
} catch (e) { error = e.message; }

// Fotos según el sector (palabras del sector buscado y de los tipos de Google)
const pista = [l.sector, ...(Array.isArray(l.tipos) ? l.tipos : [])].join(' ').toLowerCase();
const SECTORES = [['estetica', /est[eé]tic|beauty|skin|spa|medic|clinic|cl[ií]nic|derma|l[aá]ser/]];
const sector = (SECTORES.find(([, re]) => re.test(pista)) || [null])[0];
const fotos = sector ? (FOTOS[sector] || []) : [];

let html = null;
if (!error) {
  try {
    html = renderDemo({
      negocio: { nombre: l.nombre, municipio: l.municipio, direccion: l.direccion, telefono: l.telefono, web: l.web, google_maps_url: l.google_maps_url,
                 rating: l.rating, num_resenas: l.num_resenas, lat: l.lat, lng: l.lng, horario: l.horario },
      auditoria: { whatsapp: l.whatsapp, reserva_online: l.reserva_online, chat_widget: l.chat_widget, formulario: l.formulario },
      contenido, fotos, colorMarca: prep.color_marca,
    });
  } catch (e) { error = 'Plantilla: ' + e.message; }
}
return [{ json: {
  negocio_id: l.negocio_id, lead_id: l.id,
  estado: error ? 'Error' : 'Lista para revisión',
  estilo: (contenido && contenido.estilo) || '',
  contenido: contenido ? JSON.stringify(contenido) : '',
  html: html || '',
  modelo_ia: prep.modelo, version_skill: prep.version_skill,
  error_detalle: error || '',
} }];

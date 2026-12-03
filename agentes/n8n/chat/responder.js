// Respuesta final al widget. Las citas y los contactos los confirma el sistema (no Claude).
const i = $('Interpretar').first().json;
const h = $('Calcular huecos').isExecuted ? $('Calcular huecos').first().json : i;
const cita = $('Crear cita').isExecuted ? $('Crear cita').first().json : null;
const reservado = !!(cita && cita.id && h.reservar_inicio);
const contacto = $('Guardar contacto').isExecuted && !!($('Guardar contacto').first().json || {}).id;
const [y, m, d] = h.dia.split('-').map(Number);
const fechaTxt = new Date(y, m - 1, d).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
const demo = i.demo ? ' (Es una demostración: queda guardado como prueba.)' : '';
let respuesta = h.respuesta || '';
let huecos = [];
if (reservado) {
  respuesta = `Listo, ${h.nombre_cliente}: tienes cita el ${fechaTxt} a las ${h.hora} en ${h.nombre_negocio}. Si necesitas cambiarla, llama al ${h.telefono || 'centro'}.${demo}`;
} else if (h.accion === 'contacto' && contacto) {
  respuesta = `Gracias, ${h.nombre_cliente}. He pasado tu consulta al equipo de ${h.nombre_negocio} y te contactarán ${h.telefono_cliente ? 'al ' + h.telefono_cliente : 'por email'} lo antes posible.${demo}`;
} else if (h.accion === 'reservar' && h.hora && !h.libre) {
  respuesta = `Esa hora (${h.hora}) no está libre el ${fechaTxt}.` + (h.huecos.length ? ' Te propongo estas:' : ' Ese día no quedan huecos; ¿probamos otro día?');
  huecos = h.huecos.slice(0, 8);
} else if (h.accion === 'ver_huecos' || (h.accion === 'reservar' && !h.libre)) {
  if (h.cerrado) respuesta = `El ${fechaTxt} está cerrado. ¿Te viene bien otro día?`;
  else if (!h.huecos.length) respuesta = `El ${fechaTxt} ya no quedan huecos. ¿Probamos otro día?`;
  else { huecos = h.huecos.slice(0, 8); if (!/hueco|hora|disponib/i.test(respuesta)) respuesta += ` Estos son los huecos libres del ${fechaTxt}:`; }
}
return [{ json: { respuesta, huecos, dia: h.dia, dia_texto: fechaTxt, reservado, contacto_guardado: contacto && h.accion === 'contacto' } }];

// Respuesta final al navegador. Si se ha creado la cita, la confirma el sistema (no Claude).
const h = $('Calcular huecos').first().json;
const creado = $input.first().json && $input.first().json.id && h.reservar_inicio ? $input.first().json : null;
const [y, m, d] = h.dia.split('-').map(Number);
const fechaTxt = new Date(y, m - 1, d).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
let respuesta = h.respuesta || '';
let huecos = [];
if (creado) {
  respuesta = `Listo, ${h.nombre_cliente}: te he reservado el ${fechaTxt} a las ${h.hora} en ${h.nombre_negocio}. (Es una demo: la cita se guarda en el calendario de pruebas, no es una cita real.)`;
} else if (h.accion === 'reservar' && h.hora && !h.libre) {
  respuesta = `Esa hora (${h.hora}) no está libre el ${fechaTxt}.` + (h.huecos.length ? ' Te propongo estas:' : ' Ese día no quedan huecos; ¿probamos otro día?');
  huecos = h.huecos.slice(0, 8);
} else if (h.accion === 'ver_huecos' || h.accion === 'reservar') {
  if (h.cerrado) respuesta = `El ${fechaTxt} está cerrado. ¿Te viene bien otro día?`;
  else if (!h.huecos.length) respuesta = `El ${fechaTxt} ya no quedan huecos. ¿Probamos otro día?`;
  else { huecos = h.huecos.slice(0, 8); if (!/hueco|hora|disponib/i.test(respuesta)) respuesta += ` Estos son los huecos libres del ${fechaTxt}:`; }
}
return [{ json: { respuesta, huecos, dia: h.dia, dia_texto: fechaTxt, reservado: !!creado } }];

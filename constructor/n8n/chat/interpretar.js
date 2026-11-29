// Lee la respuesta de Claude y calcula el rango del día a consultar en el calendario.
const p = $('Preparar chat').first().json;
const r = $input.first().json;
if (r.error) throw new Error('Claude: ' + (r.error.message || JSON.stringify(r.error)));
const text = ((r.content || []).find(c => c.type === 'text') || {}).text || '';
let j = {};
try { j = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch (e) { j = { respuesta: text.trim() || 'Perdona, no te he entendido. ¿Me lo repites?', accion: 'ninguna' }; }
const pad = n => String(n).padStart(2, '0');
const hoy = new Date();
const hoyTxt = `${hoy.getFullYear()}-${pad(hoy.getMonth() + 1)}-${pad(hoy.getDate())}`;
let dia = /^\d{4}-\d{2}-\d{2}$/.test(String(j.dia || '')) ? j.dia : hoyTxt;
if (dia < hoyTxt) dia = hoyTxt;
const [y, m, d] = dia.split('-').map(Number);
const ini = new Date(y, m - 1, d, 0, 0, 0), fin = new Date(y, m - 1, d, 23, 59, 59);
return [{ json: {
  ...p, body: undefined,
  respuesta: String(j.respuesta || '').slice(0, 1200),
  accion: ['ver_huecos', 'reservar'].includes(j.accion) ? j.accion : 'ninguna',
  dia, hora: /^\d{1,2}:\d{2}$/.test(String(j.hora || '')) ? j.hora.padStart(5, '0') : null,
  nombre_cliente: j.nombre && j.nombre !== 'null' ? String(j.nombre).slice(0, 60) : null,
  timeMin: ini.toISOString(), timeMax: fin.toISOString(),
} }];

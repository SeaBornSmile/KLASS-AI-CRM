// Lee la respuesta de Claude y decide qué hace n8n: nada, consultar huecos, reservar o guardar un contacto.
const p = $('Preparar chat').first().json;
const r = $input.first().json;
if (r.error) throw new Error('Claude: ' + (r.error.message || JSON.stringify(r.error)));
const text = ((r.content || []).find(c => c.type === 'text') || {}).text || '';
let j = {};
try { j = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch (e) { j = { respuesta: text.trim() || 'Perdona, no te he entendido. ¿Me lo repites?', accion: 'ninguna' }; }
const limpio = (x, n) => { const s = String(x ?? '').trim(); return s && s !== 'null' ? s.slice(0, n) : null; };
const pad = n => String(n).padStart(2, '0');
const hoy = new Date();
const hoyTxt = `${hoy.getFullYear()}-${pad(hoy.getMonth() + 1)}-${pad(hoy.getDate())}`;
let dia = /^\d{4}-\d{2}-\d{2}$/.test(String(j.dia || '')) ? j.dia : hoyTxt;
if (dia < hoyTxt) dia = hoyTxt;
const [y, m, d] = dia.split('-').map(Number);
const telefono = limpio(j.telefono, 30);
const tel = telefono && telefono.replace(/[^\d+]/g, '').replace(/^\+?34/, '').length >= 9 ? telefono : null;
const email = limpio(j.email, 120);
const mail = email && /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email) ? email : null;
let accion = ['ver_huecos', 'reservar', 'contacto'].includes(j.accion) ? j.accion : 'ninguna';
if (p.modo_citas !== 'calendario' && accion !== 'contacto') accion = 'ninguna';
if (accion === 'contacto' && !limpio(j.nombre, 60)) accion = 'ninguna';
if (accion === 'contacto' && !tel && !mail) accion = 'ninguna';
return [{ json: {
  ...p, body: undefined,
  respuesta: String(j.respuesta || '').slice(0, 1200),
  accion, dia, hora: /^\d{1,2}:\d{2}$/.test(String(j.hora || '')) ? j.hora.padStart(5, '0') : null,
  nombre_cliente: limpio(j.nombre, 60), telefono_cliente: tel, email_cliente: mail, motivo: limpio(j.motivo, 300),
  timeMin: new Date(y, m - 1, d, 0, 0, 0).toISOString(), timeMax: new Date(y, m - 1, d, 23, 59, 59).toISOString(),
} }];

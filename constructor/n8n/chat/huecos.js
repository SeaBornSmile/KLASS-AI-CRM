// Huecos libres de 30 min ese día: horario real del negocio menos las citas de demo ya reservadas.
const CALENDARIO = $('Preparar chat').first().json.calendario_id;
const i = $('Interpretar').first().json;
const ev = ($input.first().json.items || []).filter(e => e.status !== 'cancelled');
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const [y, m, d] = i.dia.split('-').map(Number);
const base = new Date(y, m - 1, d);
const nombreDia = DIAS[base.getDay()];
const linea = (i.horario || []).find(h => String(h).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').startsWith(nombreDia.normalize('NFD').replace(/[̀-ͯ]/g, ''))) || '';
const rangos = [...String(linea).matchAll(/(\d{1,2})[:.](\d{2})\s*[–—-]\s*(\d{1,2})[:.](\d{2})/g)]
  .map(r => [Number(r[1]) * 60 + Number(r[2]), Number(r[3]) * 60 + Number(r[4])]);
const ocupado = ev.map(e => [new Date(e.start.dateTime || e.start.date), new Date(e.end.dateTime || e.end.date)]);
const ahora = new Date();
const pad = n => String(n).padStart(2, '0');
const huecos = [];
for (const [a, b] of rangos) for (let t = a; t + 30 <= b; t += 30) {
  const ini = new Date(y, m - 1, d, Math.floor(t / 60), t % 60), fin = new Date(ini.getTime() + 30 * 60000);
  if (ini <= new Date(ahora.getTime() + 60 * 60000)) continue;           // al menos 1 h de margen
  if (ocupado.some(([s, e]) => s < fin && e > ini)) continue;
  huecos.push(`${pad(ini.getHours())}:${pad(ini.getMinutes())}`);
}
const pedida = i.hora;
const libre = !!pedida && huecos.includes(pedida);
const reservar = i.accion === 'reservar' && libre && !!i.nombre_cliente;
let inicio = '', finR = '';
if (reservar) { const [h, mi] = pedida.split(':').map(Number); const s = new Date(y, m - 1, d, h, mi); inicio = s.toISOString(); finR = new Date(s.getTime() + 30 * 60000).toISOString(); }
return [{ json: { ...i, nombre_dia: nombreDia, cerrado: !rangos.length, huecos, libre, reservar_inicio: inicio, reservar_fin: finR, calendario_id: CALENDARIO } }];

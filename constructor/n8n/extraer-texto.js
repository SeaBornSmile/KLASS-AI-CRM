// Junta el texto visible de la portada y de las subpáginas de servicios para que Claude saque los datos reales.
// Solo se usan como DATOS (nombres de servicios, hechos); los textos de la demo los escribe Claude con sus palabras.
const lead = $('Datos para web').first().json;
const cuerpo = r => (r && Number(r.statusCode || 200) < 400) ? String(r.body ?? r.html ?? r.data ?? '') : '';
const portada = cuerpo($('Descargar web').first().json);
const subs = $('Elegir subpáginas').all().some(i => i.json.extra) ? $input.all().map(i => cuerpo(i.json)) : [];
function texto(html) {
  if (!html) return '';
  const t = html
    .replace(/<(script|style|noscript|svg|iframe|head)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(footer|form)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(h[1-4])\b[^>]*>/gi, '\n## ').replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<\/(p|div|section|article|h[1-6]|li|tr|br)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
    .replace(/&[a-z]+;|&#\d+;/gi, ' ');
  return t.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(l => l.length > 2 && l.length < 300)
    .filter((l, i, a) => a.indexOf(l) === i).join('\n');
}
const color = (portada.match(/<meta[^>]+name=["']theme-color["'][^>]+content=["'](#[0-9a-f]{3,6})["']/i) || [])[1] || null;
let web = [texto(portada), ...subs.map(texto)].filter(Boolean).join('\n\n---\n\n');
if (web.length > 9000) web = web.slice(0, 9000) + '\n[…]';
return [{ json: { texto_web: lead.web ? web : '', paginas_leidas: lead.web ? 1 + subs.length : 0, color_marca: color } }];

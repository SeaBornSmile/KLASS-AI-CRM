// Junta el texto visible de la portada y de las subpáginas de servicios para que Claude saque los datos reales.
// Solo se usan como DATOS (nombres de servicios, hechos); los textos de la demo los escribe Claude con sus palabras.
const lead = $('Datos para web').first().json;
// Algunos editores (IONOS / Duda, etc.) devuelven la página como JSON con el HTML dentro: lo sacamos.
function htmlDe(r) {
  if (!r || Number(r.statusCode || 200) >= 400) return '';
  const b = r.body ?? r.html ?? r.data ?? '';
  if (b && typeof b === 'object') return juntarHtml(b);
  const s = String(b), t = s.trimStart();
  if (t.startsWith('{') || t.startsWith('[')) { try { return juntarHtml(JSON.parse(t)); } catch (e) {} }
  return s;
}
function juntarHtml(o, clave = '', out = []) {
  if (typeof o === 'string') { if (/<[a-z][\s\S]*>/i.test(o) && !/^(css|style|script)/i.test(clave)) out.push(o); }
  else if (Array.isArray(o)) o.forEach(x => juntarHtml(x, clave, out));
  else if (o && typeof o === 'object') for (const k of Object.keys(o)) juntarHtml(o[k], k, out);
  return out.join('\n');
}
const cuerpo = htmlDe;
const portada = cuerpo($('Descargar web').first().json);
const subs = $('Elegir subpáginas').all().some(i => i.json.extra) ? $input.all().map(i => cuerpo(i.json)) : [];
// Entidades HTML habituales en webs en español (tildes, eñes, comillas…)
const ENT = { nbsp: ' ', amp: '&', quot: '"', apos: "'", lt: '<', gt: '>',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú',
  ntilde: 'ñ', Ntilde: 'Ñ', uuml: 'ü', Uuml: 'Ü', agrave: 'à', egrave: 'è', ograve: 'ò', ccedil: 'ç', Ccedil: 'Ç',
  iexcl: '¡', iquest: '¿', ordm: 'º', ordf: 'ª', deg: '°', euro: '€', middot: '·', laquo: '«', raquo: '»', hellip: '…',
  ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', bull: '•', copy: '©', reg: '®', trade: '™' };
function texto(html) {
  if (!html) return '';
  const t = html
    .replace(/<(script|style|noscript|svg|iframe|head)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(footer|form)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(h[1-4])\b[^>]*>/gi, '\n## ').replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<\/(p|div|section|article|h[1-6]|li|tr|br)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (m, h) => { try { return String.fromCodePoint(parseInt(h, 16)); } catch (e) { return ' '; } })
    .replace(/&#(\d+);/g, (m, d) => { try { return String.fromCodePoint(Number(d)); } catch (e) { return ' '; } })
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n] ?? ENT[n.toLowerCase()] ?? ' ');
  return t.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(l => l.length > 2 && l.length < 300)
    .filter((l, i, a) => a.indexOf(l) === i).join('\n');
}
const color = (portada.match(/<meta[^>]+name=["']theme-color["'][^>]+content=["'](#[0-9a-f]{3,6})["']/i) || [])[1] || null;
let web = [texto(portada), ...subs.map(texto)].filter(Boolean).join('\n\n---\n\n');
if (web.length > 9000) web = web.slice(0, 9000) + '\n[…]';
return [{ json: { texto_web: lead.web ? web : '', paginas_leidas: lead.web ? 1 + subs.length : 0, color_marca: color } }];

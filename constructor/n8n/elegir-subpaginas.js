// Busca en la portada hasta 2 páginas del mismo dominio con servicios, tratamientos o carta.
// Siempre devuelve al menos un elemento (la portada) para que el flujo siga aunque no haya subpáginas.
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
const lead = $('Datos para web').first().json;
const r = $input.first().json || {};
const html = htmlDe(r);
let base = null;
try { base = new URL(lead.web); } catch (e) {}
const urls = [];
if (base && html) {
  const re = /<a\b[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  const CLAVE = /servici|tratamient|especialidad|terapia|carta|menu|men[uú]|tarifa|precio|clases|cursos|que-hacemos|nuestros/i;
  let m;
  while ((m = re.exec(html)) && urls.length < 2) {
    const texto = m[2].replace(/<[^>]+>/g, ' ');
    if (!CLAVE.test(m[1]) && !CLAVE.test(texto)) continue;
    try {
      const u = new URL(m[1], base);
      if (u.hostname !== base.hostname || /\.(pdf|jpe?g|png|webp|zip)$/i.test(u.pathname)) continue;
      u.hash = '';
      const s = u.toString();
      if (s !== base.toString() && !urls.includes(s)) urls.push(s);
    } catch (e) {}
  }
}
const lista = urls.length ? urls : [lead.web || 'https://klass-ai.tech/'];
return lista.map(url => ({ json: { url, extra: urls.length > 0 } }));

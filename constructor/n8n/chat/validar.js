// Entrada pública del chat de las demos. El navegador envía texto plano (sin preflight CORS) con JSON dentro.
const raw = $input.first().json.body;
let b = raw;
if (typeof raw === 'string') { try { b = JSON.parse(raw); } catch (e) { b = {}; } }
b = b || {};
const slug = String(b.slug || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 80);
const webId = /^[0-9a-f-]{36}$/i.test(String(b.web_id || '')) ? b.web_id : '';
if (!slug && !webId) throw new Error('Demo no indicada');
const mensajes = (Array.isArray(b.mensajes) ? b.mensajes : []).slice(-12)
  .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
  .map(m => ({ role: m.role, content: m.content.trim().slice(0, 600) }));
while (mensajes.length && mensajes[0].role !== 'user') mensajes.shift();
if (!mensajes.length || mensajes[mensajes.length - 1].role !== 'user') throw new Error('Falta el mensaje');
return [{ json: { slug, web_id: webId, mensajes } }];

// Entrada pública del chat de los agentes. El widget envía texto plano (sin preflight CORS) con JSON dentro.
const e = $input.first().json;
let b = e.body;
if (typeof b === 'string') { try { b = JSON.parse(b); } catch (x) { b = {}; } }
b = b || {};
const slug = String(b.slug || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 80);
if (!slug) throw new Error('Agente no indicado');
const mensajes = (Array.isArray(b.mensajes) ? b.mensajes : []).slice(-14)
  .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
  .map(m => ({ role: m.role, content: m.content.trim().slice(0, 600) }));
while (mensajes.length && mensajes[0].role !== 'user') mensajes.shift();
if (!mensajes.length || mensajes[mensajes.length - 1].role !== 'user') throw new Error('Falta el mensaje');
const h = e.headers || {};
const host = String(h['x-forwarded-host'] || h.host || '').toLowerCase().split(':')[0];
let origen = '';
try { origen = new URL(String(h.origin || h.referer || '')).hostname.toLowerCase(); } catch (x) {}
return [{ json: { slug, mensajes, origen, host } }];

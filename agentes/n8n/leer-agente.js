// Lee la respuesta de Claude, la valida y prepara la configuración del agente.
// Si algo falla, el agente se guarda con el error (y si ya existía, conserva su configuración anterior).
const prep = $('Preparar agente').first().json;
const l = prep.lead;
const r = $input.first().json;
const arr = v => Array.isArray(v) ? v : [];
const txt = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
let config = null, error = null;
try {
  if (r.error) throw new Error('Claude: ' + (typeof r.error === 'string' ? r.error : (r.error.message || JSON.stringify(r.error))));
  if (r.stop_reason === 'max_tokens') throw new Error('La respuesta de Claude salió cortada (sube max_tokens)');
  const text = ((r.content || []).find(c => c.type === 'text') || {}).text || '';
  if (!text.includes('{')) throw new Error('Claude no devolvió JSON');
  const c = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  config = {
    nombre_corto: txt(c.nombre_corto || l.nombre, 40),
    tono: c.tono === 'usted' ? 'usted' : 'tu',
    sanitario: c.sanitario === true,
    servicios_reales: c.servicios_reales === true,
    presentacion: txt(c.presentacion, 600),
    servicios: arr(c.servicios).slice(0, 12).map(s => ({ nombre: txt(s && s.nombre, 80), descripcion: txt(s && s.descripcion, 220), precio: s && s.precio ? txt(s.precio, 60) : null })).filter(s => s.nombre),
    faq: arr(c.faq).slice(0, 8).map(q => ({ pregunta: txt(q && q.pregunta, 160), respuesta: txt(q && q.respuesta, 400) })).filter(q => q.pregunta && q.respuesta),
    datos_utiles: arr(c.datos_utiles).slice(0, 10).map(x => txt(x, 200)).filter(Boolean),
    saludo: txt(c.saludo, 240),
    sugerencias: arr(c.sugerencias).slice(0, 3).map(x => txt(x, 40)).filter(Boolean),
    aviso_inicial: txt(c.aviso_inicial, 70),
    color: /^#[0-9a-f]{6}$/i.test(prep.color_marca || '') ? prep.color_marca : (/^#[0-9a-f]{3}$/i.test(prep.color_marca || '') ? '#' + prep.color_marca.slice(1).split('').map(x => x + x).join('') : null),
    paginas_leidas: prep.paginas_leidas,
  };
  const p = [];
  if (!config.saludo) p.push('falta el saludo');
  if (!config.servicios.length) p.push('no hay servicios');
  if (config.faq.length < 3) p.push('menos de 3 preguntas frecuentes');
  if (config.sugerencias.length < 2) p.push('menos de 2 sugerencias');
  const todo = JSON.stringify(config).toLowerCase();
  for (const [t, m] of [['testimonio', 'menciona testimonios'], ['garantiz', 'promete resultados garantizados'], ['100%', 'promesa del 100 %']]) if (todo.includes(t)) p.push('texto no permitido: ' + m);
  if (p.length) throw new Error('Configuración no válida: ' + p.join('; '));
} catch (e) { error = e.message; config = null; }

// Solo se captura una web pública http(s) con dominio (nunca IPs ni direcciones internas)
let web = '';
try { const u = new URL(prep.web_url); if (/^https?:$/.test(u.protocol) && /[a-z]/i.test(u.hostname.split('.').pop()) && u.hostname.includes('.')) web = u.toString(); } catch (e) {}
return [{ json: {
  negocio_id: l.negocio_id, lead_id: l.id, nombre: (config && config.nombre_corto) || l.nombre,   // para el enlace: /a/dra-matute-1a2b3c
  config: config ? JSON.stringify(config) : '',
  web_url: web, tiene_web: !!web && !error,
  modo_citas: l.reserva_online ? 'contacto' : 'calendario',   // si ya reserva con otro sistema, el agente capta contactos
  modelo_ia: prep.modelo, error_detalle: error || '',
} }];

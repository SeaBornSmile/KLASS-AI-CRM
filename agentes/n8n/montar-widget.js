// Devuelve widget.js con la configuración pública de este agente dentro (solo lo que el navegador necesita ver).
const WIDGET = /*@@WIDGET@@*/ '';
const a = $input.first().json || {};
let js;
if (!a.slug) {
  js = "/* Klass AI: asistente no disponible (no existe, está pausado o la demo ha caducado) */ console.warn('Klass AI: asistente no disponible');";
} else {
  const c = a.config && typeof a.config === 'object' ? a.config : (() => { try { return JSON.parse(a.config || '{}') } catch (e) { return {} } })();
  const pub = {
    slug: a.slug, nombre: c.nombre_corto || a.nombre, saludo: c.saludo || `Hola, soy el asistente de ${a.nombre}. ¿En qué te ayudo?`,
    sugerencias: Array.isArray(c.sugerencias) ? c.sugerencias.slice(0, 3) : [], aviso_inicial: c.aviso_inicial || '',
    color: c.color || null, telefono: a.telefono || '', citas: a.modo_citas === 'calendario', demo: a.estado !== 'Activo',
  };
  const conf = JSON.stringify(pub).replace(/</g, '\\u003c').split(String.fromCharCode(0x2028)).join('\\u2028').split(String.fromCharCode(0x2029)).join('\\u2029');
  js = WIDGET.replace('/*@@CONFIG@@*/ null', () => conf);   // con función: así un «$» del texto no se interpreta
}
return [{ json: { js } }];

// Página de muestra pública: demos.klass-ai.tech/a/<slug> (ordenador) y /a/<slug>/movil (dentro del marco de teléfono).
/*@@MUESTRA@@*/
const a = $input.first().json || {};
const vista = $('GET agente/:slug/:vista (pública)').first().json.params.vista === 'pmovil' ? 'movil' : 'ordenador';
const NO_DISPONIBLE = '<!DOCTYPE html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
  + '<meta name="robots" content="noindex"><title>Vista previa no disponible</title>'
  + '<body style="margin:0;min-height:100vh;display:grid;place-items:center;font:16px/1.5 system-ui,sans-serif;background:#f6f3f1;color:#222">'
  + '<main style="max-width:420px;padding:24px;text-align:center"><h1 style="font-size:24px">Esta vista previa ya no está disponible</h1>'
  + '<p>Las demostraciones de Klass AI caducan a los 30 días. Si quieres verla de nuevo, escríbenos.</p></main></body></html>';
const html = a.slug ? paginaMuestra({ agente: a, vista }) : NO_DISPONIBLE;
return [{ json: { html, ok: !!a.slug } }];

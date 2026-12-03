// Página de muestra del agente: SU web real (captura) con nuestro asistente funcionando encima.
// demos.klass-ai.tech/a/<slug>        → vista de ordenador (con botón para ver el móvil)
// demos.klass-ai.tech/a/<slug>/movil  → solo la captura móvil + asistente (va dentro del marco de teléfono)
// Sin dependencias: se pega tal cual en un nodo Code de n8n.

function escMuestra(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function paginaMuestra({ agente, vista = 'ordenador', base = '' }) {
  const a = agente || {};
  const c = a.config && typeof a.config === 'object' ? a.config : (() => { try { return JSON.parse(a.config || '{}'); } catch (e) { return {}; } })();
  const nombre = c.nombre_corto || a.nombre || 'este negocio';
  const slug = String(a.slug || '').replace(/[^a-z0-9-]/g, '');
  const img = a.captura && /^[A-Za-z0-9+/=\s]+$/.test(a.captura) ? 'data:image/jpeg;base64,' + a.captura.replace(/\s/g, '') : '';
  let dominio = '';
  try { dominio = new URL(a.web_url).hostname.replace(/^www\./, ''); } catch (e) {}
  const widget = `<script src="${escMuestra(base)}/widget.js?a=${slug}" async></script>`;
  const head = (titulo, extra) => `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex, nofollow, noarchive"><title>${escMuestra(titulo)}</title>
<style>${extra}</style></head>`;
  // Web de relleno si no hay captura (no tiene web o no se pudo leer)
  const relleno = (movil) => `<div class="relleno${movil ? ' m' : ''}" role="img" aria-label="Web de ejemplo de ${escMuestra(nombre)}">
  <div class="r-top"><b>${escMuestra(nombre)}</b><span></span><span></span><span></span></div>
  <div class="r-hero"><i style="width:70%"></i><i style="width:45%"></i><em></em></div>
  <div class="r-grid"><div></div><div></div><div></div></div>
  <div class="r-txt"><i style="width:90%"></i><i style="width:80%"></i><i style="width:60%"></i></div></div>`;
  const cssRelleno = `.relleno{background:#fff;min-height:900px;padding:0 0 60px;font-family:system-ui,sans-serif;color:#222}
.r-top{display:flex;align-items:center;gap:18px;padding:22px 40px;border-bottom:1px solid #eee}.r-top b{font-size:20px;margin-right:auto}.r-top span{width:70px;height:10px;border-radius:6px;background:#e6e6e6}
.r-hero{padding:90px 40px;background:linear-gradient(135deg,#f3f1ee,#e9e6e1);display:grid;gap:16px}.r-hero i{display:block;height:26px;border-radius:8px;background:#d6d2cc}.r-hero em{display:block;width:160px;height:46px;border-radius:999px;background:#bdb7ae;margin-top:12px}
.r-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px;padding:50px 40px}.r-grid div{height:170px;border-radius:14px;background:#f1efec}
.r-txt{padding:0 40px;display:grid;gap:12px}.r-txt i{display:block;height:12px;border-radius:6px;background:#ebe8e4}
.relleno.m .r-top{padding:16px 18px}.relleno.m .r-top span{display:none}.relleno.m .r-hero{padding:60px 18px}.relleno.m .r-grid{grid-template-columns:1fr;padding:30px 18px}.relleno.m .r-txt{padding:0 18px}`;

  if (vista === 'movil') {
    return head(`${nombre} · móvil`, `html,body{margin:0;background:#fff}img{display:block;width:100%;height:auto}${cssRelleno}`) + `
<body>${img ? `<img src="${img}" alt="Web de ${escMuestra(nombre)} en el móvil">` : relleno(true)}
${widget}
</body></html>`;
  }

  const css = `*{box-sizing:border-box}html,body{margin:0}body{background:#e8e5e1;font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1b1b1b}
.bar{position:sticky;top:0;z-index:20;background:#141414;color:#fff;display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px;padding:10px max(2vw,14px)}
.marca{font:800 20px/1 system-ui,sans-serif;letter-spacing:-.3px}.marca b{color:#ff4a1c}
.bar p{margin:0;flex:1 1 320px;font-size:14px;color:#e6e6e6}.bar p strong{color:#fff}
.tog{display:flex;background:#2b2b2b;border-radius:999px;padding:3px}
.tog button{border:0;background:none;color:#ddd;padding:8px 16px;border-radius:999px;font:600 14px system-ui,sans-serif;cursor:pointer;min-height:38px}
.tog button[aria-pressed="true"]{background:#fff;color:#141414}
.tog button:focus-visible{outline:3px solid #ff4a1c;outline-offset:2px}
.escena{padding:22px max(2vw,14px) 120px}
.nav{max-width:1280px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.16)}
.chrome{height:40px;background:#f2f2f2;display:flex;align-items:center;gap:7px;padding:0 14px;border-bottom:1px solid #ddd}
.chrome i{width:11px;height:11px;border-radius:50%;background:#ff5f57}.chrome i:nth-child(2){background:#febc2e}.chrome i:nth-child(3){background:#28c840}
.url{flex:1;max-width:520px;margin-left:12px;background:#fff;border:1px solid #e3e3e3;border-radius:7px;height:26px;font-size:13px;color:#555;display:flex;align-items:center;padding:0 10px;white-space:nowrap;overflow:hidden}
.nav img{display:block;width:100%;height:auto}
.movil{display:none;justify-content:center}
.tel{width:min(390px,100%);height:min(800px,calc(100vh - 120px));border:12px solid #141414;border-radius:44px;overflow:hidden;background:#fff;box-shadow:0 18px 50px rgba(0,0,0,.25)}
.tel iframe{width:100%;height:100%;border:0;display:block}
body.vm .nav{display:none}body.vm .movil{display:flex}
.nota{max-width:1280px;margin:18px auto 0;font-size:13.5px;color:#555;text-align:center}
${cssRelleno}
@media (max-width:700px){.r-top span{display:none}.r-hero{padding:60px 18px}.r-grid{grid-template-columns:1fr;padding:30px 18px}.r-txt,.r-top{padding-left:18px;padding-right:18px}.chrome{display:none}.escena{padding:0 0 100px}.nav{border-radius:0}.tog{display:none}}`;
  return head(`Asistente con IA para ${nombre} · Vista previa de Klass AI`, css) + `
<body>
<div class="bar">
  <span class="marca">Klass<b>AI</b></span>
  <p><strong>Así funcionaría un asistente con IA en la web de ${escMuestra(nombre)}.</strong> Pruébalo: pregúntale por un servicio, el horario o pide cita.</p>
  <div class="tog" role="group" aria-label="Ver en"><button type="button" id="vO" aria-pressed="true">Ordenador</button><button type="button" id="vM" aria-pressed="false">Móvil</button></div>
</div>
<main class="escena">
  <div class="nav">
    <div class="chrome" aria-hidden="true"><i></i><i></i><i></i><span class="url">${escMuestra(dominio || 'tu-web.es')}</span></div>
    ${img ? `<img src="${img}" alt="Captura de la web actual de ${escMuestra(nombre)}">` : relleno(false)}
  </div>
  <div class="movil"><div class="tel"><iframe title="Vista en el móvil" loading="lazy" data-src="${escMuestra(base)}/a/${slug}/movil"></iframe></div></div>
  <p class="nota">${img ? `Imagen de la web actual de ${escMuestra(nombre)}${dominio ? ` (${escMuestra(dominio)})` : ''}, tomada para esta vista previa. ` : ''}El asistente responde con la información pública del negocio. Es una demostración preparada por Klass AI: las citas y los datos que dejes se guardan solo como prueba.</p>
</main>
${widget}
<script>
(function(){
  var o=document.getElementById('vO'),m=document.getElementById('vM'),f=document.querySelector('.tel iframe');
  function ver(movil){document.body.classList.toggle('vm',movil);o.setAttribute('aria-pressed',String(!movil));m.setAttribute('aria-pressed',String(movil));
    if(movil&&!f.src)f.src=f.getAttribute('data-src');if(window.KlassAI){window.KlassAI.cerrar();window.KlassAI.ocultar(movil);}}
  o.onclick=function(){ver(false)};m.onclick=function(){ver(true)};
})();
</script>
</body></html>`;
}

if (typeof module !== 'undefined') module.exports = { paginaMuestra };

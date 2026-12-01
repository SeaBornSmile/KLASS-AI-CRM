// Klass AI · Constructor de webs demo
// renderDemo(datos) -> HTML completo de la demo (string). Función pura, sin dependencias:
// se usa igual en Node (pruebas) y pegada en un nodo Code de n8n.
//
// Reparto de responsabilidades (importante):
//  - Los HECHOS (nombre, teléfono, dirección, horario, valoración, mapa) salen de la base de datos.
//  - Claude solo escribe TEXTOS de marketing en `contenido` (ver constructor/esquema-contenido.md).
//  - Todo lo que viene de fuera se escapa: nunca se inserta HTML de la BD ni de Claude.

const ESTILOS = {
  elegante: { fuentes: 'Cormorant+Garamond:wght@500;600&family=Manrope:wght@400;500;700', titulo: "'Cormorant Garamond', Georgia, serif", texto: "Manrope, system-ui, sans-serif",
    bg: '#fbf9f8', ink: '#221d20', suave: '#f2ebe8', linea: '#e4dbd7', acento: '#7a4a5c', acentoInk: '#ffffff', oscuro: '#2a2125', escala: 1.06 },
  moderno: { fuentes: 'Sora:wght@600;700&family=Inter:wght@400;500;700', titulo: "Sora, system-ui, sans-serif", texto: "Inter, system-ui, sans-serif",
    bg: '#ffffff', ink: '#12161c', suave: '#eef2f6', linea: '#dde3ea', acento: '#2457e6', acentoInk: '#ffffff', oscuro: '#111827', escala: 1 },
  calido: { fuentes: 'Outfit:wght@600;700&family=Nunito+Sans:wght@400;600;700', titulo: "Outfit, system-ui, sans-serif", texto: "'Nunito Sans', system-ui, sans-serif",
    bg: '#fffaf5', ink: '#2c231e', suave: '#f6ebe0', linea: '#eadbcc', acento: '#b85c3e', acentoInk: '#ffffff', oscuro: '#33261f', escala: 1 },
};

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const arr = v => Array.isArray(v) ? v : (typeof v === 'string' ? (() => { try { const x = JSON.parse(v); return Array.isArray(x) ? x : []; } catch (e) { return []; } })() : []);
const digitos = t => String(t || '').replace(/[^\d+]/g, '');
const esMovil = t => /^(\+?34)?[67]\d{8}$/.test(digitos(t));
const fmtRating = r => r == null ? null : Number(r).toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const foto = (id, w) => `https://images.unsplash.com/${encodeURIComponent(id)}?auto=format&fit=crop&w=${w}&q=75`;
const urlSegura = u => /^https?:\/\//i.test(String(u || '')) ? String(u) : null;

function elegirFotos(fotos) {
  const f = arr(fotos);
  const por = p => f.filter(x => x.papel === p);
  const hero = por('hero')[0] || f[0];
  const resto = f.filter(x => x !== hero);
  return { hero, servicios: por('servicio'), ambiente: por('ambiente')[0] || resto[0], espacio: por('espacio')[0] || resto[1] };
}

// Color de marca de su web: solo si es legible con texto blanco (contraste >= 4.5)
function colorUsable(hex) {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || '').trim()); if (!m) return null;
  let h = m[1]; if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const [r, g, b] = [0, 2, 4].map(i => lin(parseInt(h.slice(i, i + 2), 16)));
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (L + 0.05) >= 4.5 ? '#' + h.toLowerCase() : null;
}

function renderDemo({ negocio = {}, auditoria = {}, contenido = {}, fotos = [], estilo, colorMarca, agencia = 'Klass AI' }) {
  const base = ESTILOS[estilo || contenido.estilo] || ESTILOS.elegante;
  const marca = colorUsable(colorMarca);
  const E = marca ? { ...base, acento: marca } : base;
  const c = contenido, n = negocio;
  const F = elegirFotos(fotos);
  const nombre = c.nombre_corto || n.nombre || 'Tu negocio';
  const tel = n.telefono || null, telHref = tel ? 'tel:' + digitos(tel) : null;
  const wa = tel && esMovil(tel) ? 'https://wa.me/' + digitos(tel).replace(/^\+?(34)?/, '34') + '?text=' + encodeURIComponent(`Hola, quería pedir información sobre ${nombre}`) : null;
  const rating = fmtRating(n.rating), resenas = n.num_resenas ? Number(n.num_resenas) : null;
  const mapsUrl = urlSegura(n.google_maps_url) || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([n.nombre, n.direccion].filter(Boolean).join(' '));
  const mapaEmbed = 'https://maps.google.com/maps?q=' + encodeURIComponent(n.lat && n.lng ? `${n.lat},${n.lng}` : [n.nombre, n.direccion].filter(Boolean).join(' ')) + '&z=16&output=embed';
  const horario = arr(n.horario);
  const servicios = arr(c.servicios).slice(0, 6);
  const faq = arr(c.faq).slice(0, 6);
  const beneficios = arr(c.beneficios).slice(0, 4);
  const puntos = arr(c.problema && c.problema.puntos).slice(0, 3);
  const webActual = urlSegura(n.web);
  // Si ya tiene reservas online, se respeta: el botón lleva a su web, no a un sistema nuevo.
  const tieneReservas = !!auditoria.reserva_online;
  const ctaTexto = (c.hero && c.hero.cta) || 'Pedir cita';
  const ctaHref = '#cita';
  const ejemplo = '<p class="nota">Texto de ejemplo: en la web definitiva irán tus servicios y tus palabras.</p>';
  const notaServicios = c.servicios_reales ? '<p class="nota">Servicios tomados de tu web actual. Las descripciones son una propuesta: las revisamos contigo.</p>' : ejemplo;

  const estrellas = rating ? `<span class="est" aria-hidden="true">★★★★★</span>` : '';
  const chatData = {
    nombre, tel, wa, horario, direccion: n.direccion || '', mapsUrl,
    saludo: (c.chatbot && c.chatbot.saludo) || `Hola, soy el asistente de ${nombre}. ¿En qué te ayudo?`,
    respuestas: arr(c.chatbot && c.chatbot.respuestas).slice(0, 6).map(r => ({ p: String(r.pregunta || ''), r: String(r.respuesta || '') })),
    servicios: servicios.map(s => String(s.nombre || '')),
  };

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow, noarchive">
<title>${esc((c.seo && c.seo.title) || nombre)} · Propuesta de ${esc(agencia)}</title>
<meta name="description" content="${esc((c.seo && c.seo.description) || '')}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=${E.fuentes}&display=swap" rel="stylesheet">
<style>
/* Plantilla única con tres estilos (elegante, moderno, cálido) por variables. */
:root{--bg:${E.bg};--ink:${E.ink};--suave:${E.suave};--linea:${E.linea};--ac:${E.acento};--aci:${E.acentoInk};--osc:${E.oscuro};--ft:${E.titulo};--fx:${E.texto};--k:${E.escala};color-scheme:light}
*{box-sizing:border-box;min-width:0}
html{scroll-behavior:smooth;scroll-padding-top:84px}
body{margin:0;background:var(--bg);color:var(--ink);font:15.5px/1.6 var(--fx);overflow-x:clip;-webkit-font-smoothing:antialiased}
img{display:block;max-width:100%}
a{color:inherit}
h1,h2,h3{font-family:var(--ft);font-weight:600;line-height:1.08;margin:0;text-wrap:balance;letter-spacing:-.01em}
h1{font-size:calc(clamp(32px,4.2vw,50px)*var(--k))}
h2{font-size:calc(clamp(26px,2.8vw,36px)*var(--k))}
h3{font-size:calc(19px*var(--k))}
p{margin:0}
.wrap{max-width:1180px;margin:0 auto;padding:0 max(5vw,18px)}
.band{padding:clamp(40px,5vw,72px) 0}
.sub{color:color-mix(in srgb,var(--ink) 72%,transparent)}
.nota{font-size:13px;color:color-mix(in srgb,var(--ink) 55%,transparent);margin-top:18px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 20px;border-radius:999px;font-weight:700;font-size:14.5px;text-decoration:none;border:1.5px solid transparent;cursor:pointer;font-family:var(--fx);transition:transform .15s,background .15s}
.btn:hover{transform:translateY(-1px)}
.btn:focus-visible,a:focus-visible,button:focus-visible,summary:focus-visible,input:focus-visible,textarea:focus-visible{outline:3px solid color-mix(in srgb,var(--ac) 55%,transparent);outline-offset:2px}
.pri{background:var(--ac);color:var(--aci)}
.sec{border-color:currentColor;background:transparent}
/* Aviso de demo: siempre visible, no se puede quitar desde la plantilla */
.demo{background:var(--osc);color:#fff;font-size:13.5px;text-align:center;padding:9px 16px;line-height:1.4}
.demo b{font-weight:700}.demo a{color:#fff;text-underline-offset:3px}
header{position:sticky;top:0;z-index:20;background:color-mix(in srgb,var(--bg) 92%,transparent);backdrop-filter:blur(10px);border-bottom:1px solid var(--linea)}
.nav{display:flex;align-items:center;gap:24px;min-height:60px}
.marca{font-family:var(--ft);font-weight:600;font-size:calc(20px*var(--k));text-decoration:none;line-height:1.1;margin-right:auto}
.nav nav{display:flex;gap:20px;font-size:14px}
.nav nav a{text-decoration:none;color:color-mix(in srgb,var(--ink) 78%,transparent)}
.nav nav a:hover{color:var(--ink)}
.nav .btn{min-height:38px;padding:0 16px;font-size:13.5px}
/* Hero */
.hero{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);min-height:min(64vh,540px)}
.hero-t{display:flex;flex-direction:column;justify-content:center;gap:16px;padding:clamp(32px,4vw,60px) clamp(20px,4vw,56px) clamp(32px,4vw,60px) max(5vw,18px);max-width:640px;margin-left:auto;width:100%}
.hero-t .lead{font-size:clamp(15.5px,1.3vw,17px);max-width:34em}
.chip{display:inline-flex;align-items:center;gap:8px;align-self:flex-start;background:var(--suave);border-radius:999px;padding:7px 14px;font-size:14px;font-weight:600;text-decoration:none}
.est{color:#d39b2a;letter-spacing:1px}
.acc{display:flex;flex-wrap:wrap;gap:12px;margin-top:4px}
.hero-f{position:relative;background:var(--suave) center/cover no-repeat}
.hero-f::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,var(--bg) 0,transparent 18%)}
.datos{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border-top:1px solid var(--linea);border-bottom:1px solid var(--linea)}
.datos div{padding:14px max(2vw,14px);border-right:1px solid var(--linea);font-size:13.5px}
.datos div:last-child{border-right:0}
.datos b{display:block;font-family:var(--ft);font-size:calc(17px*var(--k));font-weight:600;margin-bottom:2px}
/* Problema / solución */
.dos{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:clamp(28px,4vw,64px);align-items:center}
.lista{list-style:none;padding:0;margin:18px 0 0;display:grid;gap:10px}
.lista li{display:grid;grid-template-columns:28px minmax(0,1fr);gap:12px;align-items:start}
.lista svg{margin-top:3px}
.marco{border-radius:18px;overflow:hidden;aspect-ratio:4/3;max-height:380px;background:var(--suave) center/cover no-repeat}
.solucion{background:var(--suave)}
/* Servicios */
.cab{display:flex;justify-content:space-between;align-items:end;gap:20px;flex-wrap:wrap;margin-bottom:26px}
.cab p{max-width:30em}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.card{background:#fff;border:1px solid var(--linea);border-radius:20px;overflow:hidden;display:flex;flex-direction:column}
.card .ft{aspect-ratio:16/9;background:var(--suave) center/cover no-repeat}
.card .cx{padding:16px 18px 18px;display:grid;gap:6px}
.card p{font-size:14px}
/* Beneficios */
.ben{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:22px;margin-top:32px}
.ben div{border-top:2px solid var(--ink);padding-top:14px;display:grid;gap:6px}
.ben p{font-size:14px}
/* Prueba social */
.social{background:var(--osc);color:#fff;text-align:center}
.social .big{font-family:var(--ft);font-size:calc(clamp(52px,6vw,72px)*var(--k));line-height:1;font-weight:600}
.social .est{font-size:20px;display:block;margin:6px 0 10px}
.social p{color:rgba(255,255,255,.82);max-width:34em;margin:0 auto}
.social .btn{margin-top:18px;color:#fff}
/* Oferta */
.oferta{background:var(--ac);color:var(--aci)}
.oferta .wrap{display:flex;justify-content:space-between;align-items:center;gap:28px;flex-wrap:wrap}
.oferta p{max-width:36em;opacity:.92;margin-top:10px}
.oferta .btn{background:var(--aci);color:var(--ac)}
.oferta .nota{color:inherit;opacity:.75}
/* FAQ */
.faq{max-width:820px}
details{border-bottom:1px solid var(--linea)}
summary{list-style:none;cursor:pointer;padding:15px 40px 15px 0;font-weight:700;font-size:15.5px;position:relative}
summary::-webkit-details-marker{display:none}
summary::after{content:"+";position:absolute;right:6px;top:9px;font-size:24px;font-weight:400;transition:transform .2s}
details[open] summary::after{transform:rotate(45deg)}
details p{padding:0 0 16px;max-width:40em}
/* Contacto */
.contacto{background:var(--suave)}
.ct{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:clamp(28px,5vw,72px);align-items:start}
.hor{width:100%;border-collapse:collapse;margin:16px 0 20px;font-size:14px}
.hor td{padding:6px 0;border-bottom:1px solid var(--linea)}
.hor td:last-child{text-align:right;white-space:nowrap}
.hor tr.hoy td{font-weight:700}
.mapa{border-radius:20px;overflow:hidden;border:1px solid var(--linea);aspect-ratio:4/3;background:#ddd}
.mapa iframe{width:100%;height:100%;border:0}
form{display:grid;gap:10px;margin-top:20px;background:#fff;border-radius:16px;padding:18px;border:1px solid var(--linea)}
label{font-size:14px;font-weight:600;display:grid;gap:6px}
input,textarea{font:16px var(--fx);padding:10px 12px;border:1px solid var(--linea);border-radius:12px;background:var(--bg);color:var(--ink)}
.ok{font-size:14.5px;color:var(--ac);font-weight:600}
footer{padding:36px 0 110px;font-size:14px}
footer .wrap{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}
/* Flotantes */
.wa{position:fixed;left:18px;bottom:18px;z-index:30;width:56px;height:56px;border-radius:50%;background:#25d366;display:grid;place-items:center;box-shadow:0 8px 24px rgba(0,0,0,.18)}
.bot-b{position:fixed;right:18px;bottom:18px;z-index:30;border:0;background:var(--ink);color:var(--bg);border-radius:999px;min-height:48px;padding:0 18px;font:700 14px var(--fx);display:flex;align-items:center;gap:10px;box-shadow:0 8px 24px rgba(0,0,0,.2);cursor:pointer}
.bot{position:fixed;right:18px;bottom:84px;z-index:31;width:min(370px,calc(100vw - 36px));max-height:min(560px,calc(100vh - 120px));background:#fff;color:#1b1b1b;border-radius:20px;box-shadow:0 18px 50px rgba(0,0,0,.25);display:flex;flex-direction:column;overflow:hidden}
.bot[hidden]{display:none}
.bot-h{background:var(--ink);color:var(--bg);padding:14px 16px;display:flex;justify-content:space-between;align-items:center;gap:10px}
.bot-h small{display:block;opacity:.75;font-size:12.5px}
.bot-h button{background:none;border:0;color:inherit;font-size:24px;cursor:pointer;min-width:44px;min-height:44px}
.msgs{padding:14px;overflow-y:auto;display:grid;gap:10px;flex:1;background:#f7f7f7}
.m{max-width:86%;padding:10px 13px;border-radius:14px;font-size:14.5px;line-height:1.45;white-space:pre-line}
.m.b{background:#fff;border:1px solid #e6e6e6;justify-self:start}
.m.u{background:var(--ac);color:var(--aci);justify-self:end}
.chips{display:flex;flex-wrap:nowrap;overflow-x:auto;gap:8px;padding:10px 14px;border-top:1px solid #eee;scrollbar-width:thin}
.chips button{flex:none}
.chips button{border:1px solid #ddd;background:#fff;border-radius:999px;padding:9px 13px;font:600 13.5px var(--fx);cursor:pointer;min-height:40px;color:#1b1b1b}
.bot-av{font-size:12px;color:#666;padding:0 14px 10px}
.bot-in{display:flex;gap:8px;padding:10px 14px;border-top:1px solid #eee;background:#fff;margin:0;border-radius:0;border-left:0;border-right:0;border-bottom:0}
.bot-in input{flex:1;font:15px var(--fx);padding:10px 12px;border:1px solid #ddd;border-radius:999px;background:#fff;color:#1b1b1b}
.bot-in button{border:0;background:var(--ac);color:var(--aci);border-radius:50%;width:42px;height:42px;cursor:pointer;font-size:16px}
.m.esc{opacity:.6;font-style:italic}
.chips button.slot{border-color:var(--ac);color:var(--ac)}
@media(max-width:900px){
  .nav nav{display:none}
  .hero{grid-template-columns:minmax(0,1fr);min-height:0}
  .hero-f{order:-1;aspect-ratio:16/11}
  .hero-f::after{background:linear-gradient(0deg,var(--bg) 0,transparent 30%)}
  .hero-t{padding-top:8px;max-width:none}
  .dos,.ct{grid-template-columns:minmax(0,1fr)}
  .marco{aspect-ratio:16/11}
  .grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .ben{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(max-width:600px){
  .grid,.ben{grid-template-columns:minmax(0,1fr)}
  .datos{grid-template-columns:minmax(0,1fr)}
  .datos div{border-right:0;border-bottom:1px solid var(--linea)}
  .datos div:last-child{border-bottom:0}
  .acc .btn{flex:1 1 100%}
  .nav .btn{display:none}
  .bot-b span{display:none}.bot-b{padding:0 16px}
}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}.btn,summary::after{transition:none}}
</style>
</head>
<body>
<div class="demo" role="note"><b>Propuesta de diseño</b> preparada por ${esc(agencia)} para ${esc(n.nombre || nombre)}. No es su web oficial${webActual ? ` · <a href="${esc(webActual)}" rel="nofollow noopener">ver su web actual</a>` : ''}.</div>
<header><div class="wrap nav">
  <a class="marca" href="#inicio">${esc(nombre)}</a>
  <nav aria-label="Secciones"><a href="#servicios">${esc(c.etiqueta_servicios || 'Tratamientos')}</a><a href="#opiniones">Opiniones</a><a href="#preguntas">Preguntas</a><a href="#contacto">Contacto</a></nav>
  <a class="btn pri" href="${ctaHref}">${esc(ctaTexto)}</a>
</div></header>

<main id="inicio">
<section class="hero">
  <div class="hero-t">
    ${rating ? `<a class="chip" href="${esc(mapsUrl)}" rel="nofollow noopener">${estrellas} ${esc(rating)} en Google${resenas ? ` · ${resenas} reseñas` : ''}</a>` : ''}
    <h1>${esc(c.hero && c.hero.titular)}</h1>
    <p class="lead sub">${esc(c.hero && c.hero.subtitulo)}</p>
    <div class="acc">
      <a class="btn pri" href="${ctaHref}">${esc(ctaTexto)}</a>
      ${tel ? `<a class="btn sec" href="${esc(telHref)}">Llamar · ${esc(tel)}</a>` : ''}
    </div>
  </div>
  <div class="hero-f" role="img" aria-label="${esc(F.hero && F.hero.alt)}" style="background-image:url('${F.hero ? foto(F.hero.id, 1600) : ''}')"></div>
</section>

<div class="wrap"><div class="datos">
  <div><b>${rating ? esc(rating) + ' ★' : esc(c.dato_confianza || 'Atención cercana')}</b>${rating ? `Valoración media en Google${resenas ? `, ${resenas} reseñas` : ''}` : ''}</div>
  <div><b>${esc(n.municipio || '')}</b>${esc(n.direccion || '')}</div>
  <div><b id="hoyT">Horario</b><span id="hoyD">${horario.length ? 'Consulta el horario abajo' : 'Llámanos para consultar'}</span></div>
</div></div>

<section class="band"><div class="wrap dos">
  <div>
    <h2>${esc(c.problema && c.problema.titulo)}</h2>
    <p class="sub" style="margin-top:18px">${esc(c.problema && c.problema.texto)}</p>
    <ul class="lista">${puntos.map(p => `<li><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="none" stroke="currentColor" stroke-opacity=".35"/><path d="M8 12h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span>${esc(p)}</span></li>`).join('')}</ul>
  </div>
  <div class="marco" role="img" aria-label="${esc(F.espacio && F.espacio.alt)}" style="background-image:url('${F.espacio ? foto(F.espacio.id, 1000) : ''}')"></div>
</div></section>

<section class="band solucion"><div class="wrap dos">
  <div class="marco" role="img" aria-label="${esc(F.ambiente && F.ambiente.alt)}" style="background-image:url('${F.ambiente ? foto(F.ambiente.id, 1000) : ''}')"></div>
  <div>
    <h2>${esc(c.solucion && c.solucion.titulo)}</h2>
    <p class="sub" style="margin-top:18px">${esc(c.solucion && c.solucion.texto)}</p>
    <div class="acc" style="margin-top:28px"><a class="btn pri" href="${ctaHref}">${esc(ctaTexto)}</a></div>
  </div>
</div></section>

<section class="band" id="servicios"><div class="wrap">
  <div class="cab"><h2>${esc(c.titulo_servicios || 'Tratamientos')}</h2><p class="sub">${esc(c.intro_servicios || '')}</p></div>
  <div class="grid">${servicios.map((s, i) => {
    const f = i < 3 ? F.servicios[i] : null;   // fotos solo en la primera fila: filas uniformes
    return `<article class="card">${f ? `<div class="ft" role="img" aria-label="${esc(f.alt)}" style="background-image:url('${foto(f.id, 800)}')"></div>` : ''}<div class="cx"><h3>${esc(s.nombre)}</h3><p class="sub">${esc(s.descripcion)}</p></div></article>`;
  }).join('')}</div>
  ${notaServicios}
  <div class="ben">${beneficios.map(b => `<div><h3>${esc(b.titulo)}</h3><p class="sub">${esc(b.texto)}</p></div>`).join('')}</div>
</div></section>

${rating ? `<section class="band social" id="opiniones"><div class="wrap">
  <div class="big">${esc(rating)}</div><span class="est" aria-label="${esc(rating)} de 5">★★★★★</span>
  <p>Valoración media de ${resenas ? `${resenas} pacientes y clientes` : 'sus clientes'} en Google. Lee lo que dicen directamente en su ficha.</p>
  <a class="btn sec" href="${esc(mapsUrl)}" rel="nofollow noopener">Ver las reseñas en Google</a>
</div></section>` : ''}

<section class="band oferta"><div class="wrap">
  <div><h2>${esc(c.oferta && c.oferta.titulo)}</h2><p>${esc(c.oferta && c.oferta.texto)}</p><p class="nota">Oferta de ejemplo: solo aparecerá si tú decides hacer una.</p></div>
  <a class="btn" href="${ctaHref}">${esc(ctaTexto)}</a>
</div></section>

<section class="band" id="preguntas"><div class="wrap faq">
  <h2 style="margin-bottom:22px">Preguntas frecuentes</h2>
  ${faq.map(q => `<details><summary>${esc(q.pregunta)}</summary><p class="sub">${esc(q.respuesta)}</p></details>`).join('')}
  ${ejemplo}
</div></section>

<section class="band contacto" id="contacto"><div class="wrap ct">
  <div id="cita">
    <h2>${esc(c.cta_final && c.cta_final.titulo)}</h2>
    <p class="sub" style="margin-top:14px">${esc(c.cta_final && c.cta_final.texto)}</p>
    ${horario.length ? `<table class="hor" aria-label="Horario">${horario.map((h, i) => { const [d, ...r] = String(h).split(':'); return `<tr data-d="${i}"><td>${esc(d.charAt(0).toUpperCase() + d.slice(1))}</td><td>${esc(r.join(':').trim())}</td></tr>`; }).join('')}</table>` : ''}
    <div class="acc">
      ${tieneReservas && webActual ? `<a class="btn pri" href="${esc(webActual)}" rel="nofollow noopener">Reservar online</a>` : ''}
      ${tel ? `<a class="btn ${tieneReservas ? 'sec' : 'pri'}" href="${esc(telHref)}">Llamar · ${esc(tel)}</a>` : ''}
      ${wa ? `<a class="btn sec" href="${esc(wa)}" rel="nofollow noopener">WhatsApp</a>` : ''}
      <a class="btn sec" href="${esc(mapsUrl)}" rel="nofollow noopener">Cómo llegar</a>
    </div>
    ${!tieneReservas ? `<form id="fCita" novalidate>
      <label>Nombre<input name="n" autocomplete="name" required></label>
      <label>Teléfono<input name="t" type="tel" autocomplete="tel" required></label>
      <label>¿Qué te interesa?<textarea name="m" rows="3"></textarea></label>
      <button class="btn pri" type="submit">Solicitar cita</button>
      <p class="ok" id="fOk" hidden>Esto es una demo: en la web real, tu solicitud le llegaría al momento a ${esc(nombre)}.</p>
    </form>` : ''}
  </div>
  <div class="mapa"><iframe title="Mapa de ${esc(nombre)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="${esc(mapaEmbed)}"></iframe></div>
</div></section>
</main>

<footer><div class="wrap">
  <span>© ${esc(n.nombre || nombre)} · ${esc(n.direccion || '')}</span>
  <span>Aviso legal y privacidad: pendientes · Diseño: ${esc(agencia)}</span>
</div></footer>

${wa ? `<a class="wa" href="${esc(wa)}" rel="nofollow noopener" aria-label="Escribir por WhatsApp"><svg width="28" height="28" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.3-.8-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.4.6-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.6-.1l2 1c.3.1.5.2.5.3.1.2.1.7-.1 1.3Z"/></svg></a>` : ''}
<button class="bot-b" id="botB" aria-expanded="false" aria-controls="bot"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/></svg><span>¿Te ayudo?</span></button>
<div class="bot" id="bot" hidden role="dialog" aria-label="Asistente de ${esc(nombre)}">
  <div class="bot-h"><div><b>${esc(nombre)}</b><small>Asistente automático · demo</small></div><button id="botX" aria-label="Cerrar">×</button></div>
  <div class="msgs" id="msgs" aria-live="polite"></div>
  <div class="chips" id="chips"></div>
  <div class="bot-in" id="botF"><input id="botI" autocomplete="off" maxlength="500" placeholder="Escribe tu pregunta…" aria-label="Escribe tu pregunta" enterkeyhint="send"><button type="button" id="botS" aria-label="Enviar">➤</button></div>
  <div class="bot-av">Asistente automático (IA) de demostración: las citas se guardan en un calendario de pruebas.</div>
</div>
<script type="application/json" id="chatData">${JSON.stringify(chatData).replace(/</g, '\\u003c')}</script>
<script>
{
const D = JSON.parse(document.getElementById('chatData').textContent);
const $ = s => document.querySelector(s);
// Horario de hoy (Google ordena de lunes a domingo)
const hoy = (new Date().getDay() + 6) % 7;
const fila = document.querySelector('.hor tr[data-d="' + hoy + '"]');
if (fila) { fila.classList.add('hoy'); $('#hoyT').textContent = 'Hoy'; $('#hoyD').textContent = fila.cells[1].textContent; }
// Formulario de demo: no envía nada
const f = $('#fCita');
if (f) { f.addEventListener('submit', e => { e.preventDefault(); $('#fOk').hidden = false; }); f.querySelector('button').addEventListener('click', e => { e.preventDefault(); $('#fOk').hidden = false; }); }
// Asistente: IA con reservas (chat de las demos en n8n). Si no hay conexión, respuestas fijas.
const msgs = $('#msgs'), chips = $('#chips'), bot = $('#bot'), botB = $('#botB'), inp = $('#botI');
const add = (t, quien) => { const d = document.createElement('div'); d.className = 'm ' + quien; d.textContent = t; msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; return d; };
const fijas = [
  { p: 'Tratamientos', r: D.servicios.length ? 'Trabajamos, entre otros:\\n• ' + D.servicios.join('\\n• ') : 'Cuéntanos qué te interesa y te orientamos.' },
  { p: 'Horario', r: D.horario.length ? D.horario.join('\\n') : 'Llámanos y te lo confirmamos.' },
  { p: 'Dónde estáis', r: D.direccion ? D.direccion + '\\nEn la sección de contacto tienes el mapa y el botón «Cómo llegar».' : 'Tienes el mapa en la sección de contacto.' },
  { p: 'Pedir cita', r: 'Puedes pedir cita ' + [D.tel ? 'llamando al ' + D.tel : null, D.wa ? 'por WhatsApp' : null, 'con el formulario de esta página'].filter(Boolean).join(', ') + '.' },
].concat(D.respuestas.filter(x => x.p && x.r));
const slug = (location.pathname.split('/').filter(Boolean)[0] || '').replace(/[^a-z0-9-]/gi, '');
const API = window.__KLASS_API || (/^https?:/.test(location.protocol) ? location.origin + '/api/chat' : null);
const webId = window.__KLASS_WEB_ID || '';
let conIA = !!API && !!(slug || webId);
const hist = [];
let ocupado = false;
function chipsBase() {
  chips.innerHTML = '';
  const lista = conIA ? ['¿Qué tratamientos hacéis?', '¿Tenéis hueco esta semana?', '¿Dónde estáis?'] : fijas.map(x => x.p);
  lista.forEach(t => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => enviar(t); chips.appendChild(b); });
}
function chipsHuecos(r) {
  chips.innerHTML = '';
  r.huecos.forEach(h => { const b = document.createElement('button'); b.type = 'button'; b.className = 'slot'; b.textContent = h; b.onclick = () => enviar('El ' + r.dia_texto + ' a las ' + h); chips.appendChild(b); });
  const o = document.createElement('button'); o.type = 'button'; o.textContent = 'Otro día'; o.onclick = () => { chipsBase(); inp.focus(); }; chips.appendChild(o);
}
async function enviar(t) {
  t = String(t || '').trim(); if (!t || ocupado) return;
  add(t, 'u'); inp.value = '';
  if (!conIA) { const f = fijas.find(x => x.p === t); setTimeout(() => add(f ? f.r : 'Para eso, mejor llámanos' + (D.tel ? ' al ' + D.tel : '') + '.', 'b'), 300); return; }
  hist.push({ role: 'user', content: t });
  ocupado = true; const esp = add('Escribiendo…', 'b esc');
  try {
    const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ slug, web_id: webId, mensajes: hist.slice(-12) }) });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const r = await res.json();
    esp.remove(); add(r.respuesta || '…', 'b'); hist.push({ role: 'assistant', content: r.respuesta || '' });
    if (r.huecos && r.huecos.length) chipsHuecos(r); else if (r.reservado) chipsBase();
  } catch (e) {
    esp.remove();
    add('Ahora mismo no puedo responder' + (D.tel ? '. Llámanos al ' + D.tel : '') + '.', 'b');
    conIA = false; chipsBase();
  }
  ocupado = false;
}
$('#botS').onclick = () => enviar(inp.value);
inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); enviar(inp.value); } });
let abierto = false;
function abrir(v) {
  abierto = v; bot.hidden = !v; botB.setAttribute('aria-expanded', String(v));
  if (v && !msgs.childElementCount) { add(D.saludo, 'b'); chipsBase(); }
  if (v) inp.focus(); else botB.focus();
}
botB.onclick = () => abrir(!abierto);
$('#botX').onclick = () => abrir(false);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && abierto) abrir(false); });
}
</script>
</body>
</html>`;
}

// Comprueba el JSON de Claude antes de publicar nada. Devuelve la lista de problemas (vacía = OK).
function validarContenido(c) {
  const p = [];
  const req = [['hero.titular'], ['hero.subtitulo'], ['problema.titulo'], ['solucion.titulo'], ['oferta.titulo'], ['cta_final.titulo']];
  for (const [ruta] of req) if (!ruta.split('.').reduce((o, k) => o && o[k], c)) p.push('Falta ' + ruta);
  if (arr(c.servicios).length < 3) p.push('Menos de 3 servicios');
  if (arr(c.faq).length < 4) p.push('Menos de 4 preguntas frecuentes');
  if (c.estilo && !ESTILOS[c.estilo]) p.push('Estilo desconocido: ' + c.estilo);
  const texto = JSON.stringify(c).toLowerCase();
  const prohibido = [['testimonio', 'menciona testimonios'], ['garantiz', 'promete resultados garantizados'], ['100%', 'promesa del 100 %'], ['antes y después', 'antes y después'], ['€', 'incluye precios']];
  for (const [t, m] of prohibido) if (texto.includes(t)) p.push('Texto no permitido: ' + m);
  if (/"[^"]{0,40}(dice|opina)[^"]*"/.test(texto)) p.push('Posible reseña inventada');
  if (/\d[\d.,]*\s*(eur\b|euros?\b)|\b(eur|euros?)\s*\d|\bprecio(s)? desde\s*\d|\d\s*(€|eur)\s*\/\s*(mes|sesi)/i.test(texto)) p.push('Texto no permitido: incluye precios');
  return p;
}

if (typeof module !== 'undefined') module.exports = { renderDemo, validarContenido, ESTILOS };

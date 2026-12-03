/* Klass AI · Asistente con IA para webs
 * Se instala con una línea antes de </body>:
 *   <script src="https://demos.klass-ai.tech/widget.js?a=SLUG" async></script>
 * Todo vive dentro de un Shadow DOM: no toca los estilos de la web donde se pega, ni la web toca los suyos. */
(function () {
  'use strict';
  var C = /*@@CONFIG@@*/ null;
  if (!C || window.__klassAgente) return;
  window.__klassAgente = true;
  var script = document.currentScript;
  var BASE = (function () { try { return new URL(script.src).origin; } catch (e) { return location.origin; } })();
  var API = BASE + '/api/agente';
  var CLAVE = 'klass-ai:' + C.slug;
  var hex = /^#[0-9a-f]{6}$/i.test(C.color || '') ? C.color : '#1f2a37';
  var lum = function (h) { var c = [1, 3, 5].map(function (i) { var v = parseInt(h.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  if (lum(hex) > 0.8) hex = '#1f2a37';   // color de marca casi blanco: el botón no se vería
  var tinta = lum(hex) > 0.45 ? '#141414' : '#ffffff';

  var css = ':host{all:initial}*{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}' +
    '.lan{position:fixed;right:20px;bottom:20px;z-index:2147483000;display:flex;align-items:center;gap:10px}' +
    '.btn{width:60px;height:60px;border-radius:50%;border:0;background:' + hex + ';color:' + tinta + ';display:grid;place-items:center;cursor:pointer;box-shadow:0 10px 28px rgba(0,0,0,.25);transition:transform .15s}' +
    '.btn:hover{transform:scale(1.05)}.btn:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid ' + hex + ';outline-offset:2px}' +
    '.av{max-width:240px;background:#fff;color:#1b1b1b;border-radius:14px 14px 4px 14px;padding:11px 14px;font-size:14px;line-height:1.4;box-shadow:0 8px 26px rgba(0,0,0,.18);cursor:pointer;position:relative;animation:in .3s ease}' +
    '.av b{display:block;font-size:12px;color:#666;font-weight:600;margin-bottom:2px}' +
    '.avx{position:absolute;top:-8px;left:-8px;width:22px;height:22px;border-radius:50%;border:0;background:#fff;color:#555;box-shadow:0 2px 8px rgba(0,0,0,.2);cursor:pointer;font-size:14px;line-height:22px;padding:0}' +
    '.pan{position:fixed;right:20px;bottom:92px;z-index:2147483001;width:380px;max-width:calc(100vw - 32px);height:600px;max-height:calc(100vh - 116px);background:#fff;color:#1b1b1b;border-radius:20px;box-shadow:0 20px 60px rgba(0,0,0,.28);display:flex;flex-direction:column;overflow:hidden;animation:in .2s ease}' +
    '.pan[hidden],.av[hidden]{display:none}' +
    '@keyframes in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}' +
    '.cab{background:' + hex + ';color:' + tinta + ';padding:14px 12px 14px 16px;display:flex;align-items:center;gap:12px}' +
    '.ico{width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,.18);display:grid;place-items:center;flex:none}' +
    '.cab div{flex:1;min-width:0}.cab b{display:block;font-size:15.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.cab small{display:flex;align-items:center;gap:6px;font-size:12.5px;opacity:.85}.cab small i{width:8px;height:8px;border-radius:50%;background:#3ddc84;display:inline-block}' +
    '.x{background:none;border:0;color:inherit;font-size:26px;cursor:pointer;width:44px;height:44px;border-radius:10px;line-height:1}' +
    '.msgs{flex:1;overflow-y:auto;padding:16px 14px;display:flex;flex-direction:column;gap:10px;background:#f6f6f7}' +
    '.m{max-width:85%;padding:10px 13px;border-radius:16px;font-size:14.5px;line-height:1.45;white-space:pre-line;overflow-wrap:anywhere}' +
    '.m.b{background:#fff;border:1px solid #e7e7ea;align-self:flex-start;border-bottom-left-radius:5px}' +
    '.m.u{background:' + hex + ';color:' + tinta + ';align-self:flex-end;border-bottom-right-radius:5px}' +
    '.m.ok{background:#eaf8ef;border-color:#bfe6cc}' +
    '.dots{display:inline-flex;gap:4px}.dots i{width:7px;height:7px;border-radius:50%;background:#999;animation:b 1s infinite}.dots i:nth-child(2){animation-delay:.15s}.dots i:nth-child(3){animation-delay:.3s}' +
    '@keyframes b{0%,80%,100%{opacity:.3}40%{opacity:1}}' +
    '.chips{display:flex;gap:8px;overflow-x:auto;padding:10px 14px 4px;background:#fff;scrollbar-width:thin}' +
    '.chips:empty{display:none}' +
    '.chips button{flex:none;border:1px solid #d9d9de;background:#fff;color:#1b1b1b;border-radius:999px;padding:8px 13px;font-size:13.5px;font-weight:600;cursor:pointer;min-height:38px}' +
    '.chips button.h{border-color:' + hex + ';color:' + (lum(hex) > 0.45 ? '#1b1b1b' : hex) + '}' +
    '.in{display:flex;gap:8px;padding:10px 12px;background:#fff;border-top:1px solid #eee}' +
    '.in input{flex:1;font-size:16px;padding:10px 14px;border:1px solid #d9d9de;border-radius:999px;color:#1b1b1b;background:#fff;min-width:0}.in input:focus-visible{outline:2px solid ' + hex + ';outline-offset:0;border-color:transparent}' +
    '.in button{width:44px;height:44px;border-radius:50%;border:0;background:' + hex + ';color:' + tinta + ';cursor:pointer;display:grid;place-items:center;flex:none}' +
    '.in button:disabled{opacity:.5;cursor:default}' +
    '.pie{font-size:11.5px;color:#777;padding:0 14px 10px;background:#fff;line-height:1.35}' +
    '@media (max-width:520px){.pan{right:0;bottom:0;width:100vw;max-width:100vw;height:100%;max-height:100%;border-radius:0}.lan{right:16px;bottom:16px}.av{max-width:200px}}' +
    '@media (prefers-reduced-motion:reduce){.pan,.av{animation:none}.btn{transition:none}}';

  var host = document.createElement('div');
  host.id = 'klass-ai-agente';
  var raiz = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
  var ICO_CHAT = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/></svg>';
  var ICO_X = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var ICO_ENV = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  raiz.innerHTML = '<style>' + css + '</style>' +
    '<div class="pan" id="pan" hidden role="dialog" aria-modal="false" aria-label="Asistente de ' + esc(C.nombre) + '">' +
    '<div class="cab"><span class="ico">' + ICO_CHAT.replace(/28/g, '20') + '</span><div><b>' + esc(C.nombre) + '</b><small><i></i>Asistente virtual</small></div><button class="x" id="x" aria-label="Cerrar el chat">×</button></div>' +
    '<div class="msgs" id="msgs" aria-live="polite"></div>' +
    '<div class="chips" id="chips"></div>' +
    '<div class="in"><input id="inp" maxlength="500" autocomplete="off" enterkeyhint="send" placeholder="Escribe tu pregunta…" aria-label="Escribe tu pregunta"><button id="env" aria-label="Enviar">' + ICO_ENV + '</button></div>' +
    '<div class="pie">Asistente automático con inteligencia artificial. Si dejas tus datos, solo se usarán para atender tu consulta.' + (C.demo ? ' Versión de demostración.' : '') + '</div>' +
    '</div>' +
    '<div class="lan"><div class="av" id="av" hidden><button class="avx" id="avx" aria-label="Cerrar aviso">×</button><b>' + esc(C.nombre) + '</b><span id="avt"></span></div>' +
    '<button class="btn" id="btn" aria-expanded="false" aria-controls="pan" aria-label="Abrir el chat con el asistente">' + ICO_CHAT + '</button></div>';
  var $ = function (id) { return raiz.getElementById ? raiz.getElementById(id) : raiz.querySelector('#' + id); };
  var pan = $('pan'), msgs = $('msgs'), chips = $('chips'), inp = $('inp'), env = $('env'), btn = $('btn'), av = $('av');

  // Conversación guardada en esta pestaña (si el navegador lo permite) para no perderla al cambiar de página
  var est = { hist: [], vista: [], abierto: false, aviso: false };
  try { var g = JSON.parse(sessionStorage.getItem(CLAVE) || 'null'); if (g && g.hist) est = g; } catch (e) {}
  var guardar = function () { try { sessionStorage.setItem(CLAVE, JSON.stringify(est)); } catch (e) {} };

  function burbuja(t, quien, extra) {
    var d = document.createElement('div');
    d.className = 'm ' + quien + (extra ? ' ' + extra : '');
    d.textContent = t; msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; return d;
  }
  function add(t, quien, extra) { burbuja(t, quien, extra); est.vista.push([t, quien, extra || '']); est.vista = est.vista.slice(-40); guardar(); }
  function boton(t, cls, fn) { var b = document.createElement('button'); b.type = 'button'; b.textContent = t; if (cls) b.className = cls; b.onclick = fn; chips.appendChild(b); }
  function alFinal() { msgs.scrollTop = msgs.scrollHeight; }
  function chipsBase() {
    chips.innerHTML = ''; chips.scrollLeft = 0;
    (C.sugerencias || []).forEach(function (t) { boton(t, '', function () { enviar(t); }); });
    if (C.citas) boton('Pedir cita', '', function () { enviar('Quiero pedir cita'); });
    alFinal();
  }
  function chipsHuecos(r) {
    chips.innerHTML = ''; chips.scrollLeft = 0;
    r.huecos.forEach(function (h) { boton(h, 'h', function () { enviar('El ' + r.dia_texto + ' a las ' + h); }); });
    boton('Otro día', '', function () { chipsBase(); inp.focus(); });
    alFinal();
  }
  var ocupado = false;
  function enviar(t) {
    t = String(t || '').trim(); if (!t || ocupado) return;
    add(t, 'u'); inp.value = ''; chips.innerHTML = '';
    est.hist.push({ role: 'user', content: t }); est.hist = est.hist.slice(-14); guardar();
    ocupado = true; env.disabled = true;
    var esp = burbuja('', 'b'); esp.innerHTML = '<span class="dots" aria-label="Escribiendo"><i></i><i></i><i></i></span>';
    fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ slug: C.slug, mensajes: est.hist }) })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then(function (r) {
        esp.remove();
        var txt = r.respuesta || '…';
        add(txt, 'b', r.reservado || r.contacto_guardado ? 'ok' : '');
        est.hist.push({ role: 'assistant', content: txt }); guardar();
        if (r.huecos && r.huecos.length) chipsHuecos(r); else chipsBase();
      })
      .catch(function () {
        esp.remove();
        est.hist.pop(); guardar();
        add('Ahora mismo no puedo responder.' + (C.telefono ? ' Puedes llamar al ' + C.telefono + '.' : ' Inténtalo de nuevo en un momento.'), 'b');
        chipsBase();
      })
      .then(function () { ocupado = false; env.disabled = false; });
  }
  function abrir(v) {
    est.abierto = v; pan.hidden = !v; btn.setAttribute('aria-expanded', String(v));
    btn.innerHTML = v ? ICO_X : ICO_CHAT; btn.setAttribute('aria-label', v ? 'Cerrar el chat' : 'Abrir el chat con el asistente');
    if (v) { av.hidden = true; est.aviso = true; if (!msgs.childElementCount) { add(C.saludo, 'b'); chipsBase(); } alFinal(); inp.focus(); }
    guardar();
  }
  est.vista.forEach(function (x) { burbuja(x[0], x[1], x[2]); });
  if (est.vista.length) chipsBase();
  btn.onclick = function () { abrir(!est.abierto); };
  $('x').onclick = function () { abrir(false); btn.focus(); };
  env.onclick = function () { enviar(inp.value); };
  inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); enviar(inp.value); } });
  raiz.addEventListener('keydown', function (e) { if (e.key === 'Escape' && est.abierto) { abrir(false); btn.focus(); } });
  av.onclick = function (e) { if (e.target.id === 'avx') { av.hidden = true; est.aviso = true; guardar(); e.stopPropagation(); return; } abrir(true); };
  $('avt').textContent = C.aviso_inicial || '¿Te ayudo?';

  function montar() {
    document.body.appendChild(host);
    if (est.abierto) abrir(true);
    else if (!est.aviso) setTimeout(function () { if (!est.abierto && !est.aviso) av.hidden = false; }, C.aviso_ms || 2500);
  }
  if (document.body) montar(); else document.addEventListener('DOMContentLoaded', montar);
  // Para la página de muestra: abrir, cerrar u ocultar el asistente desde fuera
  window.KlassAI = { abrir: function () { abrir(true); }, cerrar: function () { abrir(false); }, ocultar: function (o) { host.style.display = o ? 'none' : ''; } };
})();

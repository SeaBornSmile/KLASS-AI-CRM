#!/usr/bin/env python3
"""Monta n8n/agentes.json (workflow «Agencia OS · Agentes») a partir de agentes/*.js y agentes/n8n/**.js.
Uso: python3 agentes/build.py   (vuelve a ejecutarlo cada vez que cambies el widget, la página de muestra o el chat)"""
import json, pathlib, re

RAIZ = pathlib.Path(__file__).resolve().parent
REPO = RAIZ.parent
MUESTRA_WEBHOOK_ID = 'a6f1c2d4-7b3e-4c59-9e0a-5d8b1f2c3e47'   # el mismo que en server/docker-compose.yml (router «agentes-muestra»)

js = lambda ruta: (RAIZ / 'n8n' / ruta).read_text()
sin_module = lambda s: re.sub(r"\nif \(typeof module.*\n?$", "\n", s)
widget = (RAIZ / 'widget.js').read_text()
montar_widget = js('montar-widget.js').replace("/*@@WIDGET@@*/ ''", json.dumps(widget, ensure_ascii=False))
montar_muestra = js('montar-muestra.js').replace('/*@@MUESTRA@@*/', sin_module((RAIZ / 'muestra.js').read_text()))
# Lectura de la web: el mismo código que usa el constructor de webs demo (solo cambia el nombre del nodo con los datos)
leer_web = lambda n: (REPO / 'constructor' / 'n8n' / n).read_text().replace("$('Datos para web')", "$('Datos del agente')")

CRED_PG = {'postgres': {'id': '', 'name': 'Agencia DB'}}
CRED_AUTH = {'httpBasicAuth': {'id': '', 'name': 'CRM (Basic Auth)'}}
CRED_IA = {'anthropicApi': {'id': '', 'name': 'Anthropic'}}
CRED_GCAL = {'googleCalendarOAuth2Api': {'id': '', 'name': 'Google Calendar (demos)'}}
CRED_SMTP = {'smtp': {'id': '', 'name': 'Email Klass AI (SMTP)'}}
CRED_HOJAS = {'googleSheetsOAuth2Api': {'id': '', 'name': 'Google Sheets (Klass AI)'}}
REMITENTE = 'Asistente web · Klass AI <klassai.agencia@gmail.com>'
CABECERA_HOJA = ['Fecha', 'Tipo', 'Nombre', 'Teléfono', 'Email', 'Motivo', 'Cita', 'Nota']
HOJA = 'https://sheets.googleapis.com/v4/spreadsheets/{{ %s }}/values/'
VALIDAR_ID = """const b = $input.first().json.body || {};
if (!/^[0-9a-f-]{36}$/i.test(String(b.id || ''))) throw new Error('id no válido');
return [{ json: { id: b.id } }];
"""
GOTENBERG = 'http://gotenberg:3000/forms/chromium/screenshot/url'
CAL = "https://www.googleapis.com/calendar/v3/calendars/{{ encodeURIComponent($('Interpretar').first().json.calendario_id) }}/events"

nodes, conns = [], {}

def nodo(nombre, tipo, version, pos, params, cred=None, **extra):
    n = {'parameters': params, 'name': nombre, 'type': tipo, 'typeVersion': version, 'position': pos, 'id': f'ag-{len(nodes)+1:02d}'}
    if cred: n['credentials'] = cred
    n.update(extra)
    nodes.append(n)
    return nombre

def unir(a, b, salida=0):
    c = conns.setdefault(a, {'main': []})['main']
    while len(c) <= salida: c.append([])
    c[salida].append({'node': b, 'type': 'main', 'index': 0})

def cadena(*ns):
    for a, b in zip(ns, ns[1:]): unir(a, b)

def webhook(nombre, metodo, path, pos, auth=True, modo='lastNode', **extra):
    p = {'httpMethod': metodo, 'path': path, 'authentication': 'basicAuth' if auth else 'none', 'responseMode': modo, 'options': {}}
    if modo == 'lastNode': p['responseData'] = 'firstEntryJson'
    return nodo(nombre, 'n8n-nodes-base.webhook', 2, pos, p, CRED_AUTH if auth else None, **extra)

def sql(nombre, pos, query, reemplazos, siempre=False):
    extra = {'alwaysOutputData': True} if siempre else {}
    return nodo(nombre, 'n8n-nodes-base.postgres', 2.5, pos,
                {'operation': 'executeQuery', 'query': query, 'options': {'queryReplacement': reemplazos}}, CRED_PG, **extra)

def code(nombre, pos, src):
    return nodo(nombre, 'n8n-nodes-base.code', 2, pos, {'jsCode': src})

def claude(nombre, pos, timeout):
    return nodo(nombre, 'n8n-nodes-base.httpRequest', 4.2, pos, {
        'method': 'POST', 'url': 'https://api.anthropic.com/v1/messages',
        'authentication': 'predefinedCredentialType', 'nodeCredentialType': 'anthropicApi',
        'sendHeaders': True, 'headerParameters': {'parameters': [{'name': 'anthropic-version', 'value': '2023-06-01'}]},
        'sendBody': True, 'specifyBody': 'json', 'jsonBody': '={{ JSON.stringify($json.body) }}',
        'options': {'timeout': timeout}}, CRED_IA)

def si(nombre, pos, condicion):
    return nodo(nombre, 'n8n-nodes-base.if', 2, pos, {'conditions': {
        'options': {'caseSensitive': True, 'leftValue': '', 'typeValidation': 'loose'},
        'conditions': [{'id': f'c{len(nodes):03d}0000-0000-4000-8000-000000000000', 'leftValue': condicion, 'rightValue': '',
                        'operator': {'type': 'boolean', 'operation': 'true', 'singleValue': True}}],
        'combinator': 'and'}, 'options': {}})

def descarga(nombre, pos, url):
    """Descarga una página como texto. Nunca para el flujo: si falla, sigue sin ese texto."""
    return nodo(nombre, 'n8n-nodes-base.httpRequest', 4.2, pos, {
        'url': url,
        'sendHeaders': True, 'headerParameters': {'parameters': [
            {'name': 'User-Agent', 'value': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36'},
            {'name': 'Accept-Language', 'value': 'es-ES,es;q=0.9'}]},
        'options': {'allowUnauthorizedCerts': True, 'timeout': 15000,
                    'redirect': {'redirect': {'followRedirects': True, 'maxRedirects': 5}},
                    'response': {'response': {'fullResponse': True, 'neverError': True, 'responseFormat': 'text', 'outputPropertyName': 'body'}}}},
        onError='continueRegularOutput', alwaysOutputData=True)

def captura(nombre, pos, ancho, alto):
    """Captura de la web con Gotenberg (Chromium en el propio VPS). Si falla, el agente se crea sin captura."""
    campo = lambda n, v: {'parameterType': 'formData', 'name': n, 'value': v}
    return nodo(nombre, 'n8n-nodes-base.httpRequest', 4.2, pos, {
        'method': 'POST', 'url': GOTENBERG, 'sendBody': True, 'contentType': 'multipart-form-data',
        'bodyParameters': {'parameters': [
            campo('url', "={{ $('Leer agente').first().json.web_url }}"), campo('width', str(ancho)), campo('height', str(alto)),
            campo('format', 'jpeg'), campo('quality', '60'), campo('emulatedMediaType', 'screen'), campo('waitDelay', '3s')]},
        'options': {'timeout': 90000, 'response': {'response': {'responseFormat': 'file', 'outputPropertyName': 'data'}}}},
        onError='continueRegularOutput', alwaysOutputData=True)

def a_base64(nombre, pos, clave):
    return nodo(nombre, 'n8n-nodes-base.extractFromFile', 1, pos,
                {'operation': 'binaryToPropery', 'binaryPropertyName': 'data', 'destinationKey': clave, 'options': {}},
                onError='continueRegularOutput', alwaysOutputData=True)

def email(nombre, pos, datos):
    """Email al negocio. Si falla (credencial, dirección mal escrita), el chat responde igual."""
    return nodo(nombre, 'n8n-nodes-base.emailSend', 2.1, pos, {
        'fromEmail': REMITENTE, 'toEmail': '={{ %s.aviso_email }}' % datos,
        'subject': '={{ %s.email_asunto }}' % datos, 'emailFormat': 'html', 'html': '={{ %s.email_html }}' % datos,
        'options': {'appendAttribution': False, 'replyTo': "={{ %s.email || 'klassai.agencia@gmail.com' }}" % datos}},
        CRED_SMTP, onError='continueRegularOutput', alwaysOutputData=True)

def fila_hoja(nombre, pos, datos):
    """Añade una fila al final de la primera pestaña de su hoja de Google."""
    return nodo(nombre, 'n8n-nodes-base.httpRequest', 4.2, pos, {
        'method': 'POST', 'url': '=' + (HOJA % ('encodeURIComponent(%s.hoja_id)' % datos)) + 'A1:append',
        'authentication': 'predefinedCredentialType', 'nodeCredentialType': 'googleSheetsOAuth2Api',
        'sendQuery': True, 'queryParameters': {'parameters': [
            {'name': 'valueInputOption', 'value': 'USER_ENTERED'}, {'name': 'insertDataOption', 'value': 'INSERT_ROWS'}]},
        'sendBody': True, 'specifyBody': 'json', 'jsonBody': '={{ JSON.stringify({ values: [ %s.fila_hoja ] }) }}' % datos,
        'options': {'timeout': 15000}}, CRED_HOJAS, onError='continueRegularOutput', alwaysOutputData=True)

RESULTADO_AVISOS = """// Resumen para el CRM: qué ha pasado con el email y con la hoja
const estado = (nodo, hay) => {
  if (!hay) return 'sin configurar';
  if (!$(nodo).isExecuted) return 'no enviado';
  const j = $(nodo).first().json || {};
  if (j.error) return 'error: ' + String(typeof j.error === 'string' ? j.error : (j.error.message || JSON.stringify(j.error))).slice(0, 200);
  return 'ok';
};
"""

def responder(nombre, pos, cuerpo, tipo, codigo, cache):
    return nodo(nombre, 'n8n-nodes-base.respondToWebhook', 1.1, pos, {
        'respondWith': 'text', 'responseBody': cuerpo,
        'options': {'responseCode': codigo, 'responseHeaders': {'entries': [
            {'name': 'Content-Type', 'value': tipo},
            {'name': 'X-Robots-Tag', 'value': 'noindex, nofollow'},
            {'name': 'Cache-Control', 'value': cache},
            {'name': 'Referrer-Policy', 'value': 'strict-origin-when-cross-origin'},
            {'name': 'X-Content-Type-Options', 'value': 'nosniff'}]}}})

# ---------- 1) POST /api/agente-crear  {id: lead_id}  → lee su web, Claude prepara el agente, captura la web ----------
y = 0
cadena(
    webhook('POST /api/agente-crear', 'POST', 'agente-crear', [0, y]),
    code('Validar lead', [220, y], VALIDAR_ID),
    sql('Datos del agente', [440, y], """SELECT v.id, v.negocio_id, v.nombre, v.municipio, v.telefono, v.web, v.no_contactar, v.reserva_online,
       p.sector, n.horario, n.direccion, n.tipos, n.estado_negocio
FROM v_leads v
JOIN proyectos p ON p.id = v.proyecto_id
JOIN negocios n ON n.id = v.negocio_id
WHERE v.id = $1::uuid;
""", '={{ [ $json.id ] }}'),
    descarga('Descargar web', [660, y], "={{ $json.web || 'https://klass-ai.tech/' }}"),
    code('Elegir subpáginas', [880, y], leer_web('elegir-subpaginas.js')),
    descarga('Descargar subpáginas', [1100, y], '={{ $json.url }}'),
    code('Extraer texto', [1320, y], leer_web('extraer-texto.js')),
    code('Preparar agente', [1540, y], js('preparar-agente.js')),
    claude('Claude (agente)', [1760, y], 180000),
    code('Leer agente', [1980, y], js('leer-agente.js')),
    si('¿Tiene web?', [2200, y], '={{ $json.tiene_web }}'),
)
cadena('¿Tiene web?', captura('Captura ordenador', [2420, y - 120], 1280, 800),
       a_base64('Base64 ordenador', [2640, y - 120], 'captura'),
       captura('Captura móvil', [2860, y - 120], 390, 844),
       a_base64('Base64 móvil', [3080, y - 120], 'captura_movil'))
GUARDAR = sql('Guardar agente', [3300, y], """WITH u AS (
  INSERT INTO uso_api (servicio, llamadas) VALUES ('anthropic', 1)
  ON CONFLICT (fecha, servicio) DO UPDATE SET llamadas = uso_api.llamadas + 1
)
INSERT INTO agentes AS a (negocio_id, lead_id, slug, estado, config, web_url, captura, captura_movil, modo_citas, modelo_ia, error_detalle, expira_en)
VALUES ($1::uuid, $2::uuid,
  COALESCE(NULLIF(trim(both '-' FROM left(regexp_replace(lower(translate($3, 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun')), '[^a-z0-9]+', '-', 'g'), 40)), ''), 'agente')
    || '-' || left(md5(random()::text || clock_timestamp()::text), 6),
  CASE WHEN NULLIF($4, '') IS NULL THEN 'Error' ELSE 'Demo' END,
  NULLIF($4, '')::jsonb, NULLIF($5, ''), NULLIF($6, ''), NULLIF($7, ''), $8, $9, NULLIF($10, ''), now() + interval '30 days')
ON CONFLICT (negocio_id) DO UPDATE SET
  lead_id        = COALESCE(EXCLUDED.lead_id, a.lead_id),
  estado         = CASE WHEN EXCLUDED.config IS NULL THEN (CASE WHEN a.config IS NULL THEN 'Error' ELSE a.estado END)
                        WHEN a.estado = 'Error' THEN 'Demo' ELSE a.estado END,
  config         = COALESCE(EXCLUDED.config, a.config),
  web_url        = CASE WHEN EXCLUDED.config IS NULL THEN a.web_url ELSE EXCLUDED.web_url END,
  captura        = CASE WHEN EXCLUDED.config IS NULL THEN a.captura ELSE COALESCE(EXCLUDED.captura, a.captura) END,
  captura_movil  = CASE WHEN EXCLUDED.config IS NULL THEN a.captura_movil ELSE COALESCE(EXCLUDED.captura_movil, a.captura_movil) END,
  modelo_ia      = EXCLUDED.modelo_ia,
  error_detalle  = EXCLUDED.error_detalle,
  actualizado_en = now(),
  expira_en      = CASE WHEN a.estado IN ('Demo', 'Error') THEN now() + interval '30 days' ELSE a.expira_en END
RETURNING a.id, a.slug, a.estado, a.error_detalle, a.actualizado_en, (a.captura IS NOT NULL) AS tiene_captura;
""", "={{ [ $('Leer agente').first().json.negocio_id, $('Leer agente').first().json.lead_id, $('Leer agente').first().json.nombre, "
     "$('Leer agente').first().json.config, $('Leer agente').first().json.web_url, "
     "$('Base64 ordenador').isExecuted ? ($('Base64 ordenador').first().json.captura || '') : '', "
     "$('Base64 móvil').isExecuted ? ($('Base64 móvil').first().json.captura_movil || '') : '', "
     "$('Leer agente').first().json.modo_citas, $('Leer agente').first().json.modelo_ia, $('Leer agente').first().json.error_detalle ] }}")
unir('Base64 móvil', GUARDAR)
unir('¿Tiene web?', GUARDAR, 1)

# ---------- 2) GET /api/agente?lead_id=  (agente del lead, uso de 30 días y últimos contactos) ----------
y = 400
cadena(
    webhook('GET /api/agente', 'GET', 'agente', [0, y]),
    sql('Agente del lead', [440, y], """SELECT a.id, a.slug, a.estado, a.config, a.web_url, a.calendario_id, a.modo_citas, a.dominios, a.limite_dia, a.aviso_email, a.hoja_id,
       a.error_detalle, a.creado_en, a.actualizado_en, a.expira_en, a.visitas, a.ultima_visita,
       (a.captura IS NOT NULL) AS tiene_captura,
       (SELECT json_build_object('hoy', COALESCE(sum(u.mensajes) FILTER (WHERE u.fecha = current_date), 0),
                                 'mensajes', COALESCE(sum(u.mensajes), 0), 'reservas', COALESCE(sum(u.reservas), 0),
                                 'contactos', COALESCE(sum(u.contactos), 0))
          FROM agente_uso u WHERE u.agente_id = a.id AND u.fecha > current_date - 30) AS uso,
       (SELECT COALESCE(json_agg(x ORDER BY x.creado_en DESC), '[]'::json) FROM (
          SELECT c.tipo, c.nombre, c.telefono, c.email, c.motivo, c.cita_inicio, c.origen, c.demo, c.creado_en
          FROM agente_contactos c WHERE c.agente_id = a.id ORDER BY c.creado_en DESC LIMIT 15) x) AS contactos
FROM agentes a
JOIN leads l ON l.negocio_id = a.negocio_id
WHERE l.id = NULLIF($1, '')::uuid;
""", "={{ [ /^[0-9a-f-]{36}$/i.test($json.query.lead_id || '') ? $json.query.lead_id : '' ] }}", siempre=True),
)

# ---------- 3) POST /api/agente-guardar  {id, estado, calendario_id, modo_citas, dominios, limite_dia} ----------
y = 700
cadena(
    webhook('POST /api/agente-guardar', 'POST', 'agente-guardar', [0, y]),
    code('Validar ajustes', [220, y], """const b = $input.first().json.body || {};
if (!/^[0-9a-f-]{36}$/i.test(String(b.id || ''))) throw new Error('id no válido');
if (!['Demo', 'Activo', 'Pausado'].includes(b.estado)) throw new Error('Estado no válido');
if (!['calendario', 'contacto'].includes(b.modo_citas)) throw new Error('Modo de citas no válido');
const cal = String(b.calendario_id || '').trim();
if (cal && !/^[^\\s@]+@[a-z0-9.-]+\\.[a-z]{2,}$/i.test(cal)) throw new Error('El ID del calendario parece un email: «…@group.calendar.google.com» o el Gmail del cliente');
const dominios = String(b.dominios || '').toLowerCase().split(/[\\s,;]+/)
  .map(d => d.replace(/^https?:\\/\\//, '').replace(/^www\\./, '').split(/[/?#]/)[0]).filter(d => /^[a-z0-9.-]+\\.[a-z]{2,}$/.test(d)).slice(0, 10);
const limite = Math.min(2000, Math.max(20, parseInt(b.limite_dia, 10) || 150));
const emails = String(b.aviso_email || '').toLowerCase().split(/[\\s,;]+/).filter(Boolean);
const malos = emails.filter(e => !/^[^\\s@]+@[a-z0-9.-]+\\.[a-z]{2,}$/.test(e));
if (malos.length) throw new Error('Email no válido: ' + malos.join(', '));
if (emails.length > 3) throw new Error('Como mucho 3 emails para los avisos');
// Vale el enlace completo de la hoja o solo su ID
const hojaTxt = String(b.hoja || '').trim();
const hoja = (hojaTxt.match(/\\/spreadsheets\\/d\\/([a-zA-Z0-9_-]{20,})/) || [])[1] || (/^[a-zA-Z0-9_-]{20,}$/.test(hojaTxt) ? hojaTxt : '');
if (hojaTxt && !hoja) throw new Error('No reconozco el enlace de la hoja de Google: copia el enlace completo de la barra del navegador');
return [{ json: { id: b.id, estado: b.estado, calendario_id: cal, modo_citas: b.modo_citas, dominios: [...new Set(dominios)].join(','), limite_dia: limite,
  aviso_email: [...new Set(emails)].join(', '), hoja_id: hoja } }];
"""),
    sql('Guardar ajustes', [440, y], """UPDATE agentes SET estado = $2, calendario_id = NULLIF($3, ''), modo_citas = $4,
  dominios = COALESCE(string_to_array(NULLIF($5, ''), ','), '{}'), limite_dia = $6::int,
  aviso_email = NULLIF($7, ''), hoja_id = NULLIF($8, ''), actualizado_en = now(),
  expira_en = CASE WHEN $2 = 'Demo' THEN now() + interval '30 days' ELSE expira_en END
WHERE id = $1::uuid AND config IS NOT NULL
RETURNING id, slug, estado, calendario_id, modo_citas, dominios, limite_dia, expira_en, aviso_email, hoja_id;
""", '={{ [ $json.id, $json.estado, $json.calendario_id, $json.modo_citas, $json.dominios, $json.limite_dia, $json.aviso_email, $json.hoja_id ] }}', siempre=True),
    si('¿Hay hoja?', [660, y], '={{ !!$json.hoja_id }}'),
)
# Al guardar una hoja se escriben los títulos de las columnas en la fila 1: así también se comprueba que está compartida
cadena('¿Hay hoja?', nodo('Títulos de la hoja', 'n8n-nodes-base.httpRequest', 4.2, [880, y - 100], {
    'method': 'PUT', 'url': '=' + (HOJA % "encodeURIComponent($('Guardar ajustes').first().json.hoja_id)") + 'A1:H1',
    'authentication': 'predefinedCredentialType', 'nodeCredentialType': 'googleSheetsOAuth2Api',
    'sendQuery': True, 'queryParameters': {'parameters': [{'name': 'valueInputOption', 'value': 'RAW'}]},
    'sendBody': True, 'specifyBody': 'json', 'jsonBody': '={{ JSON.stringify({ values: [ %s ] }) }}' % json.dumps(CABECERA_HOJA, ensure_ascii=False),
    'options': {'timeout': 15000}}, CRED_HOJAS, onError='continueRegularOutput', alwaysOutputData=True),
    code('Resultado ajustes', [1100, y], RESULTADO_AVISOS + """const g = $('Guardar ajustes').first().json;
return [{ json: { ...g, hoja: estado('Títulos de la hoja', !!g.hoja_id) } }];
"""))
unir('¿Hay hoja?', 'Resultado ajustes', 1)

# ---------- 3b) POST /api/agente-prueba  {id}  → email y fila de prueba, para comprobar los avisos ----------
y = 850
cadena(
    webhook('POST /api/agente-prueba', 'POST', 'agente-prueba', [0, y]),
    code('Validar prueba', [220, y], VALIDAR_ID),
    sql('Avisos del agente', [440, y], """SELECT a.id, a.aviso_email, a.hoja_id, COALESCE(a.config->>'nombre_corto', n.nombre) AS nombre
FROM agentes a JOIN negocios n ON n.id = a.negocio_id WHERE a.id = $1::uuid;
""", '={{ [ $json.id ] }}', siempre=True),
    code('Preparar prueba', [660, y], """const a = $input.first().json;
if (!a.id) throw new Error('Agente no encontrado');
if (!a.aviso_email && !a.hoja_id) throw new Error('Pon un email o una hoja en Ajustes y guarda antes de probar');
const ahora = new Date().toLocaleString('es-ES', { timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
return [{ json: { ...a, email: '',
  email_asunto: `[PRUEBA] Así os llegarán los avisos del asistente de ${a.nombre}`,
  email_html: `<div style="font-family:system-ui,Arial,sans-serif;font-size:15px;color:#1b1b1b;max-width:520px"><p>Esto es una <b>prueba</b>.</p><p>Cada vez que alguien reserve una cita o deje sus datos en el asistente de la web de <b>${String(a.nombre).replace(/[<>&]/g, '')}</b>, os llegará un email como este con su nombre, su teléfono y el motivo.</p><p style="font-size:12px;color:#888">Gestionado por Klass AI</p></div>`,
  fila_hoja: [ahora, 'Prueba', 'Persona de prueba', '600 000 000', '', 'Fila de prueba: ya podéis borrarla', '', 'Prueba'] } }];
"""),
    si('¿Email de prueba?', [880, y], '={{ !!$json.aviso_email }}'),
)
PP = "$('Preparar prueba').first().json"
cadena('¿Email de prueba?', email('Email de prueba', [1100, y - 100], PP), si('¿Hoja de prueba?', [1320, y], '={{ !!%s.hoja_id }}' % PP))
unir('¿Email de prueba?', '¿Hoja de prueba?', 1)
cadena('¿Hoja de prueba?', fila_hoja('Fila de prueba', [1540, y - 100], PP),
       code('Resultado prueba', [1760, y], RESULTADO_AVISOS + """const a = $('Preparar prueba').first().json;
return [{ json: { email: estado('Email de prueba', !!a.aviso_email), hoja: estado('Fila de prueba', !!a.hoja_id) } }];
"""))
unir('¿Hoja de prueba?', 'Resultado prueba', 1)

# ---------- 4) Widget público: https://DEMOS/widget.js?a=<slug> ----------
y = 1000
cadena(
    webhook('GET widget.js (pública)', 'GET', 'agente-widget', [0, y], auth=False, modo='responseNode'),
    sql('Config pública', [220, y], """SELECT a.slug, a.estado, a.config, a.modo_citas, n.nombre, n.telefono
FROM agentes a JOIN negocios n ON n.id = a.negocio_id
WHERE a.slug = NULLIF($1, '') AND a.config IS NOT NULL
  AND (a.estado = 'Activo' OR (a.estado = 'Demo' AND a.expira_en > now()));
""", "={{ [ String($json.query.a || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 80) ] }}", siempre=True),
    code('Montar widget', [440, y], montar_widget),
    responder('Responder widget', [660, y], '={{ $json.js }}', 'application/javascript; charset=utf-8', 200, 'public, max-age=300'),
)

# ---------- 5) Chat público: POST https://DEMOS/api/agente ----------
y = 1300
cadena(
    webhook('POST agente-chat (pública)', 'POST', 'agente-chat', [0, y], auth=False),
    code('Validar', [220, y], js('chat/validar.js')),
    sql('Datos del chat', [440, y], """WITH a AS (
  SELECT a.* FROM agentes a
  WHERE a.slug = $1 AND a.config IS NOT NULL AND (a.estado = 'Activo' OR (a.estado = 'Demo' AND a.expira_en > now()))
), u AS (
  INSERT INTO agente_uso (agente_id, fecha, mensajes) SELECT id, current_date, 1 FROM a
  ON CONFLICT (agente_id, fecha) DO UPDATE SET mensajes = agente_uso.mensajes + 1
  RETURNING mensajes
), x AS (
  INSERT INTO uso_api (servicio, llamadas) SELECT 'anthropic', 1 FROM a
  ON CONFLICT (fecha, servicio) DO UPDATE SET llamadas = uso_api.llamadas + 1
)
SELECT a.id AS agente_id, a.negocio_id, a.estado, a.config, a.calendario_id, a.modo_citas, a.dominios, a.limite_dia, a.aviso_email, a.hoja_id,
       n.nombre, n.horario, n.direccion, n.telefono, n.municipio,
       (SELECT y.reserva_online FROM auditorias_web y WHERE y.negocio_id = a.negocio_id ORDER BY y.revisada_at DESC LIMIT 1) AS reserva_online,
       (SELECT mensajes FROM u) AS mensajes_hoy
FROM a JOIN negocios n ON n.id = a.negocio_id;
""", '={{ [ $json.slug ] }}', siempre=True),
    code('Preparar chat', [660, y], js('chat/preparar.js')),
    claude('Claude (chat)', [880, y], 60000),
    code('Interpretar', [1100, y], js('chat/interpretar.js')),
    si('¿Calendario?', [1320, y], "={{ ['ver_huecos', 'reservar'].includes($json.accion) }}"),
)
cadena('¿Calendario?',
       nodo('Citas del día', 'n8n-nodes-base.httpRequest', 4.2, [1540, y - 160], {
           'method': 'GET', 'url': '=' + CAL, 'authentication': 'predefinedCredentialType', 'nodeCredentialType': 'googleCalendarOAuth2Api',
           'sendQuery': True, 'queryParameters': {'parameters': [
               {'name': 'timeMin', 'value': '={{ $json.timeMin }}'}, {'name': 'timeMax', 'value': '={{ $json.timeMax }}'},
               {'name': 'singleEvents', 'value': 'true'}, {'name': 'maxResults', 'value': '250'}]},
           'options': {'timeout': 15000}}, CRED_GCAL),
       code('Calcular huecos', [1760, y - 160], js('chat/huecos.js')),
       si('¿Reservar?', [1980, y - 160], '={{ !!$json.reservar_inicio }}'))
cadena('¿Reservar?',
       nodo('Crear cita', 'n8n-nodes-base.httpRequest', 4.2, [2200, y - 300], {
           'method': 'POST', 'url': '=' + CAL, 'authentication': 'predefinedCredentialType', 'nodeCredentialType': 'googleCalendarOAuth2Api',
           'sendBody': True, 'specifyBody': 'json', 'jsonBody': """={{ JSON.stringify({
  summary: ($json.demo ? '[Demo] ' : '') + $json.nombre_cliente + ' · ' + ($json.motivo || 'Cita') + ($json.calendario_demos ? ' · ' + $json.nombre_negocio : ''),
  description: 'Reservada por el asistente de la web (Klass AI).\\nTeléfono: ' + ($json.telefono_cliente || '—') + ($json.email_cliente ? '\\nEmail: ' + $json.email_cliente : '') + ($json.demo ? '\\nEs una reserva de DEMOSTRACIÓN, no una cita real.' : ''),
  start: { dateTime: $json.reservar_inicio, timeZone: 'Europe/Madrid' },
  end: { dateTime: $json.reservar_fin, timeZone: 'Europe/Madrid' },
  extendedProperties: { private: { klass_agente: $json.agente_id } }
}) }}""", 'options': {'timeout': 15000}}, CRED_GCAL),
       code('Preparar contacto', [2420, y], js('chat/contacto.js')))
unir('¿Calendario?', si('¿Contacto?', [1540, y + 160], "={{ $json.accion === 'contacto' }}"), 1)
unir('¿Contacto?', 'Preparar contacto', 0)
cadena('Preparar contacto',
       sql('Guardar contacto', [2640, y], """WITH c AS (
  INSERT INTO agente_contactos (agente_id, tipo, nombre, telefono, email, motivo, cita_inicio, origen, demo)
  VALUES ($1::uuid, $2, NULLIF($3, ''), NULLIF($4, ''), NULLIF($5, ''), NULLIF($6, ''), NULLIF($7, '')::timestamptz, NULLIF($8, ''), $9::boolean)
  RETURNING id, creado_en
), u AS (
  UPDATE agente_uso SET reservas = reservas + (CASE WHEN $2 = 'reserva' THEN 1 ELSE 0 END),
                        contactos = contactos + (CASE WHEN $2 = 'contacto' THEN 1 ELSE 0 END)
  WHERE agente_id = $1::uuid AND fecha = current_date
)
SELECT id, creado_en FROM c;
""", '={{ [ $json.agente_id, $json.tipo, $json.nombre, $json.telefono, $json.email, $json.motivo, $json.cita_inicio, $json.origen, $json.demo ] }}'),
       nodo('Avisar por Telegram', 'n8n-nodes-base.telegram', 1.2, [2860, y], {
           'chatId': 'PEGA_AQUI_TU_CHAT_ID', 'text': "={{ $('Preparar contacto').first().json.aviso }}",
           'additionalFields': {'appendAttribution': False}},
           {'telegramApi': {'id': '', 'name': 'Telegram (avisos)'}}, disabled=True, onError='continueRegularOutput'),
       si('¿Email al negocio?', [3080, y], "={{ !!$('Preparar contacto').first().json.aviso_email }}"))
PC = "$('Preparar contacto').first().json"
cadena('¿Email al negocio?', email('Email al negocio', [3300, y - 120], PC), si('¿Hoja del negocio?', [3520, y], "={{ !!%s.hoja_id }}" % PC))
unir('¿Email al negocio?', '¿Hoja del negocio?', 1)
cadena('¿Hoja del negocio?', fila_hoja('Copiar a su hoja', [3740, y - 120], PC), code('Responder', [3960, y], js('chat/responder.js')))
unir('¿Hoja del negocio?', 'Responder', 1)
unir('¿Reservar?', 'Responder', 1)
unir('¿Contacto?', 'Responder', 1)

# ---------- 6) Página de muestra pública: https://DEMOS/a/<slug> y /a/<slug>/movil ----------
y = 1800
cadena(
    webhook('GET agente/:slug/:vista (pública)', 'GET', 'agente/:slug/:vista', [0, y], auth=False, modo='responseNode', webhookId=MUESTRA_WEBHOOK_ID),
    sql('Buscar agente', [220, y], """WITH a AS (
  UPDATE agentes SET visitas = visitas + (CASE WHEN $2 = 'p' THEN 1 ELSE 0 END),
                     ultima_visita = CASE WHEN $2 = 'p' THEN now() ELSE ultima_visita END
  WHERE slug = NULLIF($1, '') AND config IS NOT NULL AND (estado = 'Activo' OR (estado = 'Demo' AND expira_en > now()))
  RETURNING negocio_id, slug, config, web_url, CASE WHEN $2 = 'pmovil' THEN captura_movil ELSE captura END AS captura
)
SELECT a.slug, a.config, a.web_url, a.captura, n.nombre, n.telefono FROM a JOIN negocios n ON n.id = a.negocio_id;
""", "={{ [ String($json.params.slug || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 80), $json.params.vista === 'pmovil' ? 'pmovil' : 'p' ] }}", siempre=True),
    code('Montar muestra', [440, y], montar_muestra),
    responder('Responder muestra', [660, y], '={{ $json.html }}', 'text/html; charset=utf-8', '={{ $json.ok ? 200 : 404 }}', 'no-store'),
)

wf = {'name': 'Agencia OS · Agentes', 'nodes': nodes, 'connections': conns,
      'settings': {'executionOrder': 'v1', 'timezone': 'Europe/Madrid'}, 'pinData': {}}
salida = REPO / 'n8n' / 'agentes.json'
salida.write_text(json.dumps(wf, ensure_ascii=False, indent=2) + '\n')
print('OK', salida.relative_to(REPO), f'{len(nodes)} nodos', f'{salida.stat().st_size // 1024} KB')

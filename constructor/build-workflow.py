#!/usr/bin/env python3
"""Monta n8n/constructor-web.json a partir de constructor/n8n/*.js, render.js y fotos.json.
Uso: python3 constructor/build-workflow.py   (vuelve a ejecutarlo cada vez que cambies la plantilla)"""
import json, pathlib, re

RAIZ = pathlib.Path(__file__).resolve().parent
REPO = RAIZ.parent
DEMO_WEBHOOK_ID = 'db50d1e1-6d7d-4c94-9d98-a14a76f98a03'   # n8n puede cambiarlo al importar: entonces copia el nuevo en DEMOS_WEBHOOK_ID del .env

render = (RAIZ / 'render.js').read_text()
render = re.sub(r"\nif \(typeof module.*\n?$", "\n", render)          # en n8n no hay module.exports
fotos = json.loads((RAIZ / 'fotos.json').read_text())
fotos.pop('_info', None)
montar = (RAIZ / 'n8n' / 'montar-web.js').read_text()
montar = montar.replace('/*@@FOTOS@@*/ {}', json.dumps(fotos, ensure_ascii=False)).replace('/*@@RENDER@@*/', render)
preparar = (RAIZ / 'n8n' / 'preparar-web.js').read_text()
elegir = (RAIZ / 'n8n' / 'elegir-subpaginas.js').read_text()
extraer = (RAIZ / 'n8n' / 'extraer-texto.js').read_text()

CRED_PG = {'postgres': {'id': '', 'name': 'Agencia DB'}}
CRED_AUTH = {'httpBasicAuth': {'id': '', 'name': 'CRM (Basic Auth)'}}
VALIDAR_ID = """const b = $input.first().json.body || {};
if (!/^[0-9a-f-]{36}$/i.test(String(b.id || ''))) throw new Error('id no válido');
return [{ json: { id: b.id } }];
"""

nodes, conns = [], {}

def nodo(nombre, tipo, version, pos, params, cred=None, **extra):
    n = {'parameters': params, 'name': nombre, 'type': tipo, 'typeVersion': version, 'position': pos, 'id': f'cw-{len(nodes)+1:02d}'}
    if cred: n['credentials'] = cred
    n.update(extra)
    nodes.append(n)
    return nombre

def unir(*cadena):
    for a, b in zip(cadena, cadena[1:]):
        conns.setdefault(a, {'main': [[]]})['main'][0].append({'node': b, 'type': 'main', 'index': 0})

def webhook(nombre, metodo, path, pos, auth=True, modo='lastNode', **extra):
    p = {'httpMethod': metodo, 'path': path, 'authentication': 'basicAuth' if auth else 'none', 'responseMode': modo, 'options': {}}
    if modo == 'lastNode': p['responseData'] = 'firstEntryJson'
    return nodo(nombre, 'n8n-nodes-base.webhook', 2, pos, p, CRED_AUTH if auth else None, **extra)

def sql(nombre, pos, query, reemplazos, siempre=False):
    extra = {'alwaysOutputData': True} if siempre else {}
    return nodo(nombre, 'n8n-nodes-base.postgres', 2.5, pos,
                {'operation': 'executeQuery', 'query': query, 'options': {'queryReplacement': reemplazos}}, CRED_PG, **extra)

def code(nombre, pos, js):
    return nodo(nombre, 'n8n-nodes-base.code', 2, pos, {'jsCode': js})

def descarga(nombre, pos, url):
    """Descarga una página como texto. Nunca para el flujo: si falla, sigue sin ese texto."""
    return nodo(nombre, 'n8n-nodes-base.httpRequest', 4.2, pos, {
        'url': url,
        'sendHeaders': True, 'headerParameters': {'parameters': [
            {'name': 'User-Agent', 'value': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36'},
            {'name': 'Accept', 'value': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'},   # sin esto, webs de IONOS/Duda responden en JSON
            {'name': 'Accept-Language', 'value': 'es-ES,es;q=0.9'}]},
        'options': {'allowUnauthorizedCerts': True, 'timeout': 15000,
                    'redirect': {'redirect': {'followRedirects': True, 'maxRedirects': 5}},
                    'response': {'response': {'fullResponse': True, 'neverError': True, 'responseFormat': 'text', 'outputPropertyName': 'body'}}}},
        onError='continueRegularOutput', alwaysOutputData=True)

# ---------- 1) POST /api/web-generar  {id: lead_id} ----------
y = 0
unir(
    webhook('POST /api/web-generar', 'POST', 'web-generar', [0, y]),
    code('Validar lead', [220, y], VALIDAR_ID),
    sql('Datos para web', [440, y], """SELECT v.id, v.negocio_id, v.nombre, v.municipio, v.telefono, v.web, v.rating, v.num_resenas, v.google_maps_url,
       v.no_contactar, v.carencias, v.por_comprobar, v.que_vender, v.gancho, v.whatsapp, v.chat_widget, v.reserva_online,
       v.adaptada_movil, v.https, p.sector, p.nombre AS proyecto, n.horario, n.direccion, n.lat, n.lng, n.tipos,
       n.estado_negocio, a.formulario
FROM v_leads v
JOIN proyectos p ON p.id = v.proyecto_id
JOIN negocios n ON n.id = v.negocio_id
LEFT JOIN LATERAL (SELECT formulario FROM auditorias_web y WHERE y.negocio_id = v.negocio_id ORDER BY revisada_at DESC LIMIT 1) a ON true
WHERE v.id = $1::uuid;
""", '={{ [ $json.id ] }}'),
    descarga('Descargar web', [660, y], "={{ $json.web || 'https://klass-ai.tech/' }}"),
    code('Elegir subpáginas', [880, y], elegir),
    descarga('Descargar subpáginas', [1100, y], '={{ $json.url }}'),
    code('Extraer texto', [1320, y], extraer),
    code('Preparar web', [1540, y], preparar),
    nodo('Claude (web)', 'n8n-nodes-base.httpRequest', 4.2, [1760, y], {
        'method': 'POST', 'url': 'https://api.anthropic.com/v1/messages',
        'authentication': 'predefinedCredentialType', 'nodeCredentialType': 'anthropicApi',
        'sendHeaders': True, 'headerParameters': {'parameters': [{'name': 'anthropic-version', 'value': '2023-06-01'}]},
        'sendBody': True, 'specifyBody': 'json', 'jsonBody': '={{ JSON.stringify($json.body) }}',
        'options': {'timeout': 180000}}, {'anthropicApi': {'id': '', 'name': 'Anthropic'}}),
    code('Montar web', [1980, y], montar),
    sql('Guardar web', [2200, y], """WITH u AS (
  INSERT INTO uso_api (servicio, llamadas) VALUES ('anthropic', 1)
  ON CONFLICT (fecha, servicio) DO UPDATE SET llamadas = uso_api.llamadas + 1
), v AS (SELECT COALESCE(MAX(version), 0) + 1 AS n FROM webs WHERE negocio_id = $1::uuid)
INSERT INTO webs (negocio_id, lead_id, version, estado, estilo, contenido, html, modelo_ia, version_skill, error_detalle)
SELECT $1::uuid, $2::uuid, v.n, $3, NULLIF($4, ''), NULLIF($5, '')::jsonb, NULLIF($6, ''), $7, $8, NULLIF($9, '') FROM v
RETURNING id, version, estado, error_detalle, creado_en;
""", '={{ [ $json.negocio_id, $json.lead_id, $json.estado, $json.estilo, $json.contenido, $json.html, $json.modelo_ia, $json.version_skill, $json.error_detalle ] }}'),
)

# ---------- 2) GET /api/web?lead_id=  (última versión de la web de ese lead) ----------
y = 300
unir(
    webhook('GET /api/web', 'GET', 'web', [0, y]),
    sql('Última web', [440, y], """SELECT w.id, w.version, w.estado, w.estilo, w.html, w.slug, w.error_detalle, w.creado_en, w.publicado_en,
       w.fecha_expiracion, w.visitas, w.ultima_visita,
       (SELECT count(*) FROM webs z WHERE z.negocio_id = w.negocio_id) AS versiones
FROM webs w
JOIN leads l ON l.negocio_id = w.negocio_id
WHERE l.id = NULLIF($1, '')::uuid
ORDER BY w.version DESC
LIMIT 1;
""", "={{ [ /^[0-9a-f-]{36}$/i.test($json.query.lead_id || '') ? $json.query.lead_id : '' ] }}", siempre=True),
)

# ---------- 3) POST /api/web-publicar  {id: web_id} ----------
y = 600
unir(
    webhook('POST /api/web-publicar', 'POST', 'web-publicar', [0, y]),
    code('Validar web', [220, y], VALIDAR_ID),
    sql('Publicar', [440, y], """-- Publica esta versión 30 días. La versión publicada anterior se archiva y le cede su enlace,
-- así el enlace que ya enviaste al cliente sigue funcionando con la versión nueva.
WITH w AS (
  SELECT w.id, w.negocio_id, n.nombre FROM webs w JOIN negocios n ON n.id = w.negocio_id
  WHERE w.id = $1::uuid AND w.estado IN ('Lista para revisión', 'Publicada', 'Archivada') AND w.html IS NOT NULL
), previo AS (   -- enlace que ya tenía este negocio (se lee antes de cambiar nada)
  SELECT x.slug FROM webs x JOIN w ON x.negocio_id = w.negocio_id
  WHERE x.id <> w.id AND x.slug IS NOT NULL ORDER BY x.publicado_en DESC NULLS LAST LIMIT 1
), anterior AS (
  UPDATE webs x SET estado = 'Archivada', slug = NULL
  FROM w WHERE x.negocio_id = w.negocio_id AND x.id <> w.id AND x.slug IS NOT NULL
  RETURNING x.id
)
UPDATE webs x SET estado = 'Publicada', publicado_en = now(), fecha_expiracion = now() + interval '30 days',
  slug = COALESCE(x.slug, (SELECT slug FROM previo),
    trim(both '-' FROM left(regexp_replace(lower(translate(w.nombre, 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun')), '[^a-z0-9]+', '-', 'g'), 48))
    || '-' || left(replace(x.id::text, '-', ''), 6))
FROM w WHERE x.id = w.id
RETURNING x.id, x.slug, x.estado, x.publicado_en, x.fecha_expiracion;
""", '={{ [ $json.id ] }}', siempre=True),
)

# ---------- 4) Demo pública: https://demos.klass-ai.tech/<slug>  (sin contraseña, solo lectura) ----------
y = 900
NO_DISPONIBLE = ('<!DOCTYPE html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
                 '<meta name="robots" content="noindex"><title>Demo no disponible</title>'
                 '<body style="margin:0;min-height:100vh;display:grid;place-items:center;font:16px/1.5 system-ui,sans-serif;background:#f6f3f1;color:#222">'
                 '<main style="max-width:420px;padding:24px;text-align:center"><h1 style="font-size:24px">Esta demo ya no está disponible</h1>'
                 '<p>Las propuestas de diseño de Klass AI caducan a los 30 días. Si quieres verla de nuevo, escríbenos.</p></main></body></html>')
unir(
    webhook('GET demo/:slug (pública)', 'GET', 'demo/:slug', [0, y], auth=False, modo='responseNode', webhookId=DEMO_WEBHOOK_ID),
    sql('Buscar demo', [440, y], """WITH h AS (
  UPDATE webs SET visitas = visitas + 1, ultima_visita = now()
  WHERE slug = $1 AND estado = 'Publicada' AND fecha_expiracion > now()
  RETURNING html
)
SELECT COALESCE((SELECT html FROM h), $2) AS html, EXISTS (SELECT 1 FROM h) AS ok;
""", "={{ [ String($json.params.slug || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 80), " + json.dumps(NO_DISPONIBLE) + " ] }}", siempre=True),
    nodo('Responder demo', 'n8n-nodes-base.respondToWebhook', 1.1, [660, y], {
        'respondWith': 'text', 'responseBody': '={{ $json.html }}',
        'options': {'responseCode': '={{ $json.ok ? 200 : 404 }}', 'responseHeaders': {'entries': [
            {'name': 'Content-Type', 'value': 'text/html; charset=utf-8'},
            {'name': 'X-Robots-Tag', 'value': 'noindex, nofollow'},
            {'name': 'Cache-Control', 'value': 'no-store'},
            {'name': 'Referrer-Policy', 'value': 'strict-origin-when-cross-origin'},
            {'name': 'X-Content-Type-Options', 'value': 'nosniff'}]}}}),
)

wf = {'name': 'Agencia OS · Constructor web', 'nodes': nodes, 'connections': conns,
      'settings': {'executionOrder': 'v1', 'timezone': 'Europe/Madrid'}, 'pinData': {}}
salida = REPO / 'n8n' / 'constructor-web.json'
salida.write_text(json.dumps(wf, ensure_ascii=False, indent=2) + '\n')
print('OK', salida.relative_to(REPO), f'{len(nodes)} nodos', f'{salida.stat().st_size // 1024} KB')

#!/usr/bin/env python3
"""Monta n8n/chat-demo.json (chat con IA + reservas en el calendario de demos) desde constructor/n8n/chat/*.js.
Uso: python3 constructor/build-chat.py"""
import json, pathlib
RAIZ = pathlib.Path(__file__).resolve().parent
REPO = RAIZ.parent
js = lambda n: (RAIZ / 'n8n' / 'chat' / f'{n}.js').read_text()
CRED_PG = {'postgres': {'id': '', 'name': 'Agencia DB'}}
CRED_GCAL = {'googleCalendarOAuth2Api': {'id': '', 'name': 'Google Calendar (demos)'}}
nodes, conns = [], {}
def nodo(nombre, tipo, version, pos, params, cred=None, **extra):
    n = {'parameters': params, 'name': nombre, 'type': tipo, 'typeVersion': version, 'position': pos, 'id': f'ch-{len(nodes)+1:02d}'}
    if cred: n['credentials'] = cred
    n.update(extra); nodes.append(n); return nombre
def unir(a, b, salida=0):
    c = conns.setdefault(a, {'main': []})['main']
    while len(c) <= salida: c.append([])
    c[salida].append({'node': b, 'type': 'main', 'index': 0})
def code(nombre, pos, src): return nodo(nombre, 'n8n-nodes-base.code', 2, pos, {'jsCode': src})
def gcal(nombre, pos, metodo, url, extra):
    p = {'method': metodo, 'url': url, 'authentication': 'predefinedCredentialType', 'nodeCredentialType': 'googleCalendarOAuth2Api', 'options': {'timeout': 15000}}
    p.update(extra); return nodo(nombre, 'n8n-nodes-base.httpRequest', 4.2, pos, p, CRED_GCAL)
CAL = "https://www.googleapis.com/calendar/v3/calendars/{{ encodeURIComponent($json.calendario_id) }}/events"

a = nodo('POST demo-chat (pública)', 'n8n-nodes-base.webhook', 2, [0, 0],
         {'httpMethod': 'POST', 'path': 'demo-chat', 'authentication': 'none', 'responseMode': 'lastNode',
          'responseData': 'firstEntryJson', 'options': {}})
b = code('Validar', [220, 0], js('validar'))
c = nodo('Datos de la demo', 'n8n-nodes-base.postgres', 2.5, [440, 0], {'operation': 'executeQuery', 'query': """WITH w AS (
  SELECT w.id, w.negocio_id, w.contenido FROM webs w
  WHERE w.html IS NOT NULL
    AND ((w.slug = NULLIF($1, '') AND w.estado = 'Publicada' AND w.fecha_expiracion > now()) OR w.id::text = NULLIF($2, ''))
  ORDER BY w.version DESC LIMIT 1
), u AS (
  INSERT INTO chat_uso (web_id, fecha, mensajes) SELECT id, current_date, 1 FROM w
  ON CONFLICT (web_id, fecha) DO UPDATE SET mensajes = chat_uso.mensajes + 1
  RETURNING mensajes
), a AS (
  INSERT INTO uso_api (servicio, llamadas) SELECT 'anthropic', 1 FROM w
  ON CONFLICT (fecha, servicio) DO UPDATE SET llamadas = uso_api.llamadas + 1
)
SELECT w.id AS web_id, w.negocio_id, w.contenido, n.nombre, n.horario, n.direccion, n.telefono, n.municipio,
       (SELECT mensajes FROM u) AS mensajes_hoy
FROM w JOIN negocios n ON n.id = w.negocio_id;
""", 'options': {'queryReplacement': '={{ [ $json.slug, $json.web_id ] }}'}}, CRED_PG, alwaysOutputData=True)
d = code('Preparar chat', [660, 0], js('preparar'))
e = nodo('Claude (chat)', 'n8n-nodes-base.httpRequest', 4.2, [880, 0], {
    'method': 'POST', 'url': 'https://api.anthropic.com/v1/messages',
    'authentication': 'predefinedCredentialType', 'nodeCredentialType': 'anthropicApi',
    'sendHeaders': True, 'headerParameters': {'parameters': [{'name': 'anthropic-version', 'value': '2023-06-01'}]},
    'sendBody': True, 'specifyBody': 'json', 'jsonBody': '={{ JSON.stringify($json.body) }}', 'options': {'timeout': 60000}},
    {'anthropicApi': {'id': '', 'name': 'Anthropic'}})
f = code('Interpretar', [1100, 0], js('interpretar'))
g = gcal('Citas del día', [1320, 0], 'GET', '=' + CAL, {
    'sendQuery': True, 'queryParameters': {'parameters': [
        {'name': 'timeMin', 'value': '={{ $json.timeMin }}'}, {'name': 'timeMax', 'value': '={{ $json.timeMax }}'},
        {'name': 'singleEvents', 'value': 'true'}, {'name': 'maxResults', 'value': '100'},
        {'name': 'privateExtendedProperty', 'value': '={{ "demo_negocio=" + $json.negocio_id }}'}]}})
h = code('Calcular huecos', [1540, 0], js('huecos'))
i = nodo('¿Reservar?', 'n8n-nodes-base.if', 2, [1760, 0], {'conditions': {
    'options': {'caseSensitive': True, 'leftValue': '', 'typeValidation': 'loose'},
    'conditions': [{'id': 'b1f0c6a2-3d4e-4f5a-8b9c-0d1e2f3a4b5c', 'leftValue': '={{ $json.reservar_inicio }}', 'rightValue': '',
                    'operator': {'type': 'string', 'operation': 'notEmpty', 'singleValue': True}}],
    'combinator': 'and'}, 'options': {}})
j = gcal('Crear cita', [1980, -120], 'POST', '=' + CAL, {
    'sendBody': True, 'specifyBody': 'json', 'jsonBody': """={{ JSON.stringify({
  summary: '[Demo] ' + $json.nombre_negocio + ' · ' + $json.nombre_cliente,
  description: 'Reserva de prueba hecha desde la demo de Klass AI (chat). No es una cita real.',
  start: { dateTime: $json.reservar_inicio, timeZone: 'Europe/Madrid' },
  end: { dateTime: $json.reservar_fin, timeZone: 'Europe/Madrid' },
  extendedProperties: { private: { demo_negocio: $json.negocio_id, demo_web: $json.web_id } }
}) }}"""})
k = code('Responder', [2200, 0], js('responder'))
for x, y in [(a, b), (b, c), (c, d), (d, e), (e, f), (f, g), (g, h), (h, i)]: unir(x, y)
unir(i, j, 0); unir(j, k); unir(i, k, 1)
wf = {'name': 'Agencia OS · Chat de las demos', 'nodes': nodes, 'connections': conns,
      'settings': {'executionOrder': 'v1', 'timezone': 'Europe/Madrid'}, 'pinData': {}}
out = REPO / 'n8n' / 'chat-demo.json'
out.write_text(json.dumps(wf, ensure_ascii=False, indent=2) + '\n')
print('OK', out.relative_to(REPO), len(nodes), 'nodos')

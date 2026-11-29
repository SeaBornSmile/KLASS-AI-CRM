#!/usr/bin/env bash
# =====================================================================
#  Agencia OS — instalación del VPS (Ubuntu 24.04, Hostinger KVM 2)
#  Uso:  bash install.sh        (como root)
#  Instala: Docker, cortafuegos, Traefik con HTTPS, PostgreSQL, n8n,
#           CRM, copia diaria de la base de datos y monitor con Telegram.
#  Se puede volver a ejecutar: no sobrescribe contraseñas ni datos.
# =====================================================================
set -euo pipefail
DIR=/opt/agencia-os
[ "$(id -u)" -eq 0 ] || { echo "Ejecútalo como root (sudo -i)"; exit 1; }
grep -q '24.04' /etc/os-release || echo "Aviso: pensado para Ubuntu 24.04"

echo "== 1/6 Sistema y Docker =="
export DEBIAN_FRONTEND=noninteractive
apt-get update -q && apt-get upgrade -yq
apt-get install -yq ca-certificates curl openssl ufw unattended-upgrades dnsutils
command -v docker >/dev/null || curl -fsSL https://get.docker.com | sh
systemctl enable --now docker

echo "== 2/6 Cortafuegos (solo SSH, 80 y 443) =="
ufw allow OpenSSH >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null
ufw --force enable >/dev/null

echo "== 3/6 Ficheros en $DIR =="
mkdir -p "$DIR" && cd "$DIR"
mkdir -p letsencrypt backups traefik
mkdir -p "$(dirname 'docker-compose.yml')"
cat > 'docker-compose.yml' <<'AGENCIA_EOF'
# Agencia OS — stack del VPS
# Traefik (HTTPS) + PostgreSQL + n8n + CRM (nginx) + copias diarias + monitor con aviso por Telegram
name: agencia-os

services:
  traefik:
    image: traefik:v3.6
    restart: unless-stopped
    command:
      - --providers.docker=true
      - --providers.docker.exposedbydefault=false
      - --entrypoints.web.address=:80
      - --entrypoints.web.http.redirections.entrypoint.to=websecure
      - --entrypoints.web.http.redirections.entrypoint.scheme=https
      - --entrypoints.websecure.address=:443
      - --certificatesresolvers.le.acme.tlschallenge=true
      - --certificatesresolvers.le.acme.email=${ACME_EMAIL}
      - --certificatesresolvers.le.acme.storage=/letsencrypt/acme.json
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro
      - ./letsencrypt:/letsencrypt
      - ./traefik/usersfile:/etc/traefik/usersfile:ro

  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      N8N_DB_PASSWORD: ${N8N_DB_PASSWORD}
      AGENCIA_DB_PASSWORD: ${AGENCIA_DB_PASSWORD}
      TZ: Europe/Madrid
    volumes:
      - pg_data:/var/lib/postgresql/data
      - ./db/01-init.sh:/docker-entrypoint-initdb.d/01-init.sh:ro
      - ./db/schema.sql:/schema/schema.sql:ro
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 10s
      timeout: 5s
      retries: 10
    # Sin puertos publicados: PostgreSQL solo es accesible desde dentro de Docker

  n8n:
    image: docker.n8n.io/n8nio/n8n:${N8N_VERSION:-latest}
    restart: unless-stopped
    environment:
      DB_TYPE: postgresdb
      DB_POSTGRESDB_HOST: postgres
      DB_POSTGRESDB_PORT: 5432
      DB_POSTGRESDB_DATABASE: n8n
      DB_POSTGRESDB_USER: n8n
      DB_POSTGRESDB_PASSWORD: ${N8N_DB_PASSWORD}
      N8N_HOST: ${N8N_DOMAIN}
      N8N_PORT: 5678
      N8N_PROTOCOL: https
      WEBHOOK_URL: https://${N8N_DOMAIN}/
      N8N_PROXY_HOPS: 1
      N8N_ENCRYPTION_KEY: ${N8N_ENCRYPTION_KEY}
      N8N_RUNNERS_ENABLED: "true"
      N8N_DIAGNOSTICS_ENABLED: "false"
      EXECUTIONS_DATA_PRUNE: "true"
      EXECUTIONS_DATA_MAX_AGE: 336
      GENERIC_TIMEZONE: Europe/Madrid
      TZ: Europe/Madrid
    volumes:
      - n8n_data:/home/node/.n8n
    depends_on:
      postgres:
        condition: service_healthy
    labels:
      - traefik.enable=true
      # Editor de n8n
      - traefik.http.routers.n8n.rule=Host(`${N8N_DOMAIN}`)
      - traefik.http.routers.n8n.entrypoints=websecure
      - traefik.http.routers.n8n.tls.certresolver=le
      - traefik.http.routers.n8n.service=n8n
      - traefik.http.services.n8n.loadbalancer.server.port=5678
      # API del CRM: https://APP/api/xxx -> webhook de n8n /webhook/xxx (protegido con usuario y contraseña)
      - traefik.http.routers.api.rule=Host(`${APP_DOMAIN}`) && PathPrefix(`/api/`)
      - traefik.http.routers.api.entrypoints=websecure
      - traefik.http.routers.api.tls.certresolver=le
      - traefik.http.routers.api.service=n8n
      - traefik.http.routers.api.middlewares=crm-auth,api-rewrite
      - traefik.http.middlewares.api-rewrite.replacepathregex.regex=^/api/(.*)
      - traefik.http.middlewares.api-rewrite.replacepathregex.replacement=/webhook/$$1
      # Webs demo públicas: https://DEMOS/<slug> -> webhook público del workflow «Constructor web».
      # Solo deja pasar /<slug> (letras, números y guiones): el resto de n8n NO es accesible desde este dominio.
      - traefik.http.routers.demos.rule=Host(`${DEMOS_DOMAIN}`) && PathRegexp(`^/[a-z0-9-]+/?$$`)
      - traefik.http.routers.demos.entrypoints=websecure
      - traefik.http.routers.demos.tls.certresolver=le
      - traefik.http.routers.demos.service=n8n
      - traefik.http.routers.demos.middlewares=demos-rewrite
      - traefik.http.middlewares.demos-rewrite.replacepathregex.regex=^/([a-z0-9-]+)/?$$
      - traefik.http.middlewares.demos-rewrite.replacepathregex.replacement=/webhook/${DEMOS_WEBHOOK_ID}/demo/$$1
      # Chat con IA de las demos: https://DEMOS/api/chat -> webhook público «demo-chat» (workflow «Chat de las demos»)
      - traefik.http.routers.demos-chat.rule=Host(`${DEMOS_DOMAIN}`) && Path(`/api/chat`)
      - traefik.http.routers.demos-chat.entrypoints=websecure
      - traefik.http.routers.demos-chat.tls.certresolver=le
      - traefik.http.routers.demos-chat.service=n8n
      - traefik.http.routers.demos-chat.middlewares=demos-chat-limit,demos-chat-cors,demos-chat-rewrite
      - traefik.http.middlewares.demos-chat-rewrite.replacepath.path=/webhook/demo-chat
      - traefik.http.middlewares.demos-chat-limit.ratelimit.average=20
      - traefik.http.middlewares.demos-chat-limit.ratelimit.period=1m
      - traefik.http.middlewares.demos-chat-limit.ratelimit.burst=10
      - traefik.http.middlewares.demos-chat-cors.headers.accesscontrolalloworiginlist=*
      - traefik.http.middlewares.demos-chat-cors.headers.accesscontrolallowmethods=POST,OPTIONS
      - traefik.http.middlewares.demos-chat-cors.headers.accesscontrolallowheaders=Content-Type

  crm:
    image: nginx:alpine
    restart: unless-stopped
    volumes:
      - ./crm:/usr/share/nginx/html:ro
    labels:
      - traefik.enable=true
      - traefik.http.routers.crm.rule=Host(`${APP_DOMAIN}`)
      - traefik.http.routers.crm.entrypoints=websecure
      - traefik.http.routers.crm.tls.certresolver=le
      - traefik.http.routers.crm.middlewares=crm-auth
      - traefik.http.middlewares.crm-auth.basicauth.usersfile=/etc/traefik/usersfile
      - traefik.http.services.crm.loadbalancer.server.port=80

  backup:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      PGPASSWORD: ${POSTGRES_PASSWORD}
      TZ: Europe/Madrid
    volumes:
      - ./backups:/backups
    depends_on:
      postgres:
        condition: service_healthy
    entrypoint: >
      sh -c 'while true; do
        f=/backups/dump-$$(date +%F).sql.gz;
        pg_dumpall -h postgres -U postgres | gzip > $$f.tmp && mv $$f.tmp $$f && echo "Copia OK $$f";
        find /backups -name "dump-*.sql.gz" -mtime +14 -delete;
        sleep 86400; done'

  monitor:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      TELEGRAM_BOT_TOKEN: ${TELEGRAM_BOT_TOKEN}
      TELEGRAM_CHAT_ID: ${TELEGRAM_CHAT_ID}
      SERVER_NAME: ${APP_DOMAIN}
      TZ: Europe/Madrid
    volumes:
      - ./monitor.sh:/monitor.sh:ro
      - /:/host:ro
    entrypoint: ["sh", "/monitor.sh"]

volumes:
  pg_data:
  n8n_data:
AGENCIA_EOF
mkdir -p "$(dirname 'db/01-init.sh')"
cat > 'db/01-init.sh' <<'AGENCIA_EOF'
#!/bin/bash
# Se ejecuta SOLO la primera vez que arranca PostgreSQL (volumen vacío)
set -e
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" <<-EOSQL
  CREATE USER n8n WITH PASSWORD '${N8N_DB_PASSWORD}';
  CREATE DATABASE n8n OWNER n8n;
  CREATE USER agencia WITH PASSWORD '${AGENCIA_DB_PASSWORD}';
  CREATE DATABASE agencia OWNER agencia;
EOSQL
psql -v ON_ERROR_STOP=1 --username agencia --dbname agencia -f /schema/schema.sql
AGENCIA_EOF
chmod 755 'db/01-init.sh'
mkdir -p "$(dirname 'db/schema.sql')"
cat > 'db/schema.sql' <<'AGENCIA_EOF'
-- Agencia OS — esquema de la base de datos "agencia"
-- Fuentes: Google Places (negocios), revisión automática de webs, Claude (diagnóstico), SerpAPI/búsqueda (competencia)

CREATE TABLE proyectos (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre      text NOT NULL,
  sector      text,
  zona        text,
  servicios   text[] NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- Cada búsqueda lanzada contra Google Places (para saber qué se buscó, cuándo y cuánto costó)
CREATE TABLE busquedas (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proyecto_id   uuid REFERENCES proyectos(id) ON DELETE CASCADE,
  consulta      text NOT NULL,          -- p. ej. "clínica estética en Getxo"
  zona          text,
  resultados    int NOT NULL DEFAULT 0,
  llamadas_api  int NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Negocios reales tal como los devuelve Google Places
CREATE TABLE negocios (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  place_id        text UNIQUE NOT NULL,  -- id de Google: evita duplicados
  nombre          text NOT NULL,
  direccion       text,
  municipio       text,
  lat             double precision,
  lng             double precision,
  telefono        text,
  web             text,
  google_maps_url text,
  rating          numeric(2,1),
  num_resenas     int,
  horario         jsonb,
  tipos           text[],
  estado_negocio  text,                  -- OPERATIONAL, CLOSED_TEMPORARILY...
  no_contactar    boolean NOT NULL DEFAULT false,  -- baja / oposición (RGPD): nunca se le vuelve a contactar
  fuente          text NOT NULL DEFAULT 'google_places',
  capturado_at    timestamptz NOT NULL DEFAULT now(),
  actualizado_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX negocios_municipio_idx ON negocios (municipio);

-- Resultado de revisar la web del negocio (hechos comprobados, no opiniones)
CREATE TABLE auditorias_web (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  negocio_id       uuid NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,
  url              text NOT NULL,
  responde         boolean,             -- la web carga
  codigo_http      int,
  https            boolean,
  adaptada_movil   boolean,             -- tiene meta viewport
  whatsapp         boolean,             -- enlace wa.me / api.whatsapp.com
  chat_widget      text,                -- tawk, tidio, intercom, crisp... o null
  reserva_online   text,                -- calendly, doctoralia, treatwell, booksy... o null
  formulario       boolean,
  email_publico    text,                -- solo si aparece publicado en la web
  cms              text,                -- wordpress, wix, shopify...
  tiempo_carga_ms  int,
  detalles         jsonb,
  revisada_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auditorias_negocio_idx ON auditorias_web (negocio_id, revisada_at DESC);

-- Diagnóstico de Claude basado en negocios + auditorias_web
CREATE TABLE diagnosticos (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  negocio_id     uuid NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,
  proyecto_id    uuid REFERENCES proyectos(id) ON DELETE CASCADE,
  oportunidad    int CHECK (oportunidad BETWEEN 0 AND 100),
  carencias      jsonb NOT NULL DEFAULT '[]',
  por_comprobar  jsonb NOT NULL DEFAULT '[]',
  que_vender     text,
  setup_eur      numeric(10,2),
  mensual_eur    numeric(10,2),
  gancho         text,
  canal          text,
  mensaje        text,
  modelo         text,                  -- modelo de Claude usado
  puntuacion     jsonb,                 -- desglose de la fórmula de oportunidad
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX diagnosticos_negocio_idx ON diagnosticos (negocio_id, created_at DESC);

-- Cartera comercial (Kanban)
CREATE TABLE leads (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proyecto_id    uuid NOT NULL REFERENCES proyectos(id) ON DELETE CASCADE,
  negocio_id     uuid NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,
  estado         text NOT NULL DEFAULT 'Nuevo'
                 CHECK (estado IN ('Nuevo','Contactado','Reunión','Propuesta','Ganado','Perdido')),
  valor_setup    numeric(10,2),
  valor_mensual  numeric(10,2),
  proxima_accion text,
  proxima_fecha  date,
  notas          text,
  guion          jsonb,                 -- guion de llamada generado por Claude
  guion_at       timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (proyecto_id, negocio_id)
);

-- Historial de cada lead (llamadas, mensajes, cambios de estado)
CREATE TABLE actividad (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id     uuid NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  tipo        text NOT NULL,            -- estado, llamada, whatsapp, email, nota, reunion
  detalle     text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Precios reales de agencias competidoras, siempre con la URL de donde salen
CREATE TABLE competencia_precios (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proyecto_id   uuid REFERENCES proyectos(id) ON DELETE CASCADE,
  agencia       text,
  servicio      text,
  precio_texto  text,                   -- tal como aparece en la web
  precio_min    numeric(10,2),
  precio_max    numeric(10,2),
  fuente_url    text NOT NULL,
  capturado_at  timestamptz NOT NULL DEFAULT now()
);

-- Control de gasto de APIs (Google Places, Anthropic, SerpAPI)
CREATE TABLE uso_api (
  fecha           date NOT NULL DEFAULT current_date,
  servicio        text NOT NULL,
  llamadas        int NOT NULL DEFAULT 0,
  coste_estimado  numeric(10,4) NOT NULL DEFAULT 0,
  PRIMARY KEY (fecha, servicio)
);

-- Vista práctica para el CRM: cada lead con su negocio, último diagnóstico y última auditoría
CREATE VIEW v_leads AS
SELECT l.*, n.nombre, n.municipio, n.telefono, n.web, n.rating, n.num_resenas, n.google_maps_url, n.no_contactar,
       d.oportunidad, d.carencias, d.por_comprobar, d.que_vender, d.gancho, d.canal, d.mensaje,
       a.whatsapp, a.chat_widget, a.reserva_online, a.adaptada_movil, a.https, d.puntuacion
FROM leads l
JOIN negocios n ON n.id = l.negocio_id
LEFT JOIN LATERAL (SELECT * FROM diagnosticos x WHERE x.negocio_id = l.negocio_id ORDER BY created_at DESC LIMIT 1) d ON true
LEFT JOIN LATERAL (SELECT * FROM auditorias_web y WHERE y.negocio_id = l.negocio_id ORDER BY revisada_at DESC LIMIT 1) a ON true;
AGENCIA_EOF
mkdir -p "$(dirname 'monitor.sh')"
cat > 'monitor.sh' <<'AGENCIA_EOF'
#!/bin/sh
# Comprueba cada 5 min PostgreSQL, n8n, el CRM y el disco. Avisa por Telegram solo cuando algo CAMBIA (cae o se recupera).
prev=""
send() {
  [ -z "$TELEGRAM_BOT_TOKEN" ] || [ -z "$TELEGRAM_CHAT_ID" ] && { echo "$1"; return; }
  wget -qO- "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
    --post-data "chat_id=${TELEGRAM_CHAT_ID}&text=$1" >/dev/null 2>&1 || echo "No se pudo avisar: $1"
}
send "Monitor de ${SERVER_NAME} arrancado"
while true; do
  bad=""
  pg_isready -h postgres -U postgres -t 5 >/dev/null 2>&1 || bad="$bad PostgreSQL"
  wget -q -T 10 --spider http://n8n:5678/healthz || bad="$bad n8n"
  wget -q -T 10 --spider http://crm/ || bad="$bad CRM"
  use=$(df -P /host | awk 'NR==2{gsub("%","",$5);print $5}')
  [ "${use:-0}" -ge 85 ] && bad="$bad disco_${use}%"
  if [ "$bad" != "$prev" ]; then
    if [ -n "$bad" ]; then send "ALERTA ${SERVER_NAME}: falla$bad"; else send "OK ${SERVER_NAME}: todo funciona de nuevo"; fi
    prev="$bad"
  fi
  sleep 300
done
AGENCIA_EOF
chmod 755 'monitor.sh'
mkdir -p "$(dirname 'crm/index.html')"
cat > 'crm/index.html' <<'AGENCIA_EOF'
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Klass AI · CRM</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Sofia+Sans+Condensed:wght@700;800&family=Instrument+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<style>
:root{color-scheme:light dark;--bg:light-dark(#fff,#120d0b);--ink:light-dark(#141414,#f4ede9);--mute:light-dark(#5d5753,#a99d97);--line:light-dark(#e7e2de,#2e2622);--card:light-dark(#f8f5f2,#1b1512);--acc:#ff4a1c;--acc2:light-dark(#c4300a,#ff7a55);--ok:light-dark(#1d7a42,#62d391);--warn:light-dark(#9a6200,#f0b450);--top:#111;--topink:#f6f1ee}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 "Instrument Sans",system-ui,sans-serif;overflow-x:clip}
h1,h2,h3{font-family:"Sofia Sans Condensed",sans-serif;font-weight:800;line-height:1.05;margin:0}
header{background:var(--top);color:var(--topink);padding:12px max(3vw,14px)}
.hrow{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;max-width:1400px;margin:0 auto}
.brand{font:800 28px/1 "Sofia Sans Condensed",sans-serif}.brand b{color:var(--acc)}
.hbtn{margin-left:auto;display:flex;gap:8px;flex-wrap:wrap}
button,.btn{font:600 14px/1 inherit;font-family:inherit;min-height:40px;padding:0 14px;border-radius:8px;border:1px solid var(--ink);background:transparent;color:var(--ink);cursor:pointer;display:inline-flex;align-items:center;gap:6px;text-decoration:none}
header button{border-color:#555;color:#fff}
button.pri{background:var(--acc);border-color:var(--acc);color:#fff}
button.sm,.btn.sm{min-height:32px;padding:0 10px;font-size:13px}
button:disabled{opacity:.5;cursor:default}
input,select,textarea{font:15px/1.4 inherit;font-family:inherit;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:8px 10px;min-height:40px;width:100%}
textarea{resize:vertical}
:focus-visible{outline:3px solid var(--acc);outline-offset:2px}
label{font-size:13px;font-weight:600;display:block;margin-bottom:4px}
main{max-width:1400px;margin:0 auto;padding:18px max(3vw,14px) 60px}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-bottom:16px}
.kpi{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px}
.kpi .v{font:800 34px/1 "Sofia Sans Condensed",sans-serif;white-space:nowrap}.kpi .l{font-size:13px;color:var(--mute)}
.filters{display:flex;flex-wrap:wrap;gap:10px;align-items:end;margin-bottom:14px}
.filters>div{flex:1 1 160px}.filters .q{flex:3 1 240px}
.seg{display:inline-flex;border:1px solid var(--line);border-radius:8px;overflow:hidden}
.seg button{border:0;border-radius:0;min-height:40px}.seg button[aria-pressed=true]{background:var(--ink);color:var(--bg)}
.chk{display:flex;gap:6px;align-items:center;font-size:14px;min-height:40px;white-space:nowrap}.chk input{width:auto;min-height:0;accent-color:var(--acc)}
.list{display:grid;gap:8px}
.row{display:grid;grid-template-columns:44px minmax(0,2.2fr) minmax(0,1.2fr) minmax(0,1.6fr) 120px;gap:14px;align-items:center;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px;cursor:pointer;text-align:left;width:100%;font:inherit;color:inherit}
.row:hover{border-color:var(--acc)}
.rk{font:800 22px/1 "Sofia Sans Condensed",sans-serif;color:var(--mute)}
.nm{font-weight:600}.sub{font-size:13px;color:var(--mute)}
.score{display:flex;align-items:center;gap:8px}.score b{font:800 26px/1 "Sofia Sans Condensed",sans-serif;width:36px;text-align:right}
.bar{flex:1;height:8px;border-radius:99px;background:var(--line);overflow:hidden}.bar i{display:block;height:100%;background:var(--acc)}
.badges{display:flex;flex-wrap:wrap;gap:4px}
.bd{font-size:12px;padding:2px 8px;border-radius:99px;border:1px solid var(--line);white-space:nowrap}
.bd.no{color:var(--acc2);border-color:currentColor}.bd.si{color:var(--ok);border-color:currentColor}
.pill{font-size:12px;font-weight:600;padding:4px 10px;border-radius:99px;color:#fff;white-space:nowrap;justify-self:start}
.board{display:grid;grid-template-columns:repeat(6,minmax(220px,1fr));gap:10px;overflow-x:auto;padding-bottom:10px}
.col{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px;min-height:300px;display:flex;flex-direction:column;gap:8px}
.col.over{border-color:var(--acc);border-style:dashed}
.col h3{font-size:20px;display:flex;justify-content:space-between}
.kc{background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:10px;cursor:grab;font-size:14px}
.kc:active{cursor:grabbing}
.empty{border:2px dashed var(--line);border-radius:12px;padding:30px;text-align:center;color:var(--mute)}
.err{color:var(--acc2);font-weight:600}
.drawer{position:fixed;inset:0;background:rgb(0 0 0/.45);display:flex;justify-content:flex-end;z-index:9}
.drawer[hidden]{display:none}
.panel{background:var(--bg);width:min(780px,100%);height:100%;overflow:auto;padding:20px max(3vw,16px) 40px;display:flex;flex-direction:column;gap:16px}
.sec{border-top:1px solid var(--line);padding-top:14px;display:grid;gap:8px}
.sec h3{font-size:20px}
.g2{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:10px}
.copybox{white-space:pre-wrap;background:var(--card);border:1px solid var(--line);border-radius:8px;padding:12px}
ul{margin:0;padding-left:18px}
.act{font-size:14px;border-left:3px solid var(--line);padding:2px 0 2px 10px}
.act b{text-transform:capitalize}
.modal{position:fixed;inset:0;background:rgb(0 0 0/.45);display:grid;place-items:center;z-index:10;padding:16px}
.modal[hidden]{display:none}
.mbox{background:var(--bg);border-radius:14px;padding:20px;width:min(480px,100%);display:grid;gap:12px}
.toast{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);background:var(--ink);color:var(--bg);padding:10px 16px;border-radius:10px;font-weight:600;z-index:20;max-width:90vw}
.toast[hidden]{display:none}

.say{background:var(--card);border-left:4px solid var(--acc);border-radius:6px;padding:10px 12px;white-space:pre-wrap}
.gstep{display:grid;gap:6px}.gstep h4{margin:6px 0 0;font-size:15px}
details.obj{border:1px solid var(--line);border-radius:8px;padding:6px 10px}details.obj summary{cursor:pointer;font-weight:600}
.runb{background:var(--card);border:1px solid var(--acc);border-radius:12px;padding:12px 14px;margin-bottom:14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}.runb .dot{width:10px;height:10px;border-radius:50%;background:var(--acc);animation:pl 1s infinite alternate}@keyframes pl{to{opacity:.25}}@media(prefers-reduced-motion:reduce){.runb .dot{animation:none}}
.big{font:800 64px/.9 "Sofia Sans Condensed",sans-serif;color:var(--acc)}
@media(max-width:820px){.row{grid-template-columns:34px minmax(0,1fr) 110px}.row .hide-s{display:none}}
</style>
</head>
<body>
<header><div class="hrow">
 <div class="brand">Klass <b>AI</b> · CRM</div>
 <div class="hbtn"><button id="bNueva" class="pri">Nueva búsqueda</button><button id="bRef">Actualizar</button><button id="bCsv">Exportar CSV</button></div>
</div></header>
<main>
 <div id="run" class="runb" hidden></div>
 <div class="kpis" id="kpis"></div>
 <div class="filters">
  <div class="q"><label for="fQ">Buscar</label><input id="fQ" placeholder="Nombre, municipio, servicio…" autocomplete="off"></div>
  <div><label for="fE">Estado</label><select id="fE"></select></div>
  <div><label for="fM">Municipio</label><select id="fM"></select></div>
  <div><label for="fO">Nota mínima</label><select id="fO"><option value="0">Cualquiera</option><option value="50">50+</option><option value="65">65+</option><option value="80">80+</option></select></div>
  <label class="chk"><input type="checkbox" id="fNC" checked> Ocultar «no contactar»</label>
  <div class="seg" role="group" aria-label="Vista"><button id="vList" aria-pressed="true">Ranking</button><button id="vBoard" aria-pressed="false">Tablero</button></div>
 </div>
 <div id="out"><div class="empty">Cargando leads…</div></div>
</main>

<div class="drawer" id="dr" hidden><div class="panel" role="dialog" aria-modal="true" aria-labelledby="dName" id="panel"></div></div>

<div class="modal" id="mNueva" hidden><form class="mbox" id="fNueva">
 <h2>Nueva búsqueda</h2>
 <p class="sub" style="margin:0">Busca negocios reales en Google, revisa sus webs y los puntúa. Tarda 1–3 minutos según el número de negocios.</p>
 <div><label for="nS">Sector</label><select id="nS" required><option value="">Elige un sector…</option><option value="clínica estética">Clínica estética</option><option value="centro de estética">Centro de estética</option><option value="clínica dental">Clínica dental</option><option value="fisioterapia">Fisioterapia</option><option value="osteopatía">Osteopatía</option><option value="podología">Podología</option><option value="psicólogo">Psicólogo</option><option value="nutricionista">Nutricionista</option><option value="óptica">Óptica</option><option value="clínica veterinaria">Clínica veterinaria</option><option value="peluquería">Peluquería</option><option value="barbería">Barbería</option><option value="gimnasio">Gimnasio</option><option value="centro de yoga y pilates">Centro de yoga y pilates</option><option value="academia">Academia</option><option value="autoescuela">Autoescuela</option><option value="inmobiliaria">Inmobiliaria</option><option value="asesoría">Asesoría</option><option value="gestoría">Gestoría</option><option value="abogados">Abogados</option><option value="taller mecánico">Taller mecánico</option><option value="reformas">Reformas</option><option value="fontanero">Fontanero</option><option value="electricista">Electricista</option><option value="cerrajero">Cerrajero</option><option value="restaurante">Restaurante</option><option value="hotel">Hotel</option><option value="floristería">Floristería</option><option value="__otro">Otro…</option></select><input id="nSO" placeholder="Escribe el sector" hidden style="margin-top:6px"></div>
 <div><label for="nZ">Zona</label><select id="nZ" required><option value="">Elige una zona…</option><optgroup label="Municipios de Bizkaia"><option value="Bilbao">Bilbao</option><option value="Barakaldo">Barakaldo</option><option value="Getxo">Getxo</option><option value="Portugalete">Portugalete</option><option value="Santurtzi">Santurtzi</option><option value="Basauri">Basauri</option><option value="Leioa">Leioa</option><option value="Sestao">Sestao</option><option value="Galdakao">Galdakao</option><option value="Durango">Durango</option><option value="Erandio">Erandio</option><option value="Amorebieta-Etxano">Amorebieta-Etxano</option><option value="Mungia">Mungia</option><option value="Bermeo">Bermeo</option><option value="Gernika-Lumo">Gernika-Lumo</option><option value="Sopela">Sopela</option><option value="Berango">Berango</option><option value="Urduliz">Urduliz</option><option value="Plentzia">Plentzia</option><option value="Gorliz">Gorliz</option><option value="Arrigorriaga">Arrigorriaga</option><option value="Etxebarri">Etxebarri</option><option value="Trapagaran">Trapagaran</option><option value="Ortuella">Ortuella</option><option value="Abanto-Zierbena">Abanto-Zierbena</option><option value="Muskiz">Muskiz</option><option value="Derio">Derio</option><option value="Zamudio">Zamudio</option><option value="Ermua">Ermua</option><option value="Elorrio">Elorrio</option><option value="Balmaseda">Balmaseda</option><option value="Zalla">Zalla</option><option value="Lekeitio">Lekeitio</option><option value="Ondarroa">Ondarroa</option><option value="Markina-Xemein">Markina-Xemein</option></optgroup><optgroup label="Barrios de Bilbao (más resultados por zona)"><option value="Abando, Bilbao">Abando</option><option value="Indautxu, Bilbao">Indautxu</option><option value="Deusto, Bilbao">Deusto</option><option value="Casco Viejo, Bilbao">Casco Viejo</option><option value="Santutxu, Bilbao">Santutxu</option><option value="Begoña, Bilbao">Begoña</option><option value="Basurto, Bilbao">Basurto</option><option value="Rekalde, Bilbao">Rekalde</option><option value="Zorrotza, Bilbao">Zorrotza</option><option value="San Ignacio, Bilbao">San Ignacio</option><option value="Txurdinaga, Bilbao">Txurdinaga</option><option value="Otxarkoaga, Bilbao">Otxarkoaga</option><option value="Bolueta, Bilbao">Bolueta</option><option value="Zabalburu, Bilbao">Zabalburu</option><option value="San Francisco, Bilbao">San Francisco</option><option value="Uribarri, Bilbao">Uribarri</option><option value="Zurbaran, Bilbao">Zurbaran</option><option value="Miribilla, Bilbao">Miribilla</option></optgroup><option value="__otro">Otra…</option></select><input id="nZO" placeholder="Escribe la zona (ej.: Vitoria-Gasteiz)" hidden style="margin-top:6px"></div>
 <div class="g2"><div><label for="nMax">Máximo de negocios</label><select id="nMax"><option>5</option><option>10</option><option selected>20</option></select></div>
 <div><label for="nP">Proyecto</label><input id="nP" value="Klass AI"></div></div>
 <div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" id="nCancel">Cancelar</button><button class="pri" type="submit" id="nGo">Lanzar</button></div>
 <div id="nMsg" class="sub"></div>
</form></div>

<div class="toast" id="toast" hidden></div>

<script>
{
const API = '/api';
const ESTADOS = ['Nuevo','Contactado','Reunión','Propuesta','Ganado','Perdido'];
const COL = {Nuevo:'#8a807b',Contactado:'#4b4541',Reunión:'#c4300a',Propuesta:'#ff4a1c',Ganado:'#1d7a42',Perdido:'#9c938e'};
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const eur = v => num(v).toLocaleString('es-ES', {maximumFractionDigits: 0}) + ' €';
const arr = v => Array.isArray(v) ? v : (typeof v === 'string' ? (() => { try { const x = JSON.parse(v); return Array.isArray(x) ? x : []; } catch (e) { return []; } })() : []);
const obj = v => v && typeof v === 'object' ? v : (typeof v === 'string' ? (() => { try { return JSON.parse(v); } catch (e) { return {}; } })() : {});
const safeUrl = u => /^https?:\/\//i.test(String(u || '')) ? String(u) : null;
const fdate = d => d ? new Date(d).toLocaleString('es-ES', {day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit'}) : '';
let leads = [], view = 'list', openId = null;

function toast(m){ const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 3200); }
async function api(path, opts = {}){
  const r = await fetch(API + path, {credentials: 'same-origin', headers: {'Content-Type': 'application/json'}, ...opts});
  const txt = await r.text();
  if (!r.ok) throw new Error(r.status === 401 ? 'Sesión caducada: recarga la página' : r.status === 404 ? 'La API no responde (¿está activo el workflow «API del CRM» en n8n?)' : 'Error ' + r.status + ': ' + txt.slice(0, 160));
  try { return txt ? JSON.parse(txt) : null; } catch (e) { return txt; }
}

async function load(){
  try {
    const data = await api('/leads');
    leads = (Array.isArray(data) ? data : [data]).filter(l => l && l.id);
    fillFilters(); render();
  } catch (e) { $('#out').innerHTML = `<div class="empty err">${esc(e.message)}</div>`; }
}
function fillFilters(){
  const keepE = $('#fE').value, keepM = $('#fM').value;
  $('#fE').innerHTML = ['Todos', ...ESTADOS].map(s => `<option>${s}</option>`).join('');
  const munis = [...new Set(leads.map(l => l.municipio).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  $('#fM').innerHTML = '<option value="">Todos</option>' + munis.map(m => `<option>${esc(m)}</option>`).join('');
  if (keepE) $('#fE').value = keepE; if (keepM && munis.includes(keepM)) $('#fM').value = keepM;
}
function filtered(){
  const q = $('#fQ').value.trim().toLowerCase(), e = $('#fE').value, m = $('#fM').value, o = num($('#fO').value), nc = $('#fNC').checked;
  return leads.filter(l => (!q || [l.nombre, l.municipio, l.que_vender, l.sector].join(' ').toLowerCase().includes(q))
    && (!e || e === 'Todos' || l.estado === e) && (!m || l.municipio === m) && num(l.oportunidad) >= o && (!nc || !l.no_contactar));
}
function kpis(){
  const vivos = leads.filter(l => l.estado !== 'Perdido' && !l.no_contactar);
  const curso = leads.filter(l => ['Contactado','Reunión','Propuesta'].includes(l.estado)).length;
  const gan = leads.filter(l => l.estado === 'Ganado');
  const hoy = new Date().toISOString().slice(0, 10);
  const pend = leads.filter(l => l.proxima_fecha && String(l.proxima_fecha).slice(0, 10) <= hoy && !['Ganado','Perdido'].includes(l.estado)).length;
  const k = [['Leads', leads.length], ['En curso', curso], ['Acciones para hoy o atrasadas', pend], ['Ganados', gan.length],
             ['Cuota mensual ganada', eur(gan.reduce((a, l) => a + num(l.valor_mensual), 0))], ['Altas posibles', eur(vivos.filter(l => l.estado !== 'Ganado').reduce((a, l) => a + num(l.valor_setup), 0))]];
  $('#kpis').innerHTML = k.map(([l, v]) => `<div class="kpi"><div class="v">${esc(v)}</div><div class="l">${l}</div></div>`).join('');
}
const pill = e => `<span class="pill" style="background:${COL[e] || '#888'}">${esc(e)}</span>`;
function badges(l){
  const b = [];
  if (!l.web) b.push('<span class="bd no">Sin web</span>');
  else {
    b.push(l.whatsapp ? '<span class="bd si">WhatsApp</span>' : '<span class="bd no">Sin WhatsApp</span>');
    b.push(l.reserva_online ? `<span class="bd si">${esc(l.reserva_online)}</span>` : '<span class="bd no">Sin reservas</span>');
    if (l.chat_widget) b.push(`<span class="bd si">${esc(l.chat_widget)}</span>`);
    if (l.adaptada_movil === false) b.push('<span class="bd no">No móvil</span>');
  }
  if (obj(l.puntuacion).posible_cadena) b.push('<span class="bd">Posible cadena</span>');
  if (l.no_contactar) b.push('<span class="bd no">No contactar</span>');
  return `<div class="badges">${b.join('')}</div>`;
}
function render(){
  kpis();
  const L = filtered();
  if (!leads.length) { $('#out').innerHTML = '<div class="empty">Aún no hay leads. Pulsa <strong>Nueva búsqueda</strong>.</div>'; return; }
  if (!L.length) { $('#out').innerHTML = '<div class="empty">Ningún lead con estos filtros.</div>'; return; }
  if (view === 'list') {
    $('#out').innerHTML = '<div class="list">' + L.map((l, i) => `<button class="row" data-id="${esc(l.id)}">
      <span class="rk">${i + 1}</span>
      <span><span class="nm">${esc(l.nombre)}</span><br><span class="sub">${esc(l.municipio || '')}${l.rating ? ' · ' + esc(l.rating) + '★ (' + esc(l.num_resenas ?? '?') + ')' : ''}</span></span>
      <span class="score"><b>${l.oportunidad ?? '–'}</b><span class="bar"><i style="width:${num(l.oportunidad)}%"></i></span></span>
      <span class="hide-s">${badges(l)}<span class="sub">${esc(l.que_vender || '')}</span></span>
      <span>${pill(l.estado)}${l.proxima_fecha ? `<br><span class="sub">${esc(String(l.proxima_fecha).slice(0, 10))}</span>` : ''}</span></button>`).join('') + '</div>';
  } else {
    $('#out').innerHTML = '<div class="board">' + ESTADOS.map(e => { const C = L.filter(l => l.estado === e);
      return `<div class="col" data-estado="${e}"><h3><span>${e}</span><span class="sub">${C.length}</span></h3>${C.map(l => `<div class="kc" draggable="true" data-id="${esc(l.id)}" tabindex="0">
        <div class="nm">${esc(l.nombre)}</div><div class="sub">${esc(l.municipio || '')} · nota ${l.oportunidad ?? '–'}</div><div class="sub">${eur(l.valor_setup)} + ${eur(l.valor_mensual)}/mes</div></div>`).join('')}</div>`; }).join('') + '</div>';
  }
}

/* Ficha */
async function openLead(id){
  const l = leads.find(x => x.id === id); if (!l) return; openId = id;
  const p = obj(l.puntuacion);
  const web = safeUrl(l.web), maps = safeUrl(l.google_maps_url);
  $('#panel').innerHTML = `
   <div style="display:flex;justify-content:space-between;gap:10px;align-items:start"><div><h2 id="dName">${esc(l.nombre)}</h2><div class="sub">${esc(l.municipio || '')} · ${esc(l.sector || '')}</div></div><button class="sm" id="dX">Cerrar</button></div>
   <div style="display:flex;gap:8px;flex-wrap:wrap">
     ${l.telefono ? `<a class="btn sm" href="tel:${esc(String(l.telefono).replace(/\s/g, ''))}">Llamar ${esc(l.telefono)}</a>` : ''}
     ${web ? `<a class="btn sm" href="${esc(web)}" target="_blank" rel="noopener">Web</a>` : ''}
     ${maps ? `<a class="btn sm" href="${esc(maps)}" target="_blank" rel="noopener">Google Maps</a>` : ''}
     <button class="sm" id="dBuilder">Copiar datos para el constructor web</button>
   </div>
   <div class="sec"><div style="display:flex;gap:16px;align-items:center"><div class="big">${l.oportunidad ?? '–'}</div><div class="sub">Hueco ${p.hueco ?? '–'}/50 · Capacidad ${p.capacidad ?? '–'}/30 · Facilidad ${p.facilidad ?? '–'}/20<br>${arr(p.detalle).map(esc).join(' · ')}</div></div>${badges(l)}</div>
   <div class="sec"><h3>Qué venderle</h3><div><strong>${esc(l.que_vender || '—')}</strong></div><div>${eur(l.valor_setup)} de alta + ${eur(l.valor_mensual)}/mes</div><div class="sub">${esc(l.gancho || '')}</div></div>
   <div class="sec"><h3>Mensaje (${esc(l.canal || 'canal sin definir')})</h3><div class="copybox">${esc(l.mensaje || '—')}</div><div><button class="sm" id="dCopy">Copiar mensaje</button></div></div>
   <div class="sec"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h3>Guion de llamada</h3><span style="display:flex;gap:6px"><button class="sm pri" id="dGuionGo">Preparar guion</button><button class="sm" id="dGuionCopy" hidden>Copiar guion</button></span></div>
    <div id="dGuion" class="sub">Cargando…</div>
    <details class="obj"><summary>Claves para cualquier llamada</summary><ol>
     <li>Llamas para <strong>preguntar</strong>, no para vender: el objetivo es una demo de 10 minutos o saber quién decide.</li>
     <li>En la primera frase di <strong>algo concreto</strong> que has visto de su negocio: demuestra que no es una llamada en cadena.</li>
     <li>Haz una pregunta y <strong>calla</strong>. Deja que te cuenten; repite con tus palabras lo que te digan antes de proponer nada.</li>
     <li>Habla un poco más despacio de lo normal y sonríe: se nota al teléfono.</li>
     <li>Pide poco y concreto: «10 minutos, ¿mejor el martes a las 11 o el jueves a las 17?».</li>
     <li>Un «no» hoy no es para siempre: agradece, pregunta si puedes volver a llamar más adelante y <strong>apúntalo en el CRM</strong> al colgar.</li>
    </ol></details></div>
   <div class="sec g2"><div><h3>Le falta</h3><ul>${arr(l.carencias).map(x => `<li>${esc(x)}</li>`).join('') || '<li>—</li>'}</ul></div><div><h3>Comprobar antes de contactar</h3><ul>${arr(l.por_comprobar).map(x => `<li>${esc(x)}</li>`).join('') || '<li>—</li>'}</ul></div></div>
   <div class="sec"><h3>Seguimiento</h3>
    <div class="g2"><div><label for="dE">Estado</label><select id="dE">${ESTADOS.map(e => `<option${e === l.estado ? ' selected' : ''}>${e}</option>`).join('')}</select></div>
    <div><label for="dF">Fecha próxima acción</label><input type="date" id="dF" value="${esc(String(l.proxima_fecha || '').slice(0, 10))}"></div></div>
    <div><label for="dA">Próxima acción</label><input id="dA" value="${esc(l.proxima_accion || '')}" placeholder="Llamar el martes por la mañana"></div>
    <div><label for="dN">Notas</label><textarea id="dN" rows="3">${esc(l.notas || '')}</textarea></div>
    <div class="g2"><div><label for="dT">Registrar contacto</label><select id="dT"><option value="">—</option><option value="llamada">Llamada</option><option value="whatsapp">WhatsApp</option><option value="email">Email</option><option value="visita">Visita</option><option value="reunion">Reunión</option><option value="nota">Nota</option></select></div>
    <div><label for="dD">Qué pasó</label><input id="dD" placeholder="Habló con la recepcionista; llamar a la doctora"></div></div>
    <label class="chk"><input type="checkbox" id="dNC"${l.no_contactar ? ' checked' : ''}> No contactar (ha pedido no recibir comunicaciones)</label>
    <div><button class="pri" id="dSave">Guardar</button> <span class="sub" id="dMsg"></span></div>
   </div>
   <div class="sec"><h3>Historial</h3><div id="dHist" class="sub">Cargando…</div></div>
   <div class="sec"><h3>Revisión de la web</h3><div id="dAud" class="sub">Cargando…</div></div>`;
  $('#dr').hidden = false; $('#dX').focus();
  $('#dX').onclick = closeLead;
  $('#dCopy').onclick = () => copy(l.mensaje || '');
  $('#dSave').onclick = () => saveLead(l);
  $('#dGuionGo').onclick = () => makeGuion(l);
  $('#dGuionCopy').onclick = () => copy(guionText(l._detalle && l._detalle.guion), 'Guion copiado');
  $('#dBuilder').onclick = () => copy(JSON.stringify(builderData(l), null, 2), 'Datos copiados: pégalos en el constructor web');
  try {
    const d = await api('/lead-detalle?id=' + encodeURIComponent(id)); if (openId !== id) return;
    l._detalle = d;
    renderGuion(d && d.guion, d && d.guion_at);
    const acts = arr(d && d.actividad);
    $('#dHist').innerHTML = acts.length ? acts.map(a => `<div class="act"><b>${esc(a.tipo)}</b> · ${esc(fdate(a.fecha))}<br>${esc(a.detalle || '')}</div>`).join('') : 'Sin actividad todavía.';
    const au = d && d.auditoria ? obj(d.auditoria) : null, det = au ? obj(au.detalles) : {};
    const si = v => v === true ? 'sí' : v === false ? 'no detectado' : 'no comprobado';
    $('#dAud').innerHTML = !au ? 'Sin web revisada.' : `<ul>
      <li>Carga: ${au.responde ? 'sí' : 'no'} (código ${esc(au.codigo_http ?? '—')}) · HTTPS: ${au.https ? 'sí' : 'no'} · Móvil: ${si(au.adaptada_movil)}</li>
      <li>WhatsApp: ${si(au.whatsapp)} · Chat: ${esc(au.chat_widget || 'no detectado')} · Reservas: ${esc(au.reserva_online || 'no detectadas')} · Formulario: ${si(au.formulario)}</li>
      <li>Plataforma: ${esc(au.cms || 'no identificada')} · Email publicado: ${esc(au.email_publico || 'no')} · Copyright: ${esc(det.anio_copyright || 'no aparece')}</li>
      <li>Páginas revisadas: inicio${arr(det.subpaginas_revisadas).length ? ' + ' + arr(det.subpaginas_revisadas).length + ' de contacto/cita' : ''} · ${esc(fdate(au.revisada_at))}</li></ul>`;
  } catch (e) { $('#dHist').innerHTML = `<span class="err">${esc(e.message)}</span>`; $('#dAud').textContent = ''; $('#dGuion').textContent = ''; }
}
function renderGuion(g, at){
  const box = $('#dGuion'); if (!box) return;
  g = g ? obj(g) : null;
  $('#dGuionGo').textContent = g ? 'Rehacer guion' : 'Preparar guion';
  $('#dGuionCopy').hidden = !g;
  if (!g) { box.innerHTML = 'Todavía no hay guion para este negocio. Pulsa <strong>Preparar guion</strong>: Claude lo escribe con sus datos reales en unos 20 segundos.'; return; }
  const say = t => t ? `<div class="say">${esc(t)}</div>` : '';
  const li = a => arr(a).map(x => `<li>${esc(x)}</li>`).join('');
  box.className = 'gstep';
  box.innerHTML = `<div><strong>Objetivo:</strong> ${esc(g.objetivo || '')}</div>
   ${arr(g.antes_de_llamar).length ? `<h4>Antes de llamar</h4><ul>${li(g.antes_de_llamar)}</ul>` : ''}
   <h4>1 · Si contesta recepción</h4>${say(g.apertura_recepcion)}
   <h4>2 · Si contesta quien decide</h4>${say(g.apertura_decisor)}
   <h4>3 · Preguntas (y escucha)</h4><ol>${arr(g.preguntas).map(q => `<li>${esc(q.pregunta || q)}${q.para_que ? `<br><span class="sub">Para saber: ${esc(q.para_que)}</span>` : ''}</li>`).join('')}</ol>
   <h4>4 · Propuesta</h4>${say(g.propuesta)}
   <h4>5 · Cierre</h4>${say(g.cierre)}
   <h4>Objeciones</h4>${arr(g.objeciones).map(o => `<details class="obj"><summary>«${esc(o.objecion)}»</summary><div class="say" style="margin-top:6px">${esc(o.respuesta)}</div></details>`).join('')}
   <h4>Si no contesta (buzón de voz)</h4>${say(g.buzon_de_voz)}
   ${arr(g.despues).length ? `<h4>Después de colgar</h4><ul>${li(g.despues)}</ul>` : ''}
   ${arr(g.consejos).length ? `<h4>Consejos para esta llamada</h4><ul>${li(g.consejos)}</ul>` : ''}
   ${at ? `<div class="sub">Preparado el ${esc(fdate(at))}</div>` : ''}`;
}
function guionText(g){
  g = g ? obj(g) : null; if (!g) return '';
  const L = [];
  L.push('OBJETIVO: ' + (g.objetivo || ''));
  if (arr(g.antes_de_llamar).length) L.push('', 'ANTES DE LLAMAR', ...arr(g.antes_de_llamar).map(x => '- ' + x));
  L.push('', '1. SI CONTESTA RECEPCIÓN', g.apertura_recepcion || '', '', '2. SI CONTESTA QUIEN DECIDE', g.apertura_decisor || '');
  L.push('', '3. PREGUNTAS', ...arr(g.preguntas).map((q, i) => `${i + 1}. ${q.pregunta || q}`));
  L.push('', '4. PROPUESTA', g.propuesta || '', '', '5. CIERRE', g.cierre || '');
  L.push('', 'OBJECIONES', ...arr(g.objeciones).map(o => `- «${o.objecion}»: ${o.respuesta}`));
  L.push('', 'BUZÓN DE VOZ', g.buzon_de_voz || '');
  return L.join('\n');
}
async function makeGuion(l){
  const btn = $('#dGuionGo'); btn.disabled = true; btn.textContent = 'Preparando… (~20 s)';
  try {
    const r = await api('/guion', {method: 'POST', body: JSON.stringify({id: l.id})});
    l._detalle = l._detalle || {}; l._detalle.guion = r && r.guion; l._detalle.guion_at = r && r.guion_at;
    if (openId === l.id) renderGuion(l._detalle.guion, l._detalle.guion_at);
    toast('Guion listo');
  } catch (e) { toast(e.message); if (openId === l.id) renderGuion(l._detalle && l._detalle.guion, l._detalle && l._detalle.guion_at); }
  btn.disabled = false;
}
function closeLead(){ $('#dr').hidden = true; openId = null; }
function builderData(l){
  const d = l._detalle || {}, au = d.auditoria ? obj(d.auditoria) : null, n = d.negocio ? obj(d.negocio) : {};
  return { negocio: { nombre: l.nombre, sector: l.sector, municipio: l.municipio, direccion: n.direccion || null, telefono: l.telefono, web_actual: l.web, google_maps: l.google_maps_url, valoracion: l.rating, num_resenas: l.num_resenas, horario: arr(n.horario) },
    web_actual: au ? { carga: au.responde, https: au.https, movil: au.adaptada_movil, whatsapp: au.whatsapp, chat: au.chat_widget, reservas: au.reserva_online, formulario: au.formulario, email: au.email_publico, plataforma: au.cms } : null,
    diagnostico: { oportunidad: l.oportunidad, carencias: arr(l.carencias), por_comprobar: arr(l.por_comprobar), que_vender: l.que_vender, gancho: l.gancho } };
}
async function saveLead(l, overrides){
  const body = overrides || { id: l.id, estado: $('#dE').value, proxima_fecha: $('#dF').value, proxima_accion: $('#dA').value, notas: $('#dN').value, no_contactar: $('#dNC').checked, tipo: $('#dT').value, detalle: $('#dD').value };
  if (!overrides && body.tipo && !body.detalle.trim()) { $('#dMsg').innerHTML = '<span class="err">Escribe qué pasó en el contacto.</span>'; return; }
  const btn = $('#dSave'); if (btn) btn.disabled = true;
  try {
    await api('/lead', {method: 'POST', body: JSON.stringify(body)});
    Object.assign(l, {estado: body.estado, proxima_fecha: body.proxima_fecha || null, proxima_accion: body.proxima_accion, notas: body.notas, no_contactar: body.no_contactar});
    render(); toast('Guardado');
    if (!overrides && openId === l.id) openLead(l.id);
  } catch (e) { if ($('#dMsg')) $('#dMsg').innerHTML = `<span class="err">${esc(e.message)}</span>`; else toast(e.message); render(); }
  if (btn) btn.disabled = false;
}
async function copy(text, msg){ try { await navigator.clipboard.writeText(text); toast(msg || 'Copiado'); } catch (e) { toast('No se pudo copiar'); } }

/* Eventos */
$('#out').addEventListener('click', e => { const r = e.target.closest('[data-id]'); if (r) openLead(r.dataset.id); });
$('#out').addEventListener('keydown', e => { if (e.key === 'Enter') { const r = e.target.closest('.kc'); if (r) openLead(r.dataset.id); } });
$('#out').addEventListener('dragstart', e => { const c = e.target.closest('.kc'); if (c) e.dataTransfer.setData('text/plain', c.dataset.id); });
$('#out').addEventListener('dragover', e => { const c = e.target.closest('.col'); if (c) { e.preventDefault(); c.classList.add('over'); } });
$('#out').addEventListener('dragleave', e => { const c = e.target.closest('.col'); if (c) c.classList.remove('over'); });
$('#out').addEventListener('drop', e => { const c = e.target.closest('.col'); if (!c) return; e.preventDefault(); c.classList.remove('over');
  const l = leads.find(x => x.id === e.dataTransfer.getData('text/plain')); if (!l || l.estado === c.dataset.estado) return;
  const prev = l.estado; l.estado = c.dataset.estado; render();
  saveLead(l, {id: l.id, estado: c.dataset.estado, proxima_fecha: String(l.proxima_fecha || '').slice(0, 10), proxima_accion: l.proxima_accion || '', notas: l.notas || '', no_contactar: !!l.no_contactar, tipo: '', detalle: ''}).catch(() => { l.estado = prev; render(); }); });
['#fQ','#fE','#fM','#fO','#fNC'].forEach(s => $(s).addEventListener('input', render));
$('#vList').onclick = () => { view = 'list'; $('#vList').setAttribute('aria-pressed', 'true'); $('#vBoard').setAttribute('aria-pressed', 'false'); render(); };
$('#vBoard').onclick = () => { view = 'board'; $('#vBoard').setAttribute('aria-pressed', 'true'); $('#vList').setAttribute('aria-pressed', 'false'); render(); };
$('#dr').addEventListener('click', e => { if (e.target.id === 'dr') closeLead(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('#mNueva').hidden) $('#mNueva').hidden = true; else if (!$('#dr').hidden) closeLead(); } });
$('#bRef').onclick = load;
$('#bNueva').onclick = () => { $('#mNueva').hidden = false; $('#nMsg').textContent = ''; $('#nS').focus(); };
$('#nCancel').onclick = () => $('#mNueva').hidden = true;
const pick = (sel, other) => $(sel).value === '__otro' ? $(other).value.trim() : $(sel).value;
['nS','nZ'].forEach(id => $('#' + id).addEventListener('change', () => { const o = $('#' + id + 'O'); o.hidden = $('#' + id).value !== '__otro'; o.required = !o.hidden; if (!o.hidden) o.focus(); }));
let runTimer = null;
function showRun(sector, zona, max){
  const box = $('#run'); let left = 150; box.hidden = false;
  const paint = () => { box.innerHTML = `<span class="dot"></span><strong>Buscando ${esc(sector)} en ${esc(zona)}</strong><span class="sub">hasta ${max} negocios · ${left > 0 ? 'actualizo solo en ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') : 'actualizando…'}</span><button class="sm" id="runNow" style="margin-left:auto">Actualizar ya</button>`; $('#runNow').onclick = finish; };
  const finish = async () => { clearInterval(runTimer); runTimer = null; const antes = leads.length; await load(); box.hidden = true; const nuevos = leads.length - antes; toast(nuevos > 0 ? `${nuevos} leads nuevos` : 'Sin leads nuevos todavía: si la búsqueda sigue en curso, pulsa Actualizar en un minuto'); };
  clearInterval(runTimer); paint(); runTimer = setInterval(() => { left -= 1; if (left <= 0) finish(); else paint(); }, 1000);
}
$('#fNueva').addEventListener('submit', async e => { e.preventDefault();
  const sector = pick('#nS', '#nSO'), zona = pick('#nZ', '#nZO'), max = num($('#nMax').value);
  if (!sector || !zona) { $('#nMsg').innerHTML = '<span class="err">Elige sector y zona.</span>'; return; }
  $('#nGo').disabled = true; $('#nMsg').textContent = 'Enviando…';
  try {
    await api('/captar', {method: 'POST', body: JSON.stringify({sector, zona, max, proyecto: $('#nP').value.trim() || 'Klass AI'})});
    $('#mNueva').hidden = true; $('#nMsg').textContent = '';
    showRun(sector, zona, max); toast('Búsqueda lanzada');
  } catch (err) { $('#nMsg').innerHTML = `<span class="err">${esc(err.message)}</span>`; }
  $('#nGo').disabled = false; });
$('#bCsv').onclick = () => { const q = s => '"' + String(s ?? '').replace(/"/g, '""') + '"';
  const cols = ['nombre','municipio','telefono','web','oportunidad','estado','que_vender','valor_setup','valor_mensual','canal','proxima_accion','proxima_fecha','notas','mensaje'];
  const csv = '﻿' + [cols.join(';'), ...filtered().map(l => cols.map(c => q(c === 'proxima_fecha' ? String(l[c] || '').slice(0, 10) : l[c])).join(';'))].join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], {type: 'text/csv'})); a.download = 'leads-' + new Date().toISOString().slice(0, 10) + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
load();
}
</script>
</body>
</html>
AGENCIA_EOF

echo "== 4/6 Configuración =="
if [ ! -f .env ]; then
  read -rp "Dominio principal (ej: miagencia.es): " DOMAIN
  read -rp "Email para los certificados HTTPS: " ACME_EMAIL
  read -rp "Token del bot de Telegram (Enter para saltar): " TG_TOKEN
  read -rp "Chat ID de Telegram (Enter para saltar): " TG_CHAT
  cat > .env <<EOF
# Agencia OS — NO compartas este fichero
APP_DOMAIN=app.${DOMAIN}
N8N_DOMAIN=n8n.${DOMAIN}
DEMOS_DOMAIN=demos.${DOMAIN}
DEMOS_WEBHOOK_ID=5f0c2c1e-7d3a-4b8e-9a61-2d4c8b7e1a90
ACME_EMAIL=${ACME_EMAIL}
N8N_VERSION=latest
POSTGRES_PASSWORD=$(openssl rand -hex 24)
N8N_DB_PASSWORD=$(openssl rand -hex 24)
AGENCIA_DB_PASSWORD=$(openssl rand -hex 24)
N8N_ENCRYPTION_KEY=$(openssl rand -hex 32)
TELEGRAM_BOT_TOKEN=${TG_TOKEN}
TELEGRAM_CHAT_ID=${TG_CHAT}
EOF
  chmod 600 .env
  echo ".env creado con contraseñas aleatorias."
else
  echo ".env ya existe: se mantiene."
fi
set -a; . ./.env; set +a

if [ ! -s traefik/usersfile ]; then
  read -rp "Usuario para entrar al CRM [borja]: " U; U=${U:-borja}
  while true; do
    read -rsp "Contraseña del CRM (mín. 12 caracteres): " P; echo
    [ ${#P} -ge 12 ] && break; echo "Demasiado corta."
  done
  printf '%s:%s\n' "$U" "$(openssl passwd -apr1 "$P")" > traefik/usersfile
  chmod 644 traefik/usersfile
fi

echo "== 5/6 Comprobando DNS =="
IP=$(curl -fs4 https://api.ipify.org || hostname -I | awk '{print $1}')
for h in "$APP_DOMAIN" "$N8N_DOMAIN" "$DEMOS_DOMAIN"; do
  r=$(dig +short A "$h" | tail -1)
  if [ "$r" = "$IP" ]; then echo "  OK  $h -> $IP"
  else echo "  !!  $h apunta a '${r:-nada}' y debería apuntar a $IP"; DNS_MAL=1; fi
done
if [ "${DNS_MAL:-0}" = 1 ]; then
  echo "Crea los registros A en tu proveedor de dominio y espera a que propaguen."
  read -rp "¿Arrancar igualmente? (los certificados HTTPS fallarán hasta que el DNS esté bien) [s/N]: " c
  [ "$c" = s ] || { echo "Vuelve a ejecutar: bash install.sh"; exit 0; }
fi

echo "== 6/6 Arrancando =="
docker compose pull -q
docker compose up -d
sleep 15
docker compose ps

cat <<FIN

=====================================================================
 LISTO
  n8n:   https://${N8N_DOMAIN}   -> crea ahí la cuenta de administrador YA
  CRM:   https://${APP_DOMAIN}   (usuario y contraseña que acabas de poner)
  API:   https://${APP_DOMAIN}/api/<ruta>  ->  webhook de n8n /webhook/<ruta>

 Base de datos para n8n (credencial PostgreSQL):
  Host: postgres   Puerto: 5432   Base de datos: agencia   Usuario: agencia
  Contraseña: la variable AGENCIA_DB_PASSWORD de ${DIR}/.env

 Copias diarias: ${DIR}/backups (se guardan 14 días)
 Guarda una copia de ${DIR}/.env fuera del servidor (gestor de contraseñas).
=====================================================================
FIN

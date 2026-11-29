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

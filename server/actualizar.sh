#!/bin/sh
# Actualización automática del CRM desde GitHub (se ejecuta cada 2 min con cron).
# Copia de referencia: la que se ejecuta vive en /opt/agencia-os/actualizar.sh (fuera del repo).
# Solo descarga y copia la carpeta crm/: nunca ejecuta código del repositorio.
REPO=/opt/agencia-os/repo
cd "$REPO" || exit 1
git fetch -q origin main || { echo "$(date '+%F %T') ERROR: no se pudo conectar con GitHub"; exit 1; }
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] && exit 0
git reset -q --hard origin/main
cp -a crm/. /opt/agencia-os/crm/
echo "$(date '+%F %T') CRM actualizado a $(git rev-parse --short HEAD): $(git log -1 --format=%s)"

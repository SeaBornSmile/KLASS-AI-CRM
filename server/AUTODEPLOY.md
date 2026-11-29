# Actualización automática del CRM desde GitHub

Cada 2 minutos el servidor comprueba si hay cambios en `main`. Si los hay, descarga el repositorio
y copia la carpeta `crm/` a `/opt/agencia-os/crm/` (la que sirve `app.klass-ai.tech`).

- El servidor usa una **deploy key de solo lectura**: puede descargar, nunca subir.
- El script que se ejecuta (`/opt/agencia-os/actualizar.sh`) está **fuera** del repositorio y solo copia
  archivos estáticos; no ejecuta nada que venga de GitHub.
- Registro de actualizaciones: `/opt/agencia-os/actualizar.log`

## Instalación (una sola vez, en la consola del VPS)

### Bloque 1 — crear la clave del servidor
```bash
apt-get install -y git >/dev/null
mkdir -p /root/.ssh && chmod 700 /root/.ssh
[ -f /root/.ssh/klass_deploy ] || ssh-keygen -t ed25519 -N '' -C 'vps-klass-ai' -f /root/.ssh/klass_deploy -q
grep -q 'Host github-klass' /root/.ssh/config 2>/dev/null || printf 'Host github-klass\n  HostName github.com\n  User git\n  IdentityFile /root/.ssh/klass_deploy\n  IdentitiesOnly yes\n' >> /root/.ssh/config
ssh-keyscan -t ed25519 github.com >> /root/.ssh/known_hosts 2>/dev/null
echo; echo '=== Copia la línea siguiente en GitHub > Settings > Deploy keys > Add deploy key ==='; cat /root/.ssh/klass_deploy.pub
```
En GitHub: repositorio → **Settings → Deploy keys → Add deploy key** → título `VPS Klass AI`, pega la línea,
**NO** marques «Allow write access» → **Add key**.

### Bloque 2 — descargar el repo y programar la actualización
```bash
cd /opt/agencia-os && ( [ -d repo/.git ] || git clone -q git@github-klass:SeaBornSmile/KLASS-AI-CRM.git repo ) \
&& cp repo/server/actualizar.sh /opt/agencia-os/actualizar.sh && chmod 700 /opt/agencia-os/actualizar.sh \
&& cp -a repo/crm/. /opt/agencia-os/crm/ \
&& ( crontab -l 2>/dev/null | grep -v actualizar.sh; echo '*/2 * * * * /opt/agencia-os/actualizar.sh >> /opt/agencia-os/actualizar.log 2>&1' ) | crontab - \
&& echo "OK: autoactualización activada (repo en $(git -C repo rev-parse --short HEAD))"
```

## Comprobar
```bash
crontab -l | grep actualizar      # debe aparecer la línea */2
tail /opt/agencia-os/actualizar.log
```

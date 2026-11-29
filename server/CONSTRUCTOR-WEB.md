# Instalar el constructor de webs demo

Una sola vez, en este orden. Tiempo: unos 15 minutos.

## 1. DNS (en tu proveedor del dominio)

Registro **A** `demos` → la misma IP que `app.klass-ai.tech`. Espera a que propague (comprueba con `dig +short demos.klass-ai.tech`).

## 2. Servidor (consola del VPS)

Primero haz **merge** del pull request en GitHub: en 2 minutos el servidor descarga el repo (y el CRM nuevo).

```bash
cd /opt/agencia-os
git -C repo log -1 --format='%h %s'          # debe salir el commit del constructor
cp docker-compose.yml docker-compose.yml.bak-$(date +%F)
cp repo/server/docker-compose.yml docker-compose.yml
grep -q DEMOS_DOMAIN .env || printf 'DEMOS_DOMAIN=demos.klass-ai.tech\nDEMOS_WEBHOOK_ID=5f0c2c1e-7d3a-4b8e-9a61-2d4c8b7e1a90\n' >> .env
docker compose exec -T postgres psql -U agencia -d agencia -v ON_ERROR_STOP=1 < repo/server/migraciones/003-webs.sql
docker compose up -d                          # reinicia n8n unos segundos con la ruta nueva
```

La migración debe terminar sin errores (`CREATE TABLE`, `CREATE INDEX`).

## 3. n8n

1. **Workflows → Import from file** → `n8n/constructor-web.json` (descárgalo de GitHub).
2. Asigna credenciales:
   - `Agencia DB` en los 5 nodos de Postgres.
   - `CRM (Basic Auth)` en los 3 webhooks `/api/...`. El de la demo pública **no lleva contraseña**: es a propósito.
   - `Anthropic` en el nodo **Claude (web)**.
3. Abre el nodo **GET demo/:slug (pública)** → pestaña *Production URL*. Debe ser
   `https://n8n.klass-ai.tech/webhook/5f0c2c1e-7d3a-4b8e-9a61-2d4c8b7e1a90/demo/:slug`.
   Si el código largo es otro, cópialo en `DEMOS_WEBHOOK_ID` de `/opt/agencia-os/.env` y repite `docker compose up -d`.
4. Guarda y **activa** el workflow.

## 4. Probar

1. Abre `https://app.klass-ai.tech` (al pie debe poner **versión 2026-11-29c**; si no, recarga con Ctrl+F5).
2. Ficha de la Dra. Matute → **Web demo → Crear web** (≈1 minuto) → **Vista previa** (prueba Escritorio y Móvil).
3. **Publicar 30 días** → abre el enlace en el móvil, sin estar conectado al CRM.
4. `https://demos.klass-ai.tech/cualquier-cosa` debe decir «Esta demo ya no está disponible», y `https://demos.klass-ai.tech/rest/login` debe dar 404 (n8n no se ve desde este dominio).

## Cómo funciona

- **Crear web**: n8n lee el lead y **su web actual** (portada + hasta 2 páginas de servicios o tratamientos), Claude (Sonnet) escribe los textos en JSON con sus servicios reales y sus palabras (sin copiar frases), se usa su color de marca si es legible, se validan (sin precios, testimonios ni promesas) y la plantilla `constructor/render.js` monta el HTML. Cada intento es una versión nueva; nunca se sobrescribe.
- **Publicar**: la versión queda pública 30 días en `demos.klass-ai.tech/<nombre-negocio>`. Si publicas otra versión, **hereda el mismo enlace**: el que ya enviaste sigue funcionando.
- **Visitas**: cada vez que alguien abre la demo se cuenta (también cuando la abres tú). Si sube después de enviar el enlace, el cliente la ha mirado: buen momento para llamar.
- Si cambias la plantilla o la biblioteca de fotos: `python3 constructor/build-workflow.py` y vuelve a importar el workflow.

## Actualizar el workflow (cuando cambie `n8n/constructor-web.json`)

1. En n8n, desactiva y **borra** el workflow «Agencia OS · Constructor web» antiguo.
2. Importa el nuevo y asigna las credenciales como la primera vez (5 de Postgres, 3 Basic Auth, Anthropic).
3. Abre **GET demo/:slug (pública)** → *Production URL* y copia el código largo que va después de `/webhook/`.
4. En la consola del VPS (cambia CODIGO por ese código):
   ```bash
   cd /opt/agencia-os && sed -i 's/^DEMOS_WEBHOOK_ID=.*/DEMOS_WEBHOOK_ID=CODIGO/' .env && docker compose up -d
   ```
5. Activa el workflow y comprueba `https://demos.klass-ai.tech/prueba`.

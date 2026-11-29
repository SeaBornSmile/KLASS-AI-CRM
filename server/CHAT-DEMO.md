# Chat con IA y reservas en las demos

El asistente de cada demo responde con Claude (Haiku) usando los datos de ese negocio, consulta huecos libres
(horario real del negocio menos las citas ya reservadas) y «reserva» en un Google Calendar de demostración.

## 1. Google Calendar

1. En Google Calendar crea un calendario nuevo: **Klass AI · Demos**.
2. Configuración del calendario → **Integrar el calendario** → copia el **ID del calendario** (termina en `@group.calendar.google.com`).
3. En n8n crea la credencial **Google Calendar OAuth2 API** con el nombre exacto `Google Calendar (demos)` y conéctala con esa cuenta de Google.

## 2. Servidor (consola del VPS)

Haz **merge** del pull request y espera 2 minutos. Luego:

```bash
cd /opt/agencia-os
cp docker-compose.yml docker-compose.yml.bak-$(date +%F)
cp repo/server/docker-compose.yml docker-compose.yml
docker compose exec -T postgres psql -U agencia -d agencia -v ON_ERROR_STOP=1 < repo/server/migraciones/004-chat.sql
docker compose up -d
```

## 3. n8n

1. **Import from file** → `n8n/chat-demo.json` (workflow nuevo «Agencia OS · Chat de las demos»; no hay que borrar nada).
2. Credenciales: `Agencia DB` (Datos de la demo), `Anthropic` (Claude (chat)), `Google Calendar (demos)` (Citas del día y Crear cita).
3. Nodo **Preparar chat** → en la segunda línea cambia `PEGA_AQUI_EL_ID_DEL_CALENDARIO` por el ID del paso 1.
4. Guarda y **activa**.
5. Workflow **Constructor web** → nodo **Montar web** → pega el código nuevo (lleva el widget de chat con IA). Las demos ya creadas siguen con el chat antiguo: pulsa **Crear otra versión** para tener el nuevo.

## Límites y costes

- Máximo 150 mensajes por demo y día (constante `LIMITE_DIA` en **Preparar chat**) y 20 peticiones por minuto por visitante (Traefik).
- Cada mensaje es una llamada a Claude Haiku: céntimos por conversación. Se cuenta en `uso_api`.
- Las citas de prueba quedan en el calendario «Klass AI · Demos» con el título `[Demo] Negocio · Nombre`. Bórralas cuando quieras.
- Si el chat no responde (sin conexión, demo caducada o límite alcanzado), el asistente pasa a respuestas fijas y ofrece el teléfono.

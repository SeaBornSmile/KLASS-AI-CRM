# Agentes de IA para webs

Cada lead puede tener **un agente**: un asistente de chat con IA que responde con la información real del negocio, da citas y capta contactos.

- **Para vender:** `demos.klass-ai.tech/a/<slug>` enseña **su web actual** (captura) con el asistente funcionando encima, en ordenador y en móvil.
- **Para clientes:** el mismo agente se pega en su web con una línea:
  `<script src="https://demos.klass-ai.tech/widget.js?a=<slug>" async></script>`

```
CRM «Crear agente» ─► n8n: lee su web ─► Claude (Sonnet) prepara el agente ─► Gotenberg hace la captura ─► BD (agentes)
Widget en cualquier web ─► /api/agente ─► n8n: Claude (Haiku) responde ─► huecos / cita en Google Calendar / contacto en el CRM
```

## Instalación (una vez)

### 1. GitHub
Haz **merge** del pull request «Agentes de IA para webs» y espera 2 minutos (el servidor descarga el CRM nuevo solo).

### 2. Servidor (consola del VPS)

```bash
cd /opt/agencia-os
cp docker-compose.yml docker-compose.yml.bak-$(date +%F)
cp repo/server/docker-compose.yml docker-compose.yml
docker compose exec -T postgres psql -U agencia -d agencia -v ON_ERROR_STOP=1 < repo/server/migraciones/006-agentes.sql
docker compose up -d
```

La última orden descarga **Gotenberg** (el programa que hace las capturas de las webs) y añade las rutas nuevas. Tarda un par de minutos la primera vez.

### 3. n8n

1. **Import from file** → `n8n/agentes.json` (workflow nuevo «Agencia OS · Agentes»; no hay que borrar nada).
2. Credenciales: `Agencia DB`, `Anthropic`, `CRM (Basic Auth)`, `Google Calendar (demos)`, `Email Klass AI (SMTP)` y `Google Sheets (Klass AI)` (las dos últimas, ver «Avisos al negocio»).
3. Nodo **Preparar chat** → en la línea 4 cambia `PEGA_AQUI_EL_ID_DEL_CALENDARIO` por el ID del calendario «Klass AI · Demos» (el mismo que pusiste en «Chat de las demos»).
4. Guarda y **activa**.

### 4. Probar

CRM → abre un lead con web → **Agente IA** → **Crear agente** (1-2 min) → **Probar**.

## Del CRM a la venta

| Botón | Para qué |
|---|---|
| **Probar** | Abre la página de muestra. Pregúntale algo, pide cita: la cita aparece en «Klass AI · Demos» y el contacto en el CRM |
| **Copiar mensaje con el enlace** | Tu mensaje del lead + el enlace a la muestra |
| **Regenerar** | Vuelve a leer su web y rehace el agente (mantiene el enlace, el estado y los ajustes) |
| **Contactos y citas** | Lo que la gente ha dejado en el chat. En Demo salen como «prueba» |

La muestra en modo **Demo** caduca a los 30 días (Regenerar o Guardar ajustes la renueva).

## Cuando el negocio sea cliente

1. **Su calendario:** que comparta su Google Calendar con `klassai.agencia@gmail.com` con permiso **«Hacer cambios en eventos»**. En el CRM → Ajustes → pega su ID (normalmente su Gmail).
   Si usa otro sistema de reservas (Treatwell, Doctoralia…), elige **«Solo capta contactos»**.
2. **Ajustes:** Estado **Activo**, y en «Webs donde funciona» su dominio (`clinicaejemplo.com`): así nadie puede usar su agente en otra web.
3. **Su web:** pega el código (**Copiar código para su web**) justo antes de `</body>`:
   - **WordPress:** plugin «WPCode» → Pie de página.
   - **Wix:** Ajustes → Código personalizado → Body - end.
   - **Shopify:** Tienda online → Temas → Editar código → `theme.liquid`, antes de `</body>`.
4. **Privacidad:** el chat avisa de que es una IA y de para qué se usan los datos. Que su política de privacidad mencione el asistente y que los datos se guardan para contactar.

## Avisos al negocio: email y hoja de Google

En **Ajustes** de cada agente:
- **Avisar al negocio por email:** cada cita o contacto le llega al momento con nombre, teléfono y motivo. Si responde al email, le contesta directamente a la persona (si dejó su email).
- **Copiar en su hoja de Google:** que cree una hoja **vacía** y la comparta con `klassai.agencia@gmail.com` como **Editor**. Pegas el enlace y guardas: se escriben los títulos (Fecha, Tipo, Nombre, Teléfono…) y cada cita o contacto se añade como una fila nueva.
- **Enviar aviso de prueba:** manda un email y una fila de prueba para comprobar que todo llega.

Si el email o la hoja fallan, el chat sigue funcionando y la cita o el contacto quedan guardados en el CRM.

### Preparación (una vez): dos credenciales en n8n

**1. Email (SMTP de Gmail)**
1. En la cuenta `klassai.agencia@gmail.com`: activa la **verificación en 2 pasos** (Cuenta de Google → Seguridad).
2. Entra en https://myaccount.google.com/apppasswords → crea una contraseña llamada `n8n` → copia los 16 caracteres.
3. En n8n → **Credentials** → **Add credential** → **SMTP**. Nombre: `Email Klass AI (SMTP)`.
   - User: `klassai.agencia@gmail.com` · Password: los 16 caracteres (sin espacios)
   - Host: `smtp.gmail.com` · Port: `465` · SSL/TLS: activado

**2. Google Sheets**
1. En **Google Cloud** (el mismo proyecto que usaste para Google Calendar) → APIs y servicios → **Biblioteca** → activa **Google Sheets API**.
2. En n8n → **Add credential** → **Google Sheets OAuth2 API**. Nombre: `Google Sheets (Klass AI)`. Pega el mismo **Client ID** y **Client Secret** que en la credencial de Google Calendar → **Sign in with Google** con `klassai.agencia@gmail.com`.

> Si en Google Cloud la app está en modo **Testing**, Google desconecta las credenciales cada 7 días (también la del calendario). Para evitarlo: Google Cloud → Pantalla de consentimiento de OAuth → **Publicar aplicación** (en producción). Al conectar saldrá un aviso de «app no verificada»: es normal, es tu propia app.

## Avisos por Telegram (opcional)

Cada cita o contacto puede avisar al momento:
1. En n8n crea la credencial **Telegram** con el nombre `Telegram (avisos)` (el token de tu bot, el mismo que usa el monitor).
2. Nodo **Avisar por Telegram** → cambia `PEGA_AQUI_TU_CHAT_ID` por tu chat ID → botón **Activate** del nodo (está desactivado).

## Límites y costes

- **Crear agente:** una llamada a Claude Sonnet (céntimos) + dos capturas.
- **Chat:** Claude Haiku por mensaje (céntimos por conversación). Límite por agente y día (150 por defecto, se cambia en Ajustes) y 20 peticiones por minuto por visitante.
- **Gotenberg:** hasta 1 GB de RAM mientras hace una captura; el resto del tiempo, casi nada.

## Si algo falla

| Qué pasa | Qué hacer |
|---|---|
| En el CRM: «Los agentes aún no están activos en n8n» | Activa el workflow «Agencia OS · Agentes» |
| El agente sale **sin captura** | Su web bloquea capturas o tardó demasiado. La muestra enseña una web genérica; el chat funciona igual |
| `demos.klass-ai.tech/a/...` da error 404 de n8n | Al importar, n8n cambió el número del webhook. Abre el nodo **GET agente/:slug/:vista (pública)**, copia el número largo de su «Production URL» y ponlo en `docker-compose.yml` (línea `agentes-muestra-rewrite.replacepathregex.replacement`) y `docker compose up -d` |
| El chat responde «Ahora mismo no puedo responder» | Mira la ejecución con error en n8n: calendario sin ID, límite diario o web no autorizada (Ajustes → Webs donde funciona) |

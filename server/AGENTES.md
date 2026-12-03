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
2. Credenciales (son las que ya tienes): `Agencia DB`, `Anthropic`, `CRM (Basic Auth)` y `Google Calendar (demos)`.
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

# Agencia OS — Guía de instalación del VPS

Tiempo estimado: 30–45 min (más la espera del DNS).

## 0. Antes de empezar
- **Dominio**: cómpralo donde quieras (Hostinger, DonDominio…). En esta guía, `tudominio.es`.
- **Bot de Telegram** (para las alertas, 3 min):
  1. En Telegram, habla con **@BotFather** → `/newbot` → guarda el **token**.
  2. Escribe cualquier cosa a tu bot nuevo.
  3. Abre en el navegador `https://api.telegram.org/bot<TOKEN>/getUpdates` y copia el número de `"chat":{"id": ...}` → es tu **chat ID**.

## 1. Contratar el VPS en Hostinger
1. Plan **KVM 2** · ubicación **Europa** (Francia o Lituania).
2. Sistema operativo: **Ubuntu 24.04** (limpio, *sin* plantilla de n8n).
3. Pon una contraseña de root larga (o, mejor, añade tu clave SSH).
4. En el panel del VPS: activa **copias de seguridad semanales**.
5. Apunta la **IP** del servidor.

## 2. DNS
En el panel de tu dominio crea dos registros **A** hacia la IP del VPS:

| Tipo | Nombre | Valor |
|---|---|---|
| A | `app` | IP del VPS |
| A | `n8n` | IP del VPS |

Comprueba que ya resuelven con <https://dnschecker.org> (pueden tardar de minutos a unas horas).

## 3. Instalar
Desde tu ordenador (PowerShell en Windows):

```bash
scp install.sh root@IP_DEL_VPS:/root/
ssh root@IP_DEL_VPS
bash install.sh
```

El script te pedirá: dominio, email, token y chat ID de Telegram, y usuario/contraseña del CRM. Genera solo el resto de contraseñas.

> Si `scp` te da problemas: en el servidor ejecuta `nano install.sh`, pega el contenido, guarda (Ctrl+O, Enter, Ctrl+X) y luego `bash install.sh`.

## 4. Justo después
1. Entra en `https://n8n.tudominio.es` y **crea la cuenta de administrador inmediatamente** (hasta que lo hagas, cualquiera que entre podría crearla).
2. En n8n → *Credentials* → **Postgres**: host `postgres`, puerto `5432`, base de datos `agencia`, usuario `agencia`, contraseña = `AGENCIA_DB_PASSWORD` (la ves con `cat /opt/agencia-os/.env`).
3. Haz una **snapshot** del VPS desde el panel de Hostinger.
4. Guarda el contenido de `/opt/agencia-os/.env` en tu gestor de contraseñas.
5. Deberías haber recibido en Telegram: *«Monitor de app.tudominio.es arrancado»*.

## 5. Vigilancia externa (si se cae el VPS entero)
El monitor interno avisa si falla PostgreSQL, n8n, el CRM o el disco pasa del 85 %, pero si se apaga todo el servidor no puede avisar. Crea gratis en **UptimeRobot** (o healthchecks.io) un monitor HTTP de `https://n8n.tudominio.es/healthz` con aviso a tu email o Telegram.

## 6. Claves para la siguiente fase
Se guardan **como credenciales en n8n**, nunca escritas dentro de un nodo:
- **Google Places API**: Google Cloud → nuevo proyecto → activar *Places API (New)* → crear clave → restringirla a *Places API (New)* → poner una **cuota diaria** y una **alerta de presupuesto**.
- **Anthropic API**: console.anthropic.com → API key → poner **límite de gasto mensual** (Settings → Limits).
- **SerpAPI** (opcional, precios de la competencia): plan gratuito.

## Mantenimiento (chuleta)
```bash
cd /opt/agencia-os
docker compose ps                     # estado
docker compose logs -f n8n            # ver logs de n8n
docker compose pull && docker compose up -d   # actualizar (haz snapshot antes)
ls backups/                           # copias diarias de la base de datos

# Restaurar una copia (¡sobrescribe datos!)
gunzip -c backups/dump-AAAA-MM-DD.sql.gz | docker compose exec -T postgres psql -U postgres
```

Si actualizar n8n da problemas, fija una versión concreta en `.env` (`N8N_VERSION=1.xx.x`) y vuelve a `docker compose up -d`.

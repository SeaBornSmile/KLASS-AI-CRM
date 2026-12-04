# Klass AI · Agencia OS

Sistema de captación y CRM de la agencia **Klass AI** (`klass-ai.tech`).

```
Google Places ──► n8n: captación ──► PostgreSQL ◄── n8n: API del CRM ◄── CRM (app.klass-ai.tech)
                  (revisa webs, puntúa,                (lee/guarda leads,
                   diagnóstico con Claude)              guion de llamada con Claude)
```

## Estructura

| Carpeta | Qué hay | Cómo llega al servidor |
|---|---|---|
| `crm/` | Página del CRM (un único HTML, sin dependencias) | **Automático**: el servidor la descarga cada 2 min (ver `server/AUTODEPLOY.md`) |
| `n8n/` | Workflows: `captacion-negocios.json`, `api-crm.json`, `constructor-web.json` | **Manual**: importar en n8n y asignar credenciales |
| `n8n/chat-demo.json` | Chat con IA y reservas de las demos (`demos.klass-ai.tech/api/chat`) | **Manual**: ver `server/CHAT-DEMO.md` |
| `n8n/agentes.json` | Agentes de IA: crear desde el CRM, widget para cualquier web (`demos.klass-ai.tech/widget.js`), chat (`/api/agente`) y página de muestra (`/a/<slug>`) | **Manual**: ver `server/AGENTES.md` |
| `agentes/` | Widget (`widget.js`), página de muestra (`muestra.js`), código de los nodos y `build.py`, que genera `n8n/agentes.json` | Se incluye dentro del workflow al generarlo |
| `constructor/` | Plantilla de webs demo (`render.js`), fotos y script que genera `n8n/constructor-web.json` | Se incluye dentro del workflow al generarlo |
| `server/` | `install.sh`, `docker-compose.yml`, esquema de BD, monitor, guía | Solo para instalar un servidor nuevo |
| `server/migraciones/` | Cambios de BD posteriores a la instalación | Ejecutar a mano en orden (ya aplicadas en el VPS actual: 001, 002; 003; pendiente: 004, ver `server/CHAT-DEMO.md`; 005 búsquedas; 006 agentes y 007 avisos, ver `server/AGENTES.md`) |

## Servidor actual

- VPS Hostinger KVM 2 · Ubuntu 24.04 · `/opt/agencia-os`
- Servicios Docker: Traefik (HTTPS), PostgreSQL 16, n8n, nginx (CRM), copia diaria, monitor con Telegram
- `https://app.klass-ai.tech` → CRM (usuario y contraseña) · `/api/*` → webhooks de n8n
- `https://n8n.klass-ai.tech` → editor de n8n
- `https://demos.klass-ai.tech/<slug>` → webs demo publicadas (públicas, 30 días, `noindex`)
- `https://demos.klass-ai.tech/a/<slug>` → muestra del agente sobre la web real del negocio · `/widget.js?a=<slug>` → agente para pegar en cualquier web
- Gotenberg (solo interno) → capturas de las webs para las muestras

## Credenciales de n8n (nombres que esperan los workflows)

| Nombre | Tipo | Uso |
|---|---|---|
| `Agencia DB` | Postgres (host `postgres`, BD `agencia`, usuario `agencia`) | Todos los nodos de base de datos |
| `Google Places` | Header Auth (`X-Goog-Api-Key`) | Búsqueda de negocios |
| `Anthropic` | Anthropic | Diagnóstico (Haiku) y guion de llamada (Sonnet) |
| `CRM (Basic Auth)` | Basic Auth (mismo usuario/contraseña que el CRM) | Todos los webhooks |

Las claves y contraseñas **nunca** van al repositorio: viven en `/opt/agencia-os/.env` y en las credenciales de n8n.

## Puntuación de oportunidad (0–100)

Fórmula fija en el nodo *Preparar diagnóstico*: **Hueco** 0–50 (sin WhatsApp, reservas, chat, formulario, móvil, HTTPS o sin web)
+ **Capacidad** 0–30 (reseñas, valoración, web propia, horario) + **Facilidad** 0–20 (independiente vs. posible cadena, teléfono, email).
Claude solo redacta el diagnóstico y el mensaje; no puntúa.

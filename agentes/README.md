# Agentes de IA para webs

Un asistente de chat con IA por negocio: responde con su información real, da citas y capta contactos.
Instalación y uso: `server/AGENTES.md`.

| Archivo | Qué hace |
|---|---|
| `widget.js` | El asistente que se pega en cualquier web. Shadow DOM (no choca con los estilos de la web), guarda la conversación al cambiar de página, avisa de que es una IA. n8n le mete la configuración pública del agente |
| `muestra.js` | `paginaMuestra()`: captura de su web actual + el widget encima, con vista de ordenador y de móvil |
| `n8n/preparar-agente.js`, `n8n/leer-agente.js` | Prompt a Claude (Sonnet) con su web y Google, y validación de lo que devuelve |
| `n8n/chat/*.js` | Chat: validar, prompt (Haiku), interpretar la intención, huecos libres, contacto y respuesta final |
| `build.py` | Genera `n8n/agentes.json`. Reutiliza la lectura de webs del constructor (`constructor/n8n/elegir-subpaginas.js`, `extraer-texto.js`) |

Reglas fijas (no dependen de Claude): Claude no reserva ni guarda nada, solo devuelve una intención; n8n comprueba el hueco en el calendario y confirma.
Para reservar hacen falta día, hora, nombre y teléfono. En Demo todo se marca como prueba. Activo + dominios: solo responde en esas webs.

`python3 agentes/build.py` después de cualquier cambio.

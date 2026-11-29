# Constructor de webs demo

Genera una web de demostración para cada lead del CRM, para enseñarla en la llamada o la reunión.

## Cómo funciona

| Quién | Qué pone |
|---|---|
| Base de datos (Google Places + revisión de la web) | **Hechos**: nombre, teléfono, dirección, horario, valoración, mapa |
| Claude | **Solo textos** de marketing, en JSON (`contenido`), siguiendo la skill de landing de Klass AI |
| `render.js` | La plantilla: coloca hechos y textos, escapa todo y añade las reglas fijas |

Reglas fijas de la plantilla (no dependen de Claude):
- Banda superior «Propuesta de diseño… No es su web oficial» y `noindex`.
- Botón de WhatsApp solo si el teléfono es móvil (6xx/7xx); si no, «Llamar».
- Si el negocio ya tiene reservas online, el botón lleva a su web; no se ofrece otro sistema.
- Valoración y número de reseñas reales con enlace a Google. Nunca testimonios.
- Formulario y asistente de demostración: no envían nada ni llaman a ninguna IA. El asistente avisa de que es automático.
- Servicios, FAQ y oferta llevan la nota «de ejemplo».
- `validarContenido()` rechaza textos sin campos obligatorios, con precios, testimonios o promesas («garantizado», «100 %», «antes y después»).

## Archivos

- `render.js` — `renderDemo()` y `validarContenido()`. Sin dependencias; se pega tal cual en un nodo Code de n8n.
- `fotos.json` — biblioteca de fotos por sector (Unsplash, licencia gratuita; nunca plus.unsplash.com).
- `ejemplos/dra-matute.json` — datos de prueba.
- `generar-ejemplo.js` — `node constructor/generar-ejemplo.js constructor/ejemplos/dra-matute.json crm/demos/dra-matute.html`

## En n8n

`python3 constructor/build-workflow.py` genera `n8n/constructor-web.json` con `render.js` y `fotos.json` dentro.
Instalación: `server/CONSTRUCTOR-WEB.md`.

## Pendiente

1. Chatbot con IA y reservas en un calendario de demostración.
2. Fotos de más sectores (peluquería, barbería, uñas, fisio, masajes, academias). Sin fotos del sector, la demo sale sin imágenes.

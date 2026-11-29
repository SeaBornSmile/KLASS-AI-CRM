// Uso: node constructor/generar-ejemplo.js constructor/ejemplos/dra-matute.json salida.html
const fs = require('fs');
const path = require('path');
const { renderDemo, validarContenido } = require('./render.js');
const [, , entrada, salida] = process.argv;
const d = JSON.parse(fs.readFileSync(entrada, 'utf8'));
const fotos = JSON.parse(fs.readFileSync(path.join(__dirname, 'fotos.json'), 'utf8'));
const problemas = validarContenido(d.contenido);
if (problemas.length) { console.error('Contenido NO válido:\n- ' + problemas.join('\n- ')); process.exit(1); }
const html = renderDemo({ ...d, fotos: fotos[d.sector || 'estetica'] });
fs.writeFileSync(salida, html);
console.log('OK', salida, Math.round(html.length / 1024) + ' KB');

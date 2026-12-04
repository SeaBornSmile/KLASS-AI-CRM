// Datos de una reserva hecha por el chat o de una persona que pide que la llamen:
// se guardan en el CRM, se avisan por email al negocio y se copian en su hoja de Google (si las tiene configuradas).
const i = $('Interpretar').first().json;
const h = $('Calcular huecos').isExecuted ? $('Calcular huecos').first().json : i;
const reserva = $('Crear cita').isExecuted && !!h.reservar_inicio;
const [y, m, d] = h.dia.split('-').map(Number);
const cuando = reserva ? new Date(y, m - 1, d).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }) + ' a las ' + h.hora : '';
const tipo = reserva ? 'reserva' : 'contacto';
const motivo = reserva ? ('Cita: ' + cuando + (i.motivo ? ' · ' + i.motivo : '')) : (i.motivo || 'Quiere que le llamen');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ahora = new Date().toLocaleString('es-ES', { timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const demo = i.demo ? '[DEMO] ' : '';
const titulo = reserva ? `Nueva cita: ${i.nombre_cliente} · ${cuando}` : `Nuevo contacto: ${i.nombre_cliente} quiere que le llaméis`;
const filas = [
  ['Nombre', i.nombre_cliente], ['Teléfono', i.telefono_cliente], ['Email', i.email_cliente],
  [reserva ? 'Cita' : 'Motivo', reserva ? cuando + (i.motivo ? ' · ' + i.motivo : '') : motivo], ['Desde la web', i.origen],
].filter(f => f[1]);
const html = `<div style="font-family:system-ui,Arial,sans-serif;font-size:15px;color:#1b1b1b;max-width:520px">
<p style="margin:0 0 12px">${reserva ? '📅 El asistente de vuestra web ha <b>reservado una cita</b>' : '📞 Alguien ha dejado sus datos en el asistente de vuestra web para que le <b>contactéis</b>'}:</p>
<table style="border-collapse:collapse;width:100%">${filas.map(f => `<tr><td style="padding:6px 10px;border:1px solid #e5e5e5;background:#f7f7f7;width:120px">${esc(f[0])}</td><td style="padding:6px 10px;border:1px solid #e5e5e5"><b>${f[0] === 'Teléfono' ? `<a href="tel:${esc(String(f[1]).replace(/\s/g, ''))}">${esc(f[1])}</a>` : esc(f[1])}</b></td></tr>`).join('')}</table>
${reserva ? '<p style="margin:12px 0 0">Ya está en vuestro calendario.</p>' : '<p style="margin:12px 0 0">Conviene llamarle cuanto antes.</p>'}
${i.demo ? '<p style="margin:12px 0 0;color:#9a6200"><b>Es una prueba de demostración</b>: no es un cliente real.</p>' : ''}
<p style="margin:18px 0 0;font-size:12px;color:#888">Asistente con IA de ${esc(i.nombre_negocio)} · gestionado por Klass AI</p></div>`;
return [{ json: {
  agente_id: i.agente_id, tipo, nombre: i.nombre_cliente || '', telefono: i.telefono_cliente || '', email: i.email_cliente || '',
  motivo, cita_inicio: reserva ? h.reservar_inicio : '', origen: i.origen || '', demo: i.demo,
  aviso_email: i.aviso_email || '', hoja_id: i.hoja_id || '',
  email_asunto: demo + titulo, email_html: html,
  fila_hoja: [ahora, reserva ? 'Cita' : 'Contacto', i.nombre_cliente || '', i.telefono_cliente || '', i.email_cliente || '', reserva ? (i.motivo || '') : motivo, cuando, i.demo ? 'Prueba' : ''],
  aviso: `${demo}${reserva ? '📅 Nueva cita' : '📞 Nuevo contacto'} · ${i.nombre_negocio}\n${i.nombre_cliente || ''} · ${i.telefono_cliente || i.email_cliente || ''}\n${motivo}${i.origen ? '\nDesde: ' + i.origen : ''}`,
} }];

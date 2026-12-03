// Datos que se guardan en «Contactos» del CRM: una reserva hecha por el chat o una persona que pide que la llamen.
const i = $('Interpretar').first().json;
const h = $('Calcular huecos').isExecuted ? $('Calcular huecos').first().json : i;
const reserva = $('Crear cita').isExecuted && !!h.reservar_inicio;
const [y, m, d] = h.dia.split('-').map(Number);
const cuando = reserva ? new Date(y, m - 1, d).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }) + ' a las ' + h.hora : '';
const tipo = reserva ? 'reserva' : 'contacto';
const motivo = reserva ? ('Cita: ' + cuando + (i.motivo ? ' · ' + i.motivo : '')) : (i.motivo || 'Quiere que le llamen');
return [{ json: {
  agente_id: i.agente_id, tipo, nombre: i.nombre_cliente || '', telefono: i.telefono_cliente || '', email: i.email_cliente || '',
  motivo, cita_inicio: reserva ? h.reservar_inicio : '', origen: i.origen || '', demo: i.demo,
  aviso: `${i.demo ? '[DEMO] ' : ''}${reserva ? '📅 Nueva cita' : '📞 Nuevo contacto'} · ${i.nombre_negocio}\n${i.nombre_cliente || ''} · ${i.telefono_cliente || i.email_cliente || ''}\n${motivo}${i.origen ? '\nDesde: ' + i.origen : ''}`,
} }];

ALTER TABLE diagnosticos ADD COLUMN IF NOT EXISTS puntuacion jsonb;
CREATE OR REPLACE VIEW v_leads AS
SELECT l.*, n.nombre, n.municipio, n.telefono, n.web, n.rating, n.num_resenas, n.google_maps_url, n.no_contactar,
       d.oportunidad, d.carencias, d.por_comprobar, d.que_vender, d.gancho, d.canal, d.mensaje,
       a.whatsapp, a.chat_widget, a.reserva_online, a.adaptada_movil, a.https, d.puntuacion
FROM leads l
JOIN negocios n ON n.id = l.negocio_id
LEFT JOIN LATERAL (SELECT * FROM diagnosticos x WHERE x.negocio_id = l.negocio_id ORDER BY created_at DESC LIMIT 1) d ON true
LEFT JOIN LATERAL (SELECT * FROM auditorias_web y WHERE y.negocio_id = l.negocio_id ORDER BY revisada_at DESC LIMIT 1) a ON true;

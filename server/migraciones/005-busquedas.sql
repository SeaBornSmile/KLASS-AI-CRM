-- 005 · Separar los leads por búsqueda: qué negocios salieron en cada búsqueda
ALTER TABLE busquedas ADD COLUMN IF NOT EXISTS sector text;

CREATE TABLE IF NOT EXISTS busqueda_negocios (
  busqueda_id  uuid NOT NULL REFERENCES busquedas(id) ON DELETE CASCADE,
  negocio_id   uuid NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,
  posicion     int,                       -- puesto en los resultados de Google
  PRIMARY KEY (busqueda_id, negocio_id)
);
CREATE INDEX IF NOT EXISTS busqueda_negocios_negocio_idx ON busqueda_negocios (negocio_id);

-- Búsquedas antiguas: el sector sale de la consulta («clínica estética en Getxo»)
UPDATE busquedas SET sector = split_part(consulta, ' en ', 1) WHERE sector IS NULL;

-- Búsquedas antiguas (aproximado): cada negocio se une a la búsqueda lanzada justo antes de
-- guardarlo por primera vez y a la lanzada justo antes de su última actualización (ventana de 15 min).
INSERT INTO busqueda_negocios (busqueda_id, negocio_id)
SELECT DISTINCT ON (n.id) b.id, n.id
FROM negocios n
JOIN busquedas b ON n.capturado_at >= b.created_at AND n.capturado_at < b.created_at + interval '15 minutes'
ORDER BY n.id, b.created_at DESC
ON CONFLICT DO NOTHING;

INSERT INTO busqueda_negocios (busqueda_id, negocio_id)
SELECT DISTINCT ON (n.id) b.id, n.id
FROM negocios n
JOIN busquedas b ON n.actualizado_at >= b.created_at AND n.actualizado_at < b.created_at + interval '15 minutes'
ORDER BY n.id, b.created_at DESC
ON CONFLICT DO NOTHING;

SELECT b.created_at::timestamp(0) AS fecha, b.sector, b.zona, count(bn.negocio_id) AS negocios
FROM busquedas b LEFT JOIN busqueda_negocios bn ON bn.busqueda_id = b.id
GROUP BY b.id ORDER BY b.created_at DESC;

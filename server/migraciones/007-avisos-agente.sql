-- 007 · Avisos al negocio: email en cada cita o contacto y copia en una hoja de Google suya
ALTER TABLE agentes ADD COLUMN IF NOT EXISTS aviso_email text;   -- uno o varios emails separados por comas
ALTER TABLE agentes ADD COLUMN IF NOT EXISTS hoja_id     text;   -- ID de su hoja de Google (compartida con klassai.agencia@gmail.com)

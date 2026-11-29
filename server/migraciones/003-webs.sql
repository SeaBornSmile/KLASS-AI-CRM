-- 003 · Webs demo del constructor (una fila por versión; nunca se sobrescribe una versión)
CREATE TABLE IF NOT EXISTS webs (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  negocio_id        uuid NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,
  lead_id           uuid REFERENCES leads(id) ON DELETE SET NULL,
  version           int  NOT NULL,
  estado            text NOT NULL DEFAULT 'Lista para revisión'
                    CHECK (estado IN ('Lista para revisión','Publicada','Archivada','Error')),
  estilo            text,
  contenido         jsonb,                -- textos que escribió Claude (incluye la estrategia)
  html              text,                 -- index.html completo ya renderizado
  slug              text,                 -- demos.klass-ai.tech/<slug> (se hereda de la versión publicada anterior)
  modelo_ia         text,
  version_skill     text,
  error_detalle     text,
  creado_en         timestamptz NOT NULL DEFAULT now(),
  publicado_en      timestamptz,
  fecha_expiracion  timestamptz,
  visitas           int  NOT NULL DEFAULT 0,   -- veces que se ha abierto la demo publicada
  ultima_visita     timestamptz,
  UNIQUE (negocio_id, version),
  CONSTRAINT webs_slug_key UNIQUE (slug) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX IF NOT EXISTS webs_negocio_idx ON webs (negocio_id, version DESC);
CREATE INDEX IF NOT EXISTS webs_publicadas_idx ON webs (slug) WHERE estado = 'Publicada';

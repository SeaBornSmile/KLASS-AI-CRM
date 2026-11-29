-- Agencia OS — esquema de la base de datos "agencia"
-- Fuentes: Google Places (negocios), revisión automática de webs, Claude (diagnóstico), SerpAPI/búsqueda (competencia)

CREATE TABLE proyectos (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre      text NOT NULL,
  sector      text,
  zona        text,
  servicios   text[] NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- Cada búsqueda lanzada contra Google Places (para saber qué se buscó, cuándo y cuánto costó)
CREATE TABLE busquedas (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proyecto_id   uuid REFERENCES proyectos(id) ON DELETE CASCADE,
  consulta      text NOT NULL,          -- p. ej. "clínica estética en Getxo"
  zona          text,
  resultados    int NOT NULL DEFAULT 0,
  llamadas_api  int NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Negocios reales tal como los devuelve Google Places
CREATE TABLE negocios (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  place_id        text UNIQUE NOT NULL,  -- id de Google: evita duplicados
  nombre          text NOT NULL,
  direccion       text,
  municipio       text,
  lat             double precision,
  lng             double precision,
  telefono        text,
  web             text,
  google_maps_url text,
  rating          numeric(2,1),
  num_resenas     int,
  horario         jsonb,
  tipos           text[],
  estado_negocio  text,                  -- OPERATIONAL, CLOSED_TEMPORARILY...
  no_contactar    boolean NOT NULL DEFAULT false,  -- baja / oposición (RGPD): nunca se le vuelve a contactar
  fuente          text NOT NULL DEFAULT 'google_places',
  capturado_at    timestamptz NOT NULL DEFAULT now(),
  actualizado_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX negocios_municipio_idx ON negocios (municipio);

-- Resultado de revisar la web del negocio (hechos comprobados, no opiniones)
CREATE TABLE auditorias_web (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  negocio_id       uuid NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,
  url              text NOT NULL,
  responde         boolean,             -- la web carga
  codigo_http      int,
  https            boolean,
  adaptada_movil   boolean,             -- tiene meta viewport
  whatsapp         boolean,             -- enlace wa.me / api.whatsapp.com
  chat_widget      text,                -- tawk, tidio, intercom, crisp... o null
  reserva_online   text,                -- calendly, doctoralia, treatwell, booksy... o null
  formulario       boolean,
  email_publico    text,                -- solo si aparece publicado en la web
  cms              text,                -- wordpress, wix, shopify...
  tiempo_carga_ms  int,
  detalles         jsonb,
  revisada_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auditorias_negocio_idx ON auditorias_web (negocio_id, revisada_at DESC);

-- Diagnóstico de Claude basado en negocios + auditorias_web
CREATE TABLE diagnosticos (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  negocio_id     uuid NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,
  proyecto_id    uuid REFERENCES proyectos(id) ON DELETE CASCADE,
  oportunidad    int CHECK (oportunidad BETWEEN 0 AND 100),
  carencias      jsonb NOT NULL DEFAULT '[]',
  por_comprobar  jsonb NOT NULL DEFAULT '[]',
  que_vender     text,
  setup_eur      numeric(10,2),
  mensual_eur    numeric(10,2),
  gancho         text,
  canal          text,
  mensaje        text,
  modelo         text,                  -- modelo de Claude usado
  puntuacion     jsonb,                 -- desglose de la fórmula de oportunidad
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX diagnosticos_negocio_idx ON diagnosticos (negocio_id, created_at DESC);

-- Cartera comercial (Kanban)
CREATE TABLE leads (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proyecto_id    uuid NOT NULL REFERENCES proyectos(id) ON DELETE CASCADE,
  negocio_id     uuid NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,
  estado         text NOT NULL DEFAULT 'Nuevo'
                 CHECK (estado IN ('Nuevo','Contactado','Reunión','Propuesta','Ganado','Perdido')),
  valor_setup    numeric(10,2),
  valor_mensual  numeric(10,2),
  proxima_accion text,
  proxima_fecha  date,
  notas          text,
  guion          jsonb,                 -- guion de llamada generado por Claude
  guion_at       timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (proyecto_id, negocio_id)
);

-- Historial de cada lead (llamadas, mensajes, cambios de estado)
CREATE TABLE actividad (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id     uuid NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  tipo        text NOT NULL,            -- estado, llamada, whatsapp, email, nota, reunion
  detalle     text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Precios reales de agencias competidoras, siempre con la URL de donde salen
CREATE TABLE competencia_precios (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proyecto_id   uuid REFERENCES proyectos(id) ON DELETE CASCADE,
  agencia       text,
  servicio      text,
  precio_texto  text,                   -- tal como aparece en la web
  precio_min    numeric(10,2),
  precio_max    numeric(10,2),
  fuente_url    text NOT NULL,
  capturado_at  timestamptz NOT NULL DEFAULT now()
);

-- Control de gasto de APIs (Google Places, Anthropic, SerpAPI)
CREATE TABLE uso_api (
  fecha           date NOT NULL DEFAULT current_date,
  servicio        text NOT NULL,
  llamadas        int NOT NULL DEFAULT 0,
  coste_estimado  numeric(10,4) NOT NULL DEFAULT 0,
  PRIMARY KEY (fecha, servicio)
);

-- Vista práctica para el CRM: cada lead con su negocio, último diagnóstico y última auditoría
CREATE VIEW v_leads AS
SELECT l.*, n.nombre, n.municipio, n.telefono, n.web, n.rating, n.num_resenas, n.google_maps_url, n.no_contactar,
       d.oportunidad, d.carencias, d.por_comprobar, d.que_vender, d.gancho, d.canal, d.mensaje,
       a.whatsapp, a.chat_widget, a.reserva_online, a.adaptada_movil, a.https, d.puntuacion
FROM leads l
JOIN negocios n ON n.id = l.negocio_id
LEFT JOIN LATERAL (SELECT * FROM diagnosticos x WHERE x.negocio_id = l.negocio_id ORDER BY created_at DESC LIMIT 1) d ON true
LEFT JOIN LATERAL (SELECT * FROM auditorias_web y WHERE y.negocio_id = l.negocio_id ORDER BY revisada_at DESC LIMIT 1) a ON true;

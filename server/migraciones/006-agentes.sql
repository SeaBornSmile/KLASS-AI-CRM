-- 006 · Agentes de IA para webs: uno por negocio, con su widget, página de muestra y contactos captados
CREATE TABLE IF NOT EXISTS agentes (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  negocio_id      uuid NOT NULL UNIQUE REFERENCES negocios(id) ON DELETE CASCADE,
  lead_id         uuid REFERENCES leads(id) ON DELETE SET NULL,
  slug            text NOT NULL UNIQUE,          -- demos.klass-ai.tech/a/<slug> y widget.js?a=<slug>
  estado          text NOT NULL DEFAULT 'Demo'
                  CHECK (estado IN ('Demo','Activo','Pausado','Error')),
  config          jsonb,                         -- lo que escribió Claude (saludo, servicios, FAQ…) + color
  web_url         text,                          -- web que se leyó y se capturó
  captura         text,                          -- captura de su web (ordenador), JPEG en base64
  captura_movil   text,                          -- captura de su web (móvil), JPEG en base64
  calendario_id   text,                          -- vacío = calendario «Klass AI · Demos»
  modo_citas      text NOT NULL DEFAULT 'calendario' CHECK (modo_citas IN ('calendario','contacto')),
  dominios        text[] NOT NULL DEFAULT '{}',  -- webs donde puede funcionar cuando está Activo (vacío = cualquiera)
  limite_dia      int  NOT NULL DEFAULT 150,     -- mensajes por día
  modelo_ia       text,
  error_detalle   text,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  actualizado_en  timestamptz NOT NULL DEFAULT now(),
  expira_en       timestamptz,                   -- solo en Demo: la muestra deja de funcionar a los 30 días
  visitas         int NOT NULL DEFAULT 0,        -- veces que se ha abierto la página de muestra
  ultima_visita   timestamptz
);

CREATE TABLE IF NOT EXISTS agente_uso (
  agente_id  uuid NOT NULL REFERENCES agentes(id) ON DELETE CASCADE,
  fecha      date NOT NULL DEFAULT current_date,
  mensajes   int  NOT NULL DEFAULT 0,
  reservas   int  NOT NULL DEFAULT 0,
  contactos  int  NOT NULL DEFAULT 0,
  PRIMARY KEY (agente_id, fecha)
);

-- Personas que dejaron sus datos en el chat (para que el negocio las llame) o reservaron cita
CREATE TABLE IF NOT EXISTS agente_contactos (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agente_id    uuid NOT NULL REFERENCES agentes(id) ON DELETE CASCADE,
  tipo         text NOT NULL CHECK (tipo IN ('reserva','contacto')),
  nombre       text,
  telefono     text,
  email        text,
  motivo       text,
  cita_inicio  timestamptz,
  origen       text,                              -- web desde la que escribió
  demo         boolean NOT NULL DEFAULT false,    -- dejado en modo Demo (prueba)
  creado_en    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agente_contactos_idx ON agente_contactos (agente_id, creado_en DESC);

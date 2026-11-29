-- 004 · Chat con IA de las demos: control de uso por web y día (límite de mensajes)
CREATE TABLE IF NOT EXISTS chat_uso (
  web_id    uuid NOT NULL REFERENCES webs(id) ON DELETE CASCADE,
  fecha     date NOT NULL DEFAULT current_date,
  mensajes  int  NOT NULL DEFAULT 0,
  reservas  int  NOT NULL DEFAULT 0,
  PRIMARY KEY (web_id, fecha)
);

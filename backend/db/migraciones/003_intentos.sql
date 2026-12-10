-- Cuántas veces intentó algo cada dirección IP, para frenar abusos. Va en la base
-- y no en memoria porque publicada puede haber varias copias de la API a la vez.
CREATE TABLE intentos (
  clave    text PRIMARY KEY,
  cantidad integer NOT NULL,
  vence_en timestamptz NOT NULL
);

CREATE INDEX intentos_vencimiento_idx ON intentos (vence_en);

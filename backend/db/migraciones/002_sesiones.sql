-- Sesiones abiertas. Se guarda el hash del token, no el token: si alguien
-- leyera esta tabla no podría usarla para entrar.
CREATE TABLE sesiones (
  token_hash bytea PRIMARY KEY,
  usuario_id integer NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  creada_en  timestamptz NOT NULL DEFAULT now(),
  vence_en   timestamptz NOT NULL
);

CREATE INDEX sesiones_usuario_idx ON sesiones (usuario_id);
CREATE INDEX sesiones_vencimiento_idx ON sesiones (vence_en);

-- Permite buscar "valvula" y encontrar "válvula"
CREATE EXTENSION IF NOT EXISTS unaccent;

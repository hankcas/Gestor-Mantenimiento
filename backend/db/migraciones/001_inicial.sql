-- Usuarios que ingresan al sistema
CREATE TABLE usuarios (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre     text NOT NULL CHECK (btrim(nombre) <> ''),
  correo     text NOT NULL CHECK (correo = lower(correo)) UNIQUE,
  clave_hash text NOT NULL,
  rol        text NOT NULL CHECK (rol IN ('supervisor', 'tecnico')),
  activo     boolean NOT NULL DEFAULT true,
  creado_en  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE maquinas (
  id        integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo    text NOT NULL UNIQUE CHECK (btrim(codigo) <> ''),
  nombre    text NOT NULL CHECK (btrim(nombre) <> ''),
  ubicacion text NOT NULL,
  estado    text NOT NULL DEFAULT 'operativa'
            CHECK (estado IN ('operativa', 'en_mantenimiento', 'detenida')),
  creada_en timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE ordenes (
  id                integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  titulo            text NOT NULL CHECK (btrim(titulo) <> ''),
  descripcion       text NOT NULL DEFAULT '',
  maquina_id        integer NOT NULL REFERENCES maquinas (id),
  tecnico_id        integer NOT NULL REFERENCES usuarios (id),
  creada_por        integer NOT NULL REFERENCES usuarios (id),
  tipo              text NOT NULL CHECK (tipo IN ('preventiva', 'correctiva')),
  prioridad         text NOT NULL DEFAULT 'media' CHECK (prioridad IN ('baja', 'media', 'alta')),
  estado            text NOT NULL DEFAULT 'pendiente'
                    CHECK (estado IN ('pendiente', 'en_proceso', 'cerrada')),
  vence_el          date NOT NULL,
  creada_en         timestamptz NOT NULL DEFAULT now(),
  iniciada_en       timestamptz,
  cerrada_en        timestamptz,
  trabajo_realizado text,

  -- El estado y las fechas siempre cuentan la misma historia
  CONSTRAINT ordenes_inicio_coherente
    CHECK ((estado = 'pendiente') = (iniciada_en IS NULL)),
  CONSTRAINT ordenes_cierre_coherente
    CHECK ((estado = 'cerrada') = (cerrada_en IS NOT NULL)),
  CONSTRAINT ordenes_fechas_en_orden
    CHECK (iniciada_en >= creada_en AND cerrada_en >= iniciada_en),
  -- No se puede cerrar una orden sin registrar qué se hizo
  CONSTRAINT ordenes_cierre_con_trabajo
    CHECK (estado <> 'cerrada' OR btrim(coalesce(trabajo_realizado, '')) <> '')
);

CREATE INDEX ordenes_tecnico_idx ON ordenes (tecnico_id, estado);
CREATE INDEX ordenes_maquina_idx ON ordenes (maquina_id);
CREATE INDEX ordenes_abiertas_idx ON ordenes (vence_el) WHERE estado <> 'cerrada';

-- Cada vez que una máquina falla. Puede tener o no una orden que la atienda.
CREATE TABLE fallas (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  maquina_id  integer NOT NULL REFERENCES maquinas (id),
  orden_id    integer UNIQUE REFERENCES ordenes (id) ON DELETE SET NULL,
  descripcion text NOT NULL CHECK (btrim(descripcion) <> ''),
  ocurrida_en timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX fallas_maquina_idx ON fallas (maquina_id, ocurrida_en);

-- "Atrasada" no se guarda: depende del día de hoy en la planta (hora de Colombia)
CREATE VIEW ordenes_detalle AS
SELECT o.*,
       (o.estado <> 'cerrada'
         AND o.vence_el < (now() AT TIME ZONE 'America/Bogota')::date) AS atrasada,
       m.codigo AS maquina_codigo,
       m.nombre AS maquina_nombre,
       u.nombre AS tecnico_nombre
FROM ordenes o
JOIN maquinas m ON m.id = o.maquina_id
JOIN usuarios u ON u.id = o.tecnico_id;

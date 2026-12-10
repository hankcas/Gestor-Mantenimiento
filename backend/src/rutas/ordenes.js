import { Router } from "express";
import { z } from "zod";
import { enTransaccion } from "../db/conexion.js";
import { ErrorHttp } from "../errores.js";
import { exigirRol } from "../sesiones.js";
import { Id, hoyEnPlanta } from "../validacion.js";

const Filtros = z.object({
  buscar: z.string().trim().max(100).default(""),
  estado: z.enum(["", "pendiente", "en_proceso", "cerrada", "atrasada"], "Ese estado no existe.").default(""),
  maquina: Id.optional(),
  pagina: z.coerce.number().int().min(1).max(100_000).default(1),
  por_pagina: z.coerce.number().int().min(1).max(50).default(10),
});

const OrdenNueva = z.object({
  titulo: z.string("Escribe qué hay que hacer.").trim().min(1, "Escribe qué hay que hacer.").max(120, "Usa máximo 120 caracteres."),
  descripcion: z.string().trim().max(2000, "Usa máximo 2000 caracteres.").default(""),
  maquina_id: Id,
  tecnico_id: Id,
  tipo: z.enum(["preventiva", "correctiva"], "Elige preventiva o correctiva."),
  prioridad: z.enum(["baja", "media", "alta"], "Elige baja, media o alta.").default("media"),
  vence_el: z.iso
    .date("Escribe una fecha válida.")
    .refine((fecha) => fecha >= hoyEnPlanta(), "La fecha no puede estar en el pasado."),
});

const Cierre = z.object({
  trabajo_realizado: z
    .string("Escribe qué trabajo se hizo para cerrar la orden.")
    .trim()
    .min(1, "Escribe qué trabajo se hizo para cerrar la orden.")
    .max(2000, "Usa máximo 2000 caracteres."),
});

const COLUMNAS = `id, titulo, descripcion, tipo, prioridad, estado, atrasada, vence_el,
  creada_en, iniciada_en, cerrada_en, trabajo_realizado,
  maquina_id, maquina_codigo, maquina_nombre, tecnico_id, tecnico_nombre`;

// En LIKE, % y _ son comodines: se escapan para buscarlos tal cual
const literal = (texto) => texto.replace(/[\\%_]/g, "\\$&");

/** Arma el WHERE. Los valores van siempre aparte, nunca pegados al SQL. */
function condiciones(usuario, { buscar, estado, maquina }) {
  const partes = [];
  const valores = [];
  const valor = (v) => `$${valores.push(v)}`;

  // Un técnico solo ve sus órdenes, sin importar qué filtros envíe
  if (usuario.rol === "tecnico") partes.push(`tecnico_id = ${valor(usuario.id)}`);
  if (maquina) partes.push(`maquina_id = ${valor(maquina)}`);
  if (estado === "atrasada") partes.push("atrasada");
  else if (estado) partes.push(`estado = ${valor(estado)}`);
  if (buscar) {
    partes.push(
      `unaccent(concat_ws(' ', 'OT-' || id, titulo, maquina_codigo, maquina_nombre))
       ILIKE unaccent(${valor(`%${literal(buscar)}%`)})`
    );
  }
  return { donde: partes.length ? `WHERE ${partes.join(" AND ")}` : "", valores };
}

export function rutasOrdenes({ pool }) {
  const rutas = Router();

  /** Busca una orden visible para el usuario. Las ajenas responden igual que si no existieran. */
  async function buscarOrden(usuario, id, db = pool) {
    const { rows } = await db.query(
      `SELECT ${COLUMNAS} FROM ordenes_detalle WHERE id = $1 AND ($2 = 'supervisor' OR tecnico_id = $3)`,
      [id, usuario.rol, usuario.id]
    );
    if (!rows[0]) throw new ErrorHttp(404, "No encontramos esa orden.");
    return rows[0];
  }

  rutas.get("/", async (req, res) => {
    const filtros = Filtros.parse(req.query);
    const { donde, valores } = condiciones(req.usuario, filtros);

    const total = (await pool.query(`SELECT count(*)::int AS n FROM ordenes_detalle ${donde}`, valores)).rows[0].n;
    const paginas = Math.max(1, Math.ceil(total / filtros.por_pagina));
    // Si al filtrar quedan menos páginas, se muestra la última en vez de una vacía
    const pagina = Math.min(filtros.pagina, paginas);

    // Primero las abiertas, por vencimiento; después las cerradas, de la más reciente a la más antigua
    const { rows } = await pool.query(
      `SELECT ${COLUMNAS} FROM ordenes_detalle ${donde}
       ORDER BY estado = 'cerrada',
                CASE WHEN estado <> 'cerrada' THEN vence_el END,
                cerrada_en DESC,
                id
       LIMIT $${valores.length + 1} OFFSET $${valores.length + 2}`,
      [...valores, filtros.por_pagina, (pagina - 1) * filtros.por_pagina]
    );
    res.json({ ordenes: rows, total, pagina, paginas });
  });

  rutas.get("/:id", async (req, res) => {
    res.json({ orden: await buscarOrden(req.usuario, Id.parse(req.params.id)) });
  });

  rutas.post("/", exigirRol("supervisor"), async (req, res) => {
    const datos = OrdenNueva.parse(req.body ?? {});

    const id = await enTransaccion(pool, async (db) => {
      const { rows } = await db.query(
        `SELECT EXISTS (SELECT 1 FROM maquinas WHERE id = $1) AS maquina,
                EXISTS (SELECT 1 FROM usuarios WHERE id = $2 AND rol = 'tecnico' AND activo) AS tecnico`,
        [datos.maquina_id, datos.tecnico_id]
      );
      const campos = {};
      if (!rows[0].maquina) campos.maquina_id = "Esa máquina no existe.";
      if (!rows[0].tecnico) campos.tecnico_id = "Elige un técnico activo.";
      if (Object.keys(campos).length) throw new ErrorHttp(400, "Revisa los datos enviados.", campos);

      const orden = await db.query(
        `INSERT INTO ordenes (titulo, descripcion, maquina_id, tecnico_id, creada_por, tipo, prioridad, vence_el)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [
          datos.titulo, datos.descripcion, datos.maquina_id, datos.tecnico_id,
          req.usuario.id, datos.tipo, datos.prioridad, datos.vence_el,
        ]
      );
      // Una orden correctiva existe porque algo falló: la falla queda registrada con ella
      if (datos.tipo === "correctiva") {
        await db.query("INSERT INTO fallas (maquina_id, orden_id, descripcion) VALUES ($1, $2, $3)", [
          datos.maquina_id, orden.rows[0].id, datos.descripcion || datos.titulo,
        ]);
      }
      return orden.rows[0].id;
    });

    res.status(201).json({ orden: await buscarOrden(req.usuario, id) });
  });

  /**
   * Cambia el estado solo si la orden sigue en el estado esperado. Al ir en un único
   * UPDATE, dos clics a la vez no pueden iniciar o cerrar la misma orden dos veces.
   */
  async function avanzar(usuario, id, { desde, cambios, valores = [], mensaje }) {
    const { rowCount } = await pool.query(
      `UPDATE ordenes SET ${cambios} WHERE id = $1 AND tecnico_id = $2 AND estado = $3`,
      [id, usuario.id, desde, ...valores]
    );
    const orden = await buscarOrden(usuario, id); // 404 si no es suya
    if (!rowCount) throw new ErrorHttp(409, mensaje);
    return orden;
  }

  rutas.post("/:id/iniciar", exigirRol("tecnico"), async (req, res) => {
    const orden = await avanzar(req.usuario, Id.parse(req.params.id), {
      desde: "pendiente",
      cambios: "estado = 'en_proceso', iniciada_en = now()",
      mensaje: "Solo se puede iniciar una orden pendiente.",
    });
    res.json({ orden });
  });

  rutas.post("/:id/cerrar", exigirRol("tecnico"), async (req, res) => {
    const id = Id.parse(req.params.id);
    const { trabajo_realizado } = Cierre.parse(req.body ?? {});
    const orden = await avanzar(req.usuario, id, {
      desde: "en_proceso",
      cambios: "estado = 'cerrada', cerrada_en = now(), trabajo_realizado = $4",
      valores: [trabajo_realizado],
      mensaje: "Solo se puede cerrar una orden en proceso.",
    });
    res.json({ orden });
  });

  return rutas;
}

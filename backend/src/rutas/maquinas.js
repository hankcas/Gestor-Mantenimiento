import { Router } from "express";
import { z } from "zod";
import { ErrorHttp } from "../errores.js";
import { exigirRol } from "../sesiones.js";
import { Id } from "../validacion.js";

const Cambio = z.object({
  estado: z.enum(["operativa", "en_mantenimiento", "detenida"], "Elige operativa, en_mantenimiento o detenida."),
});

// Se cuentan en subconsultas separadas: al unir órdenes y fallas en un solo JOIN
// cada falla se repetiría por cada orden y los totales saldrían inflados
const CONSULTA = `
  SELECT m.id, m.codigo, m.nombre, m.ubicacion, m.estado,
         (SELECT count(*)::int FROM ordenes o WHERE o.maquina_id = m.id AND o.estado <> 'cerrada') AS ordenes_abiertas,
         (SELECT count(*)::int FROM fallas f
           WHERE f.maquina_id = m.id AND f.ocurrida_en > now() - interval '30 days') AS fallas_30_dias
  FROM maquinas m`;

export function rutasMaquinas({ pool }) {
  const rutas = Router();

  rutas.get("/", async (req, res) => {
    const { rows } = await pool.query(`${CONSULTA} ORDER BY m.codigo`);
    res.json({ maquinas: rows });
  });

  rutas.patch("/:id", exigirRol("supervisor"), async (req, res) => {
    const id = Id.parse(req.params.id);
    const { estado } = Cambio.parse(req.body ?? {});
    const { rowCount } = await pool.query("UPDATE maquinas SET estado = $1 WHERE id = $2", [estado, id]);
    if (!rowCount) throw new ErrorHttp(404, "No encontramos esa máquina.");
    const { rows } = await pool.query(`${CONSULTA} WHERE m.id = $1`, [id]);
    res.json({ maquina: rows[0] });
  });

  return rutas;
}

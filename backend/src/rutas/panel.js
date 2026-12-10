import { Router } from "express";

export function rutasPanel({ pool }) {
  const rutas = Router();

  rutas.get("/", async (req, res) => {
    const [resumen, atrasadas, fallas] = await Promise.all([
      pool.query(`
        SELECT (SELECT count(*)::int FROM ordenes WHERE estado <> 'cerrada') AS ordenes_abiertas,
               (SELECT count(*)::int FROM ordenes_detalle WHERE atrasada) AS ordenes_atrasadas,
               (SELECT count(*)::int FROM fallas WHERE ocurrida_en > now() - interval '30 days') AS fallas_30_dias,
               (SELECT count(*)::int FROM maquinas WHERE estado = 'detenida') AS maquinas_detenidas`),
      pool.query(`
        SELECT id, titulo, tipo, prioridad, estado, atrasada, vence_el, maquina_nombre, tecnico_nombre
        FROM ordenes_detalle WHERE atrasada ORDER BY vence_el, id LIMIT 5`),
      pool.query(`
        SELECT m.id, m.codigo, m.nombre, count(f.id)::int AS fallas
        FROM maquinas m
        LEFT JOIN fallas f ON f.maquina_id = m.id AND f.ocurrida_en > now() - interval '30 days'
        GROUP BY m.id ORDER BY fallas DESC, m.codigo`),
    ]);
    res.json({ resumen: resumen.rows[0], atrasadas: atrasadas.rows, fallas_por_maquina: fallas.rows });
  });

  return rutas;
}

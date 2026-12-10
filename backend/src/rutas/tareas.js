import { createHash, timingSafeEqual } from "node:crypto";
import { Router } from "express";
import { cargarEjemplo } from "../db/ejemplo.js";
import { ErrorHttp } from "../errores.js";

const hash = (texto) => createHash("sha256").update(texto).digest();

/**
 * Tareas programadas. No las llama una persona sino Vercel, una vez al día,
 * y se identifica con un secreto en la cabecera Authorization.
 */
export function rutasTareas({ pool, secreto, clave }) {
  const rutas = Router();
  const esperada = hash(`Bearer ${secreto}`);

  // Borra lo que hicieron los visitantes y actualiza las fechas de los datos de ejemplo
  rutas.get("/reiniciar-demo", async (req, res) => {
    if (!timingSafeEqual(hash(req.get("authorization") ?? ""), esperada)) {
      throw new ErrorHttp(401, "No autorizado.");
    }
    res.json({ reiniciada: await cargarEjemplo(pool, { clave, reiniciar: true }) });
  });

  return rutas;
}

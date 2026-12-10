import cookieParser from "cookie-parser";
import express from "express";
import { manejarErrores, rutaNoEncontrada } from "./errores.js";
import { limitar } from "./limites.js";
import { rutasMaquinas } from "./rutas/maquinas.js";
import { rutasOrdenes } from "./rutas/ordenes.js";
import { rutasPanel } from "./rutas/panel.js";
import { rutasSesion } from "./rutas/sesion.js";
import { rutasTareas } from "./rutas/tareas.js";
import { exigirRol, exigirSesion } from "./sesiones.js";

/**
 * Arma la aplicación sin encenderla, para que las pruebas puedan crear la suya.
 * proxies: cuántos intermediarios hay delante (0 en local). De eso depende
 * saber la IP real de cada persona, que usa el límite de intentos.
 * reinicio: { secreto, clave } para reiniciar la demo con una tarea programada.
 */
export function crearApp({ pool, produccion = false, demo = false, proxies = 0, reinicio = {} }) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", proxies);

  app.use(express.json({ limit: "20kb" }));
  app.use(cookieParser());
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store"); // son datos privados: que nadie los guarde
    next();
  });

  app.get("/api/salud", async (req, res) => {
    await pool.query("SELECT 1");
    res.json({ estado: "ok" });
  });
  app.use("/api/sesion", rutasSesion({ pool, produccion, demo }));

  // Esta tarea borra los datos: solo existe en la demo y con su secreto configurado
  if (demo && reinicio.secreto && reinicio.clave) {
    app.use("/api/tareas", rutasTareas({ pool, ...reinicio }));
  }

  // De aquí en adelante todo exige haber ingresado
  app.use("/api", exigirSesion(pool));
  // En la demo escribe cualquiera: se limita para que nadie llene la base
  if (demo) app.use("/api", limitar(pool, "cambios", 100, { skip: (req) => req.method === "GET" }));
  app.use("/api/ordenes", rutasOrdenes({ pool }));
  app.use("/api/maquinas", rutasMaquinas({ pool }));
  app.use("/api/panel", exigirRol("supervisor"), rutasPanel({ pool }));
  app.get("/api/tecnicos", exigirRol("supervisor"), async (req, res) => {
    const { rows } = await pool.query("SELECT id, nombre FROM usuarios WHERE rol = 'tecnico' AND activo ORDER BY nombre");
    res.json({ tecnicos: rows });
  });

  app.use(rutaNoEncontrada);
  app.use(manejarErrores);
  return app;
}

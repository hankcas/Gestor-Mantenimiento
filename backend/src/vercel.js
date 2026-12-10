import { attachDatabasePool } from "@vercel/functions";
import { crearApp } from "./app.js";
import { crearPool } from "./db/conexion.js";

// La API publicada. Vercel la enciende cuando llega una petición y la suspende
// después, así que aquí no se abre un puerto: solo se entrega la aplicación.
const pool = crearPool();
attachDatabasePool(pool); // cierra las conexiones en reposo antes de suspenderse

export default crearApp({
  pool,
  produccion: true,
  demo: process.env.DEMO_ACTIVA === "true",
  proxies: 1, // Vercel va delante y escribe la IP real de cada persona
  reinicio: { secreto: process.env.CRON_SECRET, clave: process.env.DEMO_PASSWORD },
});

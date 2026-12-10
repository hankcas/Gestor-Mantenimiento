import { crearPool } from "../src/db/conexion.js";
import { cargarEjemplo } from "../src/db/ejemplo.js";
import { migrar } from "../src/db/migraciones.js";

// Prepara la base en cada publicación: aplica las migraciones que falten y, si es
// una demo nueva, carga los datos de ejemplo. Nunca borra lo que ya existe.

if ((process.env.VERCEL_ENV ?? "production") !== "production") {
  console.log("No es la publicación principal: la base no se toca.");
  process.exit();
}

const pool = crearPool();
try {
  const nuevas = await migrar(pool);
  console.log(nuevas.length ? `Migraciones aplicadas: ${nuevas.join(", ")}` : "La base de datos ya está al día.");

  if (process.env.DEMO_ACTIVA === "true") {
    const { rows } = await pool.query("SELECT EXISTS (SELECT 1 FROM usuarios) AS hay");
    if (!rows[0].hay) {
      await cargarEjemplo(pool, { clave: process.env.DEMO_PASSWORD });
      console.log("Datos de ejemplo cargados.");
    }
    if (!process.env.CRON_SECRET) console.warn("Falta CRON_SECRET: la demo no se reiniciará cada día.");
  }
} catch (error) {
  console.error(`No se pudo preparar la base: ${error.message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}

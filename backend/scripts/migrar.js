import { crearPool } from "../src/db/conexion.js";
import { migrar } from "../src/db/migraciones.js";

const pool = crearPool();
try {
  const nuevas = await migrar(pool);
  console.log(nuevas.length ? `Migraciones aplicadas: ${nuevas.join(", ")}` : "La base de datos ya está al día.");
} finally {
  await pool.end();
}

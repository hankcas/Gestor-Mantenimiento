import { crearPool } from "../src/db/conexion.js";
import { cargarEjemplo } from "../src/db/ejemplo.js";

const pool = crearPool();
try {
  const total = await cargarEjemplo(pool, {
    clave: process.env.DEMO_PASSWORD,
    reiniciar: process.argv.includes("--reiniciar"),
  });
  console.log(
    `Datos de ejemplo: ${total.usuarios} usuarios, ${total.maquinas} máquinas, ` +
      `${total.ordenes} órdenes y ${total.fallas} fallas.`
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}

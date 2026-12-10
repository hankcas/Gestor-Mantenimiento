import pg from "pg";

// Las columnas DATE llegan como texto "AAAA-MM-DD". Si pg las convierte a Date,
// la zona horaria del servidor puede correr la fecha un día.
pg.types.setTypeParser(pg.types.builtins.DATE, (valor) => valor);

export function crearPool(url = process.env.DATABASE_URL) {
  if (!url) {
    throw new Error("Falta DATABASE_URL. En local, copia .env.example como .env.");
  }
  const pool = new pg.Pool({ connectionString: url, connectionTimeoutMillis: 10_000 });
  // Si la base se reinicia, las conexiones en reposo fallan: se registra y el pool
  // abre otras. Sin este manejador, Node cerraría todo el proceso.
  pool.on("error", (error) => console.error("Conexión perdida con la base:", error.message));
  return pool;
}

/** Ejecuta varias consultas como una sola: o se guardan todas o ninguna. */
export async function enTransaccion(pool, trabajo) {
  const cliente = await pool.connect();
  try {
    await cliente.query("BEGIN");
    const resultado = await trabajo(cliente);
    await cliente.query("COMMIT");
    return resultado;
  } catch (error) {
    // Si se perdió la conexión el ROLLBACK también falla: importa el error original
    await cliente.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    cliente.release();
  }
}

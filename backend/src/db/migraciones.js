import { readdir, readFile } from "node:fs/promises";
import { enTransaccion } from "./conexion.js";

const CARPETA = new URL("../../db/migraciones/", import.meta.url);
const CANDADO = 72_451; // evita que dos procesos migren a la vez

/** Aplica, en orden, los archivos .sql que falten. Devuelve los que aplicó. */
export async function migrar(pool) {
  const archivos = (await readdir(CARPETA)).filter((f) => f.endsWith(".sql")).sort();

  return enTransaccion(pool, async (db) => {
    await db.query("SELECT pg_advisory_xact_lock($1)", [CANDADO]);
    await db.query(`
      CREATE TABLE IF NOT EXISTS migraciones (
        archivo     text PRIMARY KEY,
        aplicada_en timestamptz NOT NULL DEFAULT now()
      )`);

    const { rows } = await db.query("SELECT archivo FROM migraciones");
    const aplicadas = new Set(rows.map((r) => r.archivo));
    const nuevas = archivos.filter((f) => !aplicadas.has(f));

    for (const archivo of nuevas) {
      await db.query(await readFile(new URL(archivo, CARPETA), "utf8"));
      await db.query("INSERT INTO migraciones (archivo) VALUES ($1)", [archivo]);
    }
    return nuevas;
  });
}

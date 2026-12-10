import pg from "pg";
import { crearPool } from "../src/db/conexion.js";
import { migrar } from "../src/db/migraciones.js";

/** Crea desde cero la base de pruebas y devuelve una conexión a ella. */
export async function crearBaseDePruebas() {
  const url = new URL(process.env.DATABASE_URL_TEST ?? "");
  const nombre = url.pathname.slice(1);

  // Esta función borra la base: nunca debe apuntar a la de desarrollo o producción
  if (!/^[a-z0-9_]+_test$/.test(nombre)) {
    throw new Error(`DATABASE_URL_TEST debe apuntar a una base terminada en _test, no a "${nombre}".`);
  }

  const admin = new URL(url);
  admin.pathname = "/postgres";
  const cliente = new pg.Client({ connectionString: admin.href });
  await cliente.connect();
  try {
    await cliente.query(`DROP DATABASE IF EXISTS ${nombre} WITH (FORCE)`);
    await cliente.query(`CREATE DATABASE ${nombre}`);
  } finally {
    await cliente.end();
  }

  const pool = crearPool(url.href);
  await migrar(pool);
  return pool;
}

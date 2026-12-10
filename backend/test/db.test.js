import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { cifrarClave, verificarClave } from "../src/claves.js";
import { migrar } from "../src/db/migraciones.js";
import { cargarEjemplo } from "../src/db/ejemplo.js";
import { crearBaseDePruebas } from "./base.js";

const CLAVE = "clave-de-prueba";
let pool;

const uno = async (sql, valores) => (await pool.query(sql, valores)).rows[0];
const rechaza = (sql, restriccion, valores) =>
  assert.rejects(pool.query(sql, valores), (error) => {
    assert.equal(error.constraint, restriccion);
    return true;
  });

before(async () => {
  pool = await crearBaseDePruebas();
  await cargarEjemplo(pool, { clave: CLAVE });
});

after(() => pool?.end());

describe("migraciones", () => {
  test("no repite las que ya se aplicaron", async () => {
    assert.deepEqual(await migrar(pool), []);
  });
});

describe("contraseñas", () => {
  test("acepta la correcta y rechaza las demás", async () => {
    const hash = await cifrarClave(CLAVE);
    assert.equal(await verificarClave(CLAVE, hash), true);
    assert.equal(await verificarClave("otra", hash), false);
  });

  test("la misma contraseña produce hashes distintos", async () => {
    assert.notEqual(await cifrarClave(CLAVE), await cifrarClave(CLAVE));
  });

  test("en la base nunca queda la contraseña en texto plano", async () => {
    const { rows } = await pool.query("SELECT clave_hash FROM usuarios");
    for (const { clave_hash } of rows) {
      assert.ok(!clave_hash.includes(CLAVE));
      assert.equal(await verificarClave(CLAVE, clave_hash), true);
    }
  });
});

describe("reglas de las órdenes", () => {
  const pendiente = "(SELECT min(id) FROM ordenes WHERE estado = 'pendiente')";
  const enProceso = "(SELECT min(id) FROM ordenes WHERE estado = 'en_proceso')";

  test("no se cierra una orden sin describir el trabajo", async () => {
    const sql = `UPDATE ordenes SET estado = 'cerrada', cerrada_en = now(), trabajo_realizado = $1 WHERE id = ${enProceso}`;
    await rechaza(sql, "ordenes_cierre_con_trabajo", [null]);
    await rechaza(sql, "ordenes_cierre_con_trabajo", ["   "]);
  });

  test("no se cierra una orden que nunca se inició", () =>
    rechaza(
      `UPDATE ordenes SET estado = 'cerrada', cerrada_en = now(), trabajo_realizado = 'Listo' WHERE id = ${pendiente}`,
      "ordenes_inicio_coherente"
    ));

  test("una orden cerrada siempre tiene fecha de cierre", () =>
    rechaza(
      `UPDATE ordenes SET estado = 'cerrada', trabajo_realizado = 'Listo' WHERE id = ${enProceso}`,
      "ordenes_cierre_coherente"
    ));

  test("no se cierra antes de haberla iniciado", () =>
    rechaza(
      `UPDATE ordenes SET estado = 'cerrada', trabajo_realizado = 'Listo',
              cerrada_en = iniciada_en - interval '1 hour' WHERE id = ${enProceso}`,
      "ordenes_fechas_en_orden"
    ));

  test("solo admite los estados conocidos", () =>
    rechaza(`UPDATE ordenes SET estado = 'cancelada', iniciada_en = now() WHERE id = ${pendiente}`, "ordenes_estado_check"));
});

describe("órdenes atrasadas", () => {
  const insertar = (dias) =>
    uno(
      `WITH nueva AS (
         INSERT INTO ordenes (titulo, maquina_id, tecnico_id, creada_por, tipo, vence_el)
         VALUES ('Prueba', 1, 2, 1, 'preventiva', (now() AT TIME ZONE 'America/Bogota')::date + $1::int)
         RETURNING id)
       SELECT id FROM nueva`,
      [dias]
    );
  const atrasada = async (id) => (await uno("SELECT atrasada FROM ordenes_detalle WHERE id = $1", [id])).atrasada;

  test("la que vence hoy todavía está a tiempo; la de ayer, no", async () => {
    const hoy = await insertar(0);
    const ayer = await insertar(-1);
    assert.equal(await atrasada(hoy.id), false);
    assert.equal(await atrasada(ayer.id), true);

    // Al cerrarla deja de contar como atrasada, aunque la fecha haya pasado
    await pool.query(
      "UPDATE ordenes SET estado = 'cerrada', iniciada_en = now(), cerrada_en = now(), trabajo_realizado = 'Listo' WHERE id = $1",
      [ayer.id]
    );
    assert.equal(await atrasada(ayer.id), false);
    await pool.query("DELETE FROM ordenes WHERE id = ANY($1)", [[hoy.id, ayer.id]]);
  });

  test("la fecha de vencimiento llega como texto, sin corrimiento de zona horaria", async () => {
    const { vence_el, texto } = await uno("SELECT vence_el, vence_el::text AS texto FROM ordenes LIMIT 1");
    assert.equal(vence_el, texto);
  });
});

describe("datos de ejemplo", () => {
  test("incluyen órdenes en todas las situaciones que muestra el panel", async () => {
    const r = await uno(`
      SELECT count(*) FILTER (WHERE estado = 'pendiente')::int  AS pendientes,
             count(*) FILTER (WHERE estado = 'en_proceso')::int AS en_proceso,
             count(*) FILTER (WHERE estado = 'cerrada')::int    AS cerradas,
             count(*) FILTER (WHERE atrasada)::int              AS atrasadas
      FROM ordenes_detalle`);
    assert.deepEqual(r, { pendientes: 7, en_proceso: 3, cerradas: 12, atrasadas: 3 });
  });

  test("toda orden está asignada a un técnico y creada por un supervisor", async () => {
    const r = await uno(`
      SELECT count(*)::int AS malas FROM ordenes o
      JOIN usuarios t ON t.id = o.tecnico_id
      JOIN usuarios s ON s.id = o.creada_por
      WHERE t.rol <> 'tecnico' OR s.rol <> 'supervisor'`);
    assert.equal(r.malas, 0);
  });

  test("cada falla con orden pertenece a la misma máquina que la orden", async () => {
    const r = await uno(`
      SELECT count(*)::int AS malas FROM fallas f
      JOIN ordenes o ON o.id = f.orden_id WHERE o.maquina_id <> f.maquina_id`);
    assert.equal(r.malas, 0);
  });

  test("no se cargan sobre datos existentes sin pedir el reinicio", async () => {
    await assert.rejects(cargarEjemplo(pool, { clave: CLAVE }), /ya tiene datos/);
  });

  test("al reiniciar quedan exactamente los de ejemplo", async () => {
    await pool.query("INSERT INTO maquinas (codigo, nombre, ubicacion) VALUES ('XX-99', 'Sobrante', 'Bodega')");
    const total = await cargarEjemplo(pool, { clave: CLAVE, reiniciar: true });
    const r = await uno(`
      SELECT (SELECT count(*) FROM usuarios)::int AS usuarios, (SELECT count(*) FROM maquinas)::int AS maquinas,
             (SELECT count(*) FROM ordenes)::int AS ordenes, (SELECT count(*) FROM fallas)::int AS fallas`);
    assert.deepEqual(r, total);
  });
});

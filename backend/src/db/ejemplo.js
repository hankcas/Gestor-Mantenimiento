import { cifrarClave } from "../claves.js";
import { enTransaccion } from "./conexion.js";

// Personas, máquinas y órdenes ficticias. Las fechas se expresan en días respecto
// a hoy para que la demo siempre tenga órdenes atrasadas, en curso y por venir.

const USUARIOS = [
  { nombre: "Sofía Vargas", correo: "supervisor@demo.local", rol: "supervisor" },
  { nombre: "Ana Molina", correo: "tecnico@demo.local", rol: "tecnico" },
  { nombre: "Luis Peña", correo: "luis@demo.local", rol: "tecnico" },
  { nombre: "Marta Ríos", correo: "marta@demo.local", rol: "tecnico" },
];
const [SUPERVISOR, ANA, LUIS, MARTA] = USUARIOS.map((u) => u.correo);

const MAQUINAS = [
  { codigo: "CP-01", nombre: "Compresor de aire", ubicacion: "Sala de máquinas", estado: "operativa" },
  { codigo: "PH-02", nombre: "Prensa hidráulica", ubicacion: "Línea 1", estado: "detenida" },
  { codigo: "BT-03", nombre: "Banda transportadora", ubicacion: "Línea 1", estado: "en_mantenimiento" },
  { codigo: "CL-04", nombre: "Caldera", ubicacion: "Sala de máquinas", estado: "operativa" },
  { codigo: "TC-05", nombre: "Torno CNC", ubicacion: "Taller", estado: "operativa" },
  { codigo: "BC-06", nombre: "Bomba centrífuga", ubicacion: "Línea 2", estado: "operativa" },
  { codigo: "EM-07", nombre: "Empacadora", ubicacion: "Línea 2", estado: "operativa" },
  { codigo: "MC-08", nombre: "Montacargas", ubicacion: "Bodega", estado: "operativa" },
];

// creada, iniciada y cerrada: hace cuántos días. vence: dentro de cuántos días (negativo = ya pasó).
// falla: lo que ocurrió en la máquina y originó la orden correctiva.
const ORDENES = [
  { titulo: "Cambio de aceite del compresor", maquina: "CP-01", tecnico: LUIS, tipo: "preventiva", prioridad: "media", creada: 40, vence: -32, iniciada: 34, cerrada: 34, trabajo: "Se cambió el aceite y se revisó el nivel después de una hora de marcha." },
  { titulo: "Limpieza de quemadores", maquina: "CL-04", tecnico: MARTA, tipo: "preventiva", prioridad: "alta", creada: 38, vence: -30, iniciada: 31, cerrada: 30, trabajo: "Quemadores limpios y llama estable en las tres etapas." },
  { titulo: "Cambio de sello del pistón", maquina: "PH-02", tecnico: ANA, tipo: "correctiva", prioridad: "alta", creada: 28, vence: -25, iniciada: 27, cerrada: 26, trabajo: "Se reemplazó el sello y se purgó el circuito.", falla: "Pérdida de presión en el pistón" },
  { titulo: "Reparación del sensor de fin de carrera", maquina: "TC-05", tecnico: MARTA, tipo: "correctiva", prioridad: "media", creada: 24, vence: -20, iniciada: 22, cerrada: 22, trabajo: "Se cambió el sensor y se verificó el recorrido.", falla: "El eje X no detecta el final del recorrido" },
  { titulo: "Reemplazo de contactor", maquina: "CP-01", tecnico: LUIS, tipo: "correctiva", prioridad: "alta", creada: 21, vence: -19, iniciada: 21, cerrada: 20, trabajo: "Contactor nuevo instalado. Arranque normal en cinco pruebas.", falla: "El motor no arranca" },
  { titulo: "Inspección de frenos", maquina: "MC-08", tecnico: LUIS, tipo: "preventiva", prioridad: "alta", creada: 20, vence: -14, iniciada: 15, cerrada: 15, trabajo: "Frenos dentro de medida. Se ajustó el pedal." },
  { titulo: "Reparación de la bomba hidráulica", maquina: "PH-02", tecnico: ANA, tipo: "correctiva", prioridad: "alta", creada: 18, vence: -14, iniciada: 17, cerrada: 15, trabajo: "Se cambió el acople y se alineó el motor con la bomba.", falla: "Ruido y vibración en la bomba" },
  { titulo: "Alineación de rodillos", maquina: "BT-03", tecnico: ANA, tipo: "correctiva", prioridad: "media", creada: 16, vence: -12, iniciada: 14, cerrada: 13, trabajo: "Rodillos alineados. La banda corre centrada.", falla: "La banda se desvía hacia un lado" },
  { titulo: "Cambio de resistencia de sellado", maquina: "EM-07", tecnico: MARTA, tipo: "correctiva", prioridad: "media", creada: 13, vence: -9, iniciada: 12, cerrada: 11, trabajo: "Resistencia nueva y temperatura calibrada.", falla: "Las bolsas salen mal selladas" },
  { titulo: "Cambio de manguera hidráulica", maquina: "PH-02", tecnico: LUIS, tipo: "correctiva", prioridad: "alta", creada: 11, vence: -8, iniciada: 10, cerrada: 9, trabajo: "Manguera reemplazada y probada a presión de trabajo.", falla: "Manguera rota en la línea de retorno" },
  { titulo: "Ajuste de tensión de la banda", maquina: "BT-03", tecnico: ANA, tipo: "correctiva", prioridad: "media", creada: 9, vence: -6, iniciada: 8, cerrada: 7, trabajo: "Tensión ajustada según el manual del fabricante.", falla: "La banda patina con carga" },
  { titulo: "Revisión del tablero eléctrico", maquina: "EM-07", tecnico: LUIS, tipo: "preventiva", prioridad: "media", creada: 9, vence: -3, iniciada: 5, cerrada: 4, trabajo: "Bornes reapretados y tablero limpio." },
  { titulo: "Cambio de filtro de aire", maquina: "CP-01", tecnico: LUIS, tipo: "preventiva", prioridad: "media", creada: 12, vence: -4 },
  { titulo: "Fuga de aceite en el cilindro", maquina: "PH-02", tecnico: ANA, tipo: "correctiva", prioridad: "alta", creada: 5, vence: -2, falla: "Fuga de aceite en el cilindro principal" },
  { titulo: "Cambio de batería", maquina: "MC-08", tecnico: MARTA, tipo: "preventiva", prioridad: "baja", creada: 8, vence: -1, iniciada: 2 },
  { titulo: "Cambio de rodamientos", maquina: "BT-03", tecnico: ANA, tipo: "correctiva", prioridad: "alta", creada: 3, vence: 1, iniciada: 1, falla: "Rodamiento trabado en el rodillo motriz" },
  { titulo: "Calibración del eje Z", maquina: "TC-05", tecnico: ANA, tipo: "preventiva", prioridad: "media", creada: 6, vence: 2, iniciada: 1 },
  { titulo: "Revisión de válvula de seguridad", maquina: "CL-04", tecnico: MARTA, tipo: "correctiva", prioridad: "alta", creada: 2, vence: 3, falla: "La válvula abre antes de la presión indicada" },
  { titulo: "Revisión del husillo", maquina: "TC-05", tecnico: MARTA, tipo: "correctiva", prioridad: "media", creada: 1, vence: 5, falla: "Vibración del husillo a altas revoluciones" },
  { titulo: "Análisis del agua de la caldera", maquina: "CL-04", tecnico: MARTA, tipo: "preventiva", prioridad: "media", creada: 4, vence: 6 },
  { titulo: "Lubricación general", maquina: "BC-06", tecnico: LUIS, tipo: "preventiva", prioridad: "baja", creada: 3, vence: 9 },
  { titulo: "Inspección del sello mecánico", maquina: "BC-06", tecnico: LUIS, tipo: "preventiva", prioridad: "media", creada: 1, vence: 14 },
];

// Fallas que se resolvieron en el momento, sin orden de trabajo
const FALLAS_SIN_ORDEN = [
  { maquina: "PH-02", hace: 22, descripcion: "Parada de emergencia activada por error" },
  { maquina: "CP-01", hace: 6, descripcion: "Alarma de temperatura por ventilación obstruida" },
];

/**
 * Llena la base con datos de ejemplo. Si ya hay usuarios no toca nada,
 * salvo que se pida reiniciar: en ese caso borra todo y vuelve a cargar.
 */
export async function cargarEjemplo(pool, { clave, reiniciar = false } = {}) {
  if (!clave) throw new Error("Falta DEMO_PASSWORD. Copia .env.example como .env.");

  return enTransaccion(pool, async (db) => {
    if (reiniciar) {
      await db.query("TRUNCATE sesiones, fallas, ordenes, maquinas, usuarios RESTART IDENTITY");
    } else {
      const { rows } = await db.query("SELECT EXISTS (SELECT 1 FROM usuarios) AS hay");
      if (rows[0].hay) {
        throw new Error("La base ya tiene datos. Para borrarlos y cargar los de ejemplo usa --reiniciar.");
      }
    }

    const usuario = {};
    for (const u of USUARIOS) {
      const { rows } = await db.query(
        "INSERT INTO usuarios (nombre, correo, clave_hash, rol) VALUES ($1, $2, $3, $4) RETURNING id",
        [u.nombre, u.correo, await cifrarClave(clave), u.rol]
      );
      usuario[u.correo] = rows[0].id;
    }

    const maquina = {};
    for (const m of MAQUINAS) {
      const { rows } = await db.query(
        "INSERT INTO maquinas (codigo, nombre, ubicacion, estado) VALUES ($1, $2, $3, $4) RETURNING id",
        [m.codigo, m.nombre, m.ubicacion, m.estado]
      );
      maquina[m.codigo] = rows[0].id;
    }

    let fallas = 0;
    const insertarFalla = async (maquinaId, ordenId, descripcion, hace) => {
      await db.query(
        `INSERT INTO fallas (maquina_id, orden_id, descripcion, ocurrida_en)
         VALUES ($1, $2, $3, now() - make_interval(days => $4))`,
        [maquinaId, ordenId, descripcion, hace]
      );
      fallas += 1;
    };

    // De la más antigua a la más reciente, para que el número de orden siga el tiempo
    for (const o of [...ORDENES].sort((a, b) => b.creada - a.creada)) {
      const estado = o.cerrada !== undefined ? "cerrada" : o.iniciada !== undefined ? "en_proceso" : "pendiente";
      const { rows } = await db.query(
        `INSERT INTO ordenes (titulo, maquina_id, tecnico_id, creada_por, tipo, prioridad, estado,
                              vence_el, creada_en, iniciada_en, cerrada_en, trabajo_realizado)
         VALUES ($1, $2, $3, $4, $5, $6, $7,
                 (now() AT TIME ZONE 'America/Bogota')::date + $8::int,
                 now() - make_interval(days => $9),
                 now() - make_interval(days => $10),
                 now() - make_interval(days => $11),
                 $12)
         RETURNING id`,
        [
          o.titulo, maquina[o.maquina], usuario[o.tecnico], usuario[SUPERVISOR], o.tipo, o.prioridad, estado,
          o.vence, o.creada, o.iniciada ?? null, o.cerrada ?? null, o.trabajo ?? null,
        ]
      );
      if (o.falla) await insertarFalla(maquina[o.maquina], rows[0].id, o.falla, o.creada);
    }

    for (const f of FALLAS_SIN_ORDEN) {
      await insertarFalla(maquina[f.maquina], null, f.descripcion, f.hace);
    }

    return { usuarios: USUARIOS.length, maquinas: MAQUINAS.length, ordenes: ORDENES.length, fallas };
  });
}

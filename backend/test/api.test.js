import assert from "node:assert/strict";
import { after, before, beforeEach, describe, test } from "node:test";
import { cargarEjemplo } from "../src/db/ejemplo.js";
import { hoyEnPlanta } from "../src/validacion.js";
import { crearBaseDePruebas } from "./base.js";
import { encender } from "./cliente.js";

const CLAVE = "clave-de-prueba";
let pool, api, supervisor, ana, luis, anonimo;

const uno = async (sql, valores) => (await pool.query(sql, valores)).rows[0];
const ingresar = async (correo, servidor = api) => {
  const n = servidor.navegador();
  const r = await n.post("/sesion", { correo, clave: CLAVE });
  assert.equal(r.estado, 201);
  return n;
};
const enDias = (n) => {
  const d = new Date(`${hoyEnPlanta()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const ordenNueva = (cambios) => ({
  titulo: "Cambio de correa", maquina_id: 1, tecnico_id: 2, tipo: "preventiva", prioridad: "media", vence_el: enDias(3), ...cambios,
});

before(async () => {
  pool = await crearBaseDePruebas();
  api = await encender({ pool, demo: true });
});

// Cada prueba empieza con los mismos datos, así el orden no importa
beforeEach(async () => {
  await cargarEjemplo(pool, { clave: CLAVE, reiniciar: true });
  await pool.query("TRUNCATE intentos");
  [supervisor, ana, luis] = await Promise.all(
    ["supervisor@demo.local", "tecnico@demo.local", "luis@demo.local"].map((c) => ingresar(c))
  );
  anonimo = api.navegador();
});

after(async () => {
  await api?.apagar();
  await pool?.end();
});

describe("ingreso", () => {
  test("entra con la clave correcta y no expone el hash", async () => {
    const r = await anonimo.post("/sesion", { correo: "  Tecnico@Demo.local ", clave: CLAVE });
    assert.equal(r.estado, 201);
    assert.deepEqual(r.datos, { usuario: { id: 2, nombre: "Ana Molina", correo: "tecnico@demo.local", rol: "tecnico" } });
    assert.match(r.cookieRecibida, /HttpOnly/);
    assert.match(r.cookieRecibida, /SameSite=Lax/);
    assert.doesNotMatch(r.cookieRecibida, /Secure/);
    assert.equal((await anonimo.get("/sesion")).datos.usuario.nombre, "Ana Molina");
  });

  test("responde lo mismo si falla la clave o si el correo no existe", async () => {
    const mala = await anonimo.post("/sesion", { correo: "tecnico@demo.local", clave: "otra" });
    const nadie = await anonimo.post("/sesion", { correo: "nadie@demo.local", clave: "otra" });
    assert.equal(mala.estado, 401);
    assert.equal(nadie.estado, 401);
    assert.deepEqual(mala.datos, nadie.datos);
  });

  test("indica qué campos faltan", async () => {
    const r = await anonimo.post("/sesion", {});
    assert.equal(r.estado, 400);
    assert.deepEqual(r.datos.campos, { correo: "Escribe tu correo.", clave: "Escribe tu contraseña." });
    assert.equal((await anonimo.post("/sesion")).estado, 400);
  });

  test("al salir, la cookie vieja deja de servir", async () => {
    const vieja = ana.verCookie();
    assert.equal((await ana.delete("/sesion")).estado, 204);
    ana.usarCookie(vieja);
    assert.equal((await ana.get("/sesion")).estado, 401);
  });

  test("una sesión vencida o de un usuario desactivado no sirve", async () => {
    await pool.query("UPDATE sesiones SET vence_en = now() - interval '1 second' WHERE usuario_id = 2");
    assert.equal((await ana.get("/ordenes")).estado, 401);
    await pool.query("UPDATE usuarios SET activo = false WHERE id = 3");
    assert.equal((await luis.get("/ordenes")).estado, 401);
    assert.equal((await anonimo.post("/sesion", { correo: "luis@demo.local", clave: CLAVE })).estado, 401);
  });

  test("el token no se guarda tal cual en la base", async () => {
    const token = ana.verCookie().split("=")[1];
    const r = await uno("SELECT count(*)::int AS n FROM sesiones WHERE encode(token_hash, 'escape') LIKE $1", [`%${token}%`]);
    assert.equal(r.n, 0);
  });

  test("bloquea después de 10 intentos fallidos, aunque los atiendan dos copias de la API", async () => {
    const otra = await encender({ pool });
    const entrar = (n, clave) => n.post("/sesion", { correo: "tecnico@demo.local", clave });
    try {
      const [a, b] = [api.navegador(), otra.navegador()];
      for (let i = 0; i < 5; i++) {
        assert.equal((await entrar(a, "mala")).estado, 401);
        assert.equal((await entrar(b, "mala")).estado, 401);
      }
      assert.equal((await entrar(a, CLAVE)).estado, 429);
      assert.equal((await entrar(b, CLAVE)).estado, 429);

      // Pasados los 15 minutos se puede volver a intentar
      await pool.query("UPDATE intentos SET vence_en = now()");
      assert.equal((await entrar(a, CLAVE)).estado, 201);
    } finally {
      await otra.apagar();
    }
  });

  test("ingresar bien no gasta intentos", async () => {
    for (let i = 0; i < 12; i++) await ingresar("tecnico@demo.local");
  });

  test("varios intentos a la vez también cuentan", async () => {
    const intentos = Array.from({ length: 14 }, () =>
      anonimo.post("/sesion", { correo: "tecnico@demo.local", clave: "mala" })
    );
    const estados = (await Promise.all(intentos)).map((r) => r.estado).sort();
    assert.deepEqual(estados, [...Array(10).fill(401), ...Array(4).fill(429)]);
  });

  test("en producción la cookie solo viaja por HTTPS", async () => {
    const otra = await encender({ pool, produccion: true });
    try {
      const r = await otra.navegador().post("/sesion", { correo: "tecnico@demo.local", clave: CLAVE });
      assert.match(r.cookieRecibida, /Secure/);
    } finally {
      await otra.apagar();
    }
  });
});

describe("demo", () => {
  test("permite entrar con cada rol sin contraseña", async () => {
    for (const rol of ["supervisor", "tecnico"]) {
      const r = await api.navegador().post("/sesion/demo", { rol });
      assert.equal(r.estado, 201);
      assert.equal(r.datos.usuario.rol, rol);
    }
    assert.equal((await anonimo.post("/sesion/demo", { rol: "admin" })).estado, 400);
    assert.deepEqual((await anonimo.get("/sesion/demo")).datos, { activa: true });
  });

  test("si no se activa, la ruta no existe", async () => {
    const otra = await encender({ pool });
    try {
      const n = otra.navegador();
      assert.deepEqual((await n.get("/sesion/demo")).datos, { activa: false });
      const r = await n.post("/sesion/demo", { rol: "supervisor" });
      assert.ok([401, 404].includes(r.estado));
      assert.equal(r.cookieRecibida, null);
    } finally {
      await otra.apagar();
    }
  });
});

describe("reinicio diario de la demo", () => {
  const reinicio = { secreto: "secreto-de-prueba", clave: CLAVE };
  const pedir = (servidor, authorization) =>
    fetch(`${servidor.base}/tareas/reiniciar-demo`, { headers: authorization ? { authorization } : {} });
  const probar = async (opciones, accion) => {
    const otra = await encender({ pool, ...opciones });
    try {
      await accion(otra);
    } finally {
      await otra.apagar();
    }
  };

  test("con el secreto devuelve los datos a su estado inicial", () =>
    probar({ demo: true, reinicio }, async (otra) => {
      await supervisor.post("/ordenes", ordenNueva());
      assert.equal((await uno("SELECT count(*)::int AS n FROM ordenes")).n, 23);
      const r = await pedir(otra, "Bearer secreto-de-prueba");
      assert.equal(r.status, 200);
      assert.equal((await r.json()).reiniciada.ordenes, 22);
      assert.equal((await uno("SELECT count(*)::int AS n FROM ordenes")).n, 22);
      await ingresar("tecnico@demo.local"); // la demo sigue sirviendo
    }));

  test("sin el secreto correcto no borra nada", () =>
    probar({ demo: true, reinicio }, async (otra) => {
      await supervisor.post("/ordenes", ordenNueva());
      for (const cabecera of [undefined, "Bearer otro", "secreto-de-prueba", "Bearer undefined"]) {
        assert.equal((await pedir(otra, cabecera)).status, 401);
      }
      assert.equal((await uno("SELECT count(*)::int AS n FROM ordenes")).n, 23);
    }));

  test("no existe si los datos son reales o falta el secreto", async () => {
    const sinSecreto = { secreto: undefined, clave: CLAVE };
    for (const opciones of [{ demo: false, reinicio }, { demo: true, reinicio: sinSecreto }]) {
      await probar(opciones, async (otra) => {
        assert.equal((await pedir(otra, `Bearer ${opciones.reinicio.secreto}`)).status, 401);
        assert.equal((await uno("SELECT count(*)::int AS n FROM ordenes")).n, 22);
        assert.equal((await supervisor.get("/sesion")).estado, 200); // las sesiones siguen abiertas
      });
    }
  });
});

describe("límite de cambios", () => {
  test("en la demo frena a quien escribe sin parar, pero deja leer", async () => {
    await supervisor.patch("/maquinas/1", { estado: "detenida" });
    await pool.query("UPDATE intentos SET cantidad = 100 WHERE clave LIKE 'cambios:%'");
    assert.equal((await supervisor.patch("/maquinas/1", { estado: "operativa" })).estado, 429);
    assert.equal((await supervisor.get("/maquinas")).estado, 200);
  });
});

describe("permisos", () => {
  test("sin sesión todo responde 401", async () => {
    for (const ruta of ["/ordenes", "/ordenes/1", "/maquinas", "/panel", "/tecnicos", "/sesion"]) {
      assert.equal((await anonimo.get(ruta)).estado, 401, ruta);
    }
    assert.equal((await anonimo.post("/ordenes", ordenNueva())).estado, 401);
  });

  test("el técnico no puede crear órdenes, ver el panel ni cambiar máquinas", async () => {
    assert.equal((await ana.post("/ordenes", ordenNueva())).estado, 403);
    assert.equal((await ana.get("/panel")).estado, 403);
    assert.equal((await ana.get("/tecnicos")).estado, 403);
    assert.equal((await ana.patch("/maquinas/1", { estado: "detenida" })).estado, 403);
  });

  test("el supervisor no inicia ni cierra órdenes", async () => {
    const { id } = await uno("SELECT id FROM ordenes WHERE estado = 'pendiente' LIMIT 1");
    assert.equal((await supervisor.post(`/ordenes/${id}/iniciar`)).estado, 403);
    assert.equal((await supervisor.post(`/ordenes/${id}/cerrar`, { trabajo_realizado: "x" })).estado, 403);
  });

  test("el técnico solo ve sus órdenes, aunque use filtros", async () => {
    for (const filtro of ["", "&estado=atrasada", "&buscar=a", "&maquina=2"]) {
      const { datos } = await ana.get(`/ordenes?por_pagina=50${filtro}`);
      assert.ok(datos.total > 0, filtro);
      assert.ok(datos.ordenes.every((o) => o.tecnico_id === 2), filtro);
    }
  });

  test("una orden ajena responde como si no existiera y no cambia", async () => {
    const { id } = await uno("SELECT id FROM ordenes WHERE tecnico_id = 2 AND estado = 'pendiente' LIMIT 1");
    assert.equal((await luis.get(`/ordenes/${id}`)).estado, 404);
    assert.equal((await luis.post(`/ordenes/${id}/iniciar`)).estado, 404);
    assert.equal((await uno("SELECT estado FROM ordenes WHERE id = $1", [id])).estado, "pendiente");
  });
});

describe("lista de órdenes", () => {
  const titulos = async (consulta) => (await supervisor.get(`/ordenes?por_pagina=50&${consulta}`)).datos.ordenes.map((o) => o.titulo);

  test("las páginas cubren todas las órdenes sin repetir", async () => {
    const vistas = [];
    let paginas = 1;
    for (let p = 1; p <= paginas; p++) {
      const { datos } = await supervisor.get(`/ordenes?pagina=${p}&por_pagina=5`);
      assert.equal(datos.total, 22);
      paginas = datos.paginas;
      vistas.push(...datos.ordenes.map((o) => o.id));
    }
    assert.equal(paginas, 5);
    assert.equal(new Set(vistas).size, 22);
    assert.equal(vistas.length, 22);
  });

  test("una página que ya no existe muestra la última", async () => {
    const { datos } = await supervisor.get("/ordenes?pagina=99");
    assert.equal(datos.pagina, 3);
    assert.equal(datos.ordenes.length, 2);
  });

  test("muestra primero las abiertas, por vencimiento", async () => {
    const { ordenes } = (await supervisor.get("/ordenes?por_pagina=50")).datos;
    const abiertas = ordenes.slice(0, 10);
    assert.ok(abiertas.every((o) => o.estado !== "cerrada"));
    assert.ok(ordenes.slice(10).every((o) => o.estado === "cerrada"));
    const fechas = abiertas.map((o) => o.vence_el);
    assert.deepEqual(fechas, [...fechas].sort());
  });

  test("busca sin importar tildes ni mayúsculas, por título, máquina o número", async () => {
    assert.deepEqual(await titulos("buscar=VALVULA"), ["Revisión de válvula de seguridad"]);
    assert.equal((await titulos("buscar=hidraulica")).length, 4);
    assert.equal((await titulos("buscar=ot-22")).length, 1);
  });

  test("los comodines de SQL y las comillas se buscan como texto", async () => {
    assert.deepEqual(await titulos(`buscar=${encodeURIComponent("%")}`), []);
    assert.deepEqual(await titulos("buscar=_"), []);
    assert.deepEqual(await titulos(`buscar=${encodeURIComponent("' OR 1=1 --")}`), []);
  });

  test("filtra por estado", async () => {
    assert.equal((await titulos("estado=atrasada")).length, 3);
    assert.equal((await titulos("estado=cerrada")).length, 12);
    assert.equal((await titulos("estado=en_proceso")).length, 3);
  });

  test("rechaza filtros inválidos", async () => {
    for (const q of ["estado=rara", "pagina=0", "pagina=abc", "por_pagina=1000", "buscar=a&buscar=b", "maquina=-1"]) {
      assert.equal((await supervisor.get(`/ordenes?${q}`)).estado, 400, q);
    }
    for (const id of ["abc", "0", "99999999999"]) assert.equal((await supervisor.get(`/ordenes/${id}`)).estado, 400, id);
    assert.equal((await supervisor.get("/ordenes/9999")).estado, 404);
  });
});

describe("crear órdenes", () => {
  test("el supervisor crea una y el técnico la recibe", async () => {
    const r = await supervisor.post("/ordenes", ordenNueva({ titulo: "  Cambio de correa  " }));
    assert.equal(r.estado, 201);
    assert.equal(r.datos.orden.titulo, "Cambio de correa");
    assert.equal(r.datos.orden.estado, "pendiente");
    assert.equal(r.datos.orden.vence_el, enDias(3));
    assert.equal((await ana.get(`/ordenes/${r.datos.orden.id}`)).estado, 200);
  });

  test("una correctiva registra la falla; una preventiva, no", async () => {
    const fallas = async () => (await uno("SELECT count(*)::int AS n FROM fallas")).n;
    const antes = await fallas();
    await supervisor.post("/ordenes", ordenNueva());
    assert.equal(await fallas(), antes);
    const { datos } = await supervisor.post("/ordenes", ordenNueva({ tipo: "correctiva", descripcion: "Correa rota" }));
    const falla = await uno("SELECT * FROM fallas WHERE orden_id = $1", [datos.orden.id]);
    assert.equal(falla.descripcion, "Correa rota");
    assert.equal(falla.maquina_id, 1);
  });

  test("explica qué dato está mal y no guarda nada", async () => {
    const casos = {
      titulo: ["", "   ", "x".repeat(121), 5],
      tipo: ["urgente"],
      prioridad: ["máxima"],
      vence_el: ["2026-02-30", "mañana", enDias(-1)],
      maquina_id: [999, "abc"],
      tecnico_id: [999, 1], // el 1 es la supervisora
    };
    for (const [campo, valores] of Object.entries(casos)) {
      for (const valor of valores) {
        const r = await supervisor.post("/ordenes", ordenNueva({ [campo]: valor }));
        assert.equal(r.estado, 400, `${campo}=${valor}`);
        assert.deepEqual(Object.keys(r.datos.campos), [campo], `${campo}=${valor}`);
      }
    }
    assert.equal((await uno("SELECT count(*)::int AS n FROM ordenes")).n, 22);
  });

  test("acepta una orden que vence hoy", async () => {
    assert.equal((await supervisor.post("/ordenes", ordenNueva({ vence_el: hoyEnPlanta() }))).estado, 201);
  });
});

describe("avance de una orden", () => {
  test("se inicia, exige describir el trabajo y se cierra", async () => {
    const { id } = await uno("SELECT id FROM ordenes WHERE tecnico_id = 2 AND estado = 'pendiente'");
    assert.equal((await ana.post(`/ordenes/${id}/cerrar`, { trabajo_realizado: "Listo" })).estado, 409);

    const iniciada = await ana.post(`/ordenes/${id}/iniciar`);
    assert.equal(iniciada.datos.orden.estado, "en_proceso");
    assert.equal((await ana.post(`/ordenes/${id}/iniciar`)).estado, 409);

    const vacia = await ana.post(`/ordenes/${id}/cerrar`, { trabajo_realizado: "  " });
    assert.equal(vacia.estado, 400);
    assert.ok(vacia.datos.campos.trabajo_realizado);

    const cerrada = await ana.post(`/ordenes/${id}/cerrar`, { trabajo_realizado: "Se cambió el sello" });
    assert.equal(cerrada.datos.orden.estado, "cerrada");
    assert.equal(cerrada.datos.orden.atrasada, false);
    assert.ok(cerrada.datos.orden.cerrada_en);
  });

  test("si llegan varios clics a la vez, solo uno la inicia", async () => {
    const { id } = await uno("SELECT id FROM ordenes WHERE tecnico_id = 2 AND estado = 'pendiente'");
    const r = await Promise.all(Array.from({ length: 5 }, () => ana.post(`/ordenes/${id}/iniciar`)));
    assert.deepEqual(r.map((x) => x.estado).sort(), [200, 409, 409, 409, 409]);
  });
});

describe("máquinas y panel", () => {
  test("cada máquina cuenta sus órdenes y fallas sin inflarlas", async () => {
    const { maquinas } = (await ana.get("/maquinas")).datos;
    assert.equal(maquinas.length, 8);
    const prensa = maquinas.find((m) => m.codigo === "PH-02");
    assert.equal(prensa.ordenes_abiertas, 1);
    assert.equal(prensa.fallas_30_dias, 5);
  });

  test("el panel resume la planta", async () => {
    const { resumen, atrasadas, fallas_por_maquina } = (await supervisor.get("/panel")).datos;
    assert.deepEqual(resumen, { ordenes_abiertas: 10, ordenes_atrasadas: 3, fallas_30_dias: 14, maquinas_detenidas: 1 });
    assert.deepEqual(atrasadas.map((o) => o.titulo), ["Cambio de filtro de aire", "Fuga de aceite en el cilindro", "Cambio de batería"]);
    assert.equal(fallas_por_maquina[0].nombre, "Prensa hidráulica");
    assert.equal(fallas_por_maquina.reduce((suma, m) => suma + m.fallas, 0), 14);
  });

  test("el supervisor cambia el estado de una máquina y el panel lo refleja", async () => {
    const r = await supervisor.patch("/maquinas/1", { estado: "detenida" });
    assert.equal(r.datos.maquina.estado, "detenida");
    assert.equal((await supervisor.get("/panel")).datos.resumen.maquinas_detenidas, 2);
    assert.equal((await supervisor.patch("/maquinas/1", { estado: "rota" })).estado, 400);
    assert.equal((await supervisor.patch("/maquinas/999", { estado: "detenida" })).estado, 404);
  });
});

describe("errores", () => {
  test("JSON dañado, contenido enorme y rutas inexistentes", async () => {
    assert.equal((await supervisor.post("/ordenes", "{mal")).estado, 400);
    assert.equal((await supervisor.post("/ordenes", { titulo: "x".repeat(30_000) })).estado, 413);
    assert.equal((await supervisor.get("/no-existe")).estado, 404);
  });

  test("un error interno no revela detalles", async (t) => {
    t.mock.method(console, "error", () => {});
    const roto = { query: async () => { throw new Error("secreto: postgres://usuario:clave@host"); } };
    const otra = await encender({ pool: roto });
    try {
      const r = await otra.navegador().get("/salud");
      assert.equal(r.estado, 500);
      assert.doesNotMatch(JSON.stringify(r.datos), /secreto|postgres/);
    } finally {
      await otra.apagar();
    }
  });
});

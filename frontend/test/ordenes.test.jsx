import { screen, waitFor } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { ORDEN, SUPERVISOR, TECNICO, abrir, falla } from "./ayudas";

const lista = (titulo, extra) => ({ ordenes: [{ ...ORDEN, titulo }], total: 1, pagina: 1, paginas: 1, ...extra });

describe("lista de órdenes", () => {
  test("busca una sola vez, al dejar de escribir, y vuelve a la primera página", async () => {
    const { persona, pedidas, direccion } = abrir("/ordenes?pagina=3&estado=pendiente", { usuario: SUPERVISOR });
    await screen.findByText(ORDEN.titulo);
    await persona.type(screen.getByRole("searchbox"), "torno");

    await waitFor(() => expect(direccion()).toBe("/ordenes?estado=pendiente&buscar=torno"));
    const busquedas = pedidas("GET /ordenes").map((p) => p.url.search);
    expect(busquedas).toEqual(["?estado=pendiente&pagina=3", "?buscar=torno&estado=pendiente"]);
  });

  test("limpiar filtros borra también el texto a medio escribir", async () => {
    const { persona, direccion } = abrir("/ordenes?estado=cerrada", { usuario: SUPERVISOR });
    await screen.findByText(ORDEN.titulo);
    await persona.type(screen.getByRole("searchbox"), "tor");
    await persona.click(screen.getByRole("button", { name: "Limpiar filtros" }));

    await new Promise((listo) => setTimeout(listo, 600)); // más que la espera del buscador
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(direccion()).toBe("/ordenes");
  });

  test("una respuesta lenta no reemplaza a la más reciente", async () => {
    let responderLenta;
    const { persona } = abrir("/ordenes", {
      usuario: SUPERVISOR,
      rutas: {
        "GET /ordenes": ({ url }) =>
          url.searchParams.get("estado") === "pendiente"
            ? new Promise((resolver) => (responderLenta = () => resolver(lista("Respuesta vieja"))))
            : lista(url.searchParams.get("estado") ? "Respuesta nueva" : "Inicial"),
      },
    });
    await screen.findByText("Inicial");
    const estado = screen.getByLabelText("Filtrar por estado");
    await persona.selectOptions(estado, "pendiente");
    await persona.selectOptions(estado, "cerrada");
    await screen.findByText("Respuesta nueva");
    responderLenta();
    await new Promise((listo) => setTimeout(listo, 50));
    expect(screen.queryByText("Respuesta vieja")).toBeNull();
  });

  test("cambia de página sin perder los filtros", async () => {
    const { persona, direccion } = abrir("/ordenes?estado=cerrada", {
      usuario: SUPERVISOR,
      rutas: {
        "GET /ordenes": ({ url }) =>
          lista("Una orden", { total: 12, paginas: 2, pagina: Number(url.searchParams.get("pagina") ?? 1) }),
      },
    });
    await persona.click(await screen.findByRole("button", { name: "Siguiente" }));
    await waitFor(() => expect(direccion()).toBe("/ordenes?estado=cerrada&pagina=2"));
    await waitFor(() => expect(screen.getByRole("button", { name: "Siguiente" })).toBeDisabled());
  });

  test("avisa cuando no hay resultados", async () => {
    abrir("/ordenes?buscar=nada", {
      usuario: SUPERVISOR,
      rutas: { "GET /ordenes": { ordenes: [], total: 0, pagina: 1, paginas: 1 } },
    });
    expect(await screen.findByText("Ninguna orden coincide con lo que buscas.")).toBeVisible();
  });
});

describe("detalle de una orden", () => {
  const enProceso = { ...ORDEN, estado: "en_proceso", iniciada_en: "2026-12-02T15:00:00Z" };
  const cerrada = { ...enProceso, estado: "cerrada", cerrada_en: "2026-12-03T15:00:00Z", trabajo_realizado: "Eje calibrado." };

  test("el técnico la inicia y la cierra contando qué hizo", async () => {
    const { persona } = abrir("/ordenes/15", {
      usuario: TECNICO,
      rutas: {
        "GET /ordenes/15": { orden: ORDEN },
        "POST /ordenes/15/iniciar": { orden: enProceso },
        "POST /ordenes/15/cerrar": ({ datos }) =>
          datos.trabajo_realizado
            ? { orden: cerrada }
            : falla(400, "Revisa los datos enviados.", { trabajo_realizado: "Escribe qué trabajo se hizo." }),
      },
    });
    await persona.click(await screen.findByRole("button", { name: "Iniciar trabajo" }));
    const boton = await screen.findByRole("button", { name: "Cerrar orden" });
    await persona.click(boton);
    const trabajo = await screen.findByLabelText("Qué trabajo se hizo");
    await waitFor(() => expect(trabajo).toHaveAccessibleDescription("Escribe qué trabajo se hizo."));

    await persona.type(trabajo, "Eje calibrado.");
    await persona.click(boton);
    expect(await screen.findByText("Orden cerrada. Buen trabajo.")).toHaveFocus();
    expect(screen.getByText("Eje calibrado.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Cerrar orden" })).toBeNull();
  });

  test("si ya la iniciaron en otra pestaña, se muestra como está", async () => {
    let actual = ORDEN;
    const { persona } = abrir("/ordenes/15", {
      usuario: TECNICO,
      rutas: {
        "GET /ordenes/15": () => ({ orden: actual }),
        "POST /ordenes/15/iniciar": () => {
          actual = enProceso;
          return falla(409, "Solo se puede iniciar una orden pendiente.");
        },
      },
    });
    await persona.click(await screen.findByRole("button", { name: "Iniciar trabajo" }));
    expect(await screen.findByRole("button", { name: "Cerrar orden" })).toBeVisible();
    expect(screen.getByText("Solo se puede iniciar una orden pendiente.")).toBeVisible();
  });

  test("el supervisor la ve, pero no registra el avance", async () => {
    abrir("/ordenes/15", { usuario: SUPERVISOR, rutas: { "GET /ordenes/15": { orden: ORDEN } } });
    expect(await screen.findByText(/Ana Molina registra el avance/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Iniciar trabajo" })).toBeNull();
  });

  test("explica cuando no existe o es de otra persona", async () => {
    abrir("/ordenes/99", { usuario: TECNICO, rutas: { "GET /ordenes/99": falla(404, "No encontramos esa orden.") } });
    expect(await screen.findByRole("heading", { name: "No encontramos esa orden" })).toBeVisible();
  });
});

describe("crear una orden", () => {
  test("envía los datos y abre la orden creada", async () => {
    const { persona, pedidas, direccion } = abrir("/ordenes/nueva?maquina=5", {
      usuario: SUPERVISOR,
      rutas: { "POST /ordenes": { orden: ORDEN }, "GET /ordenes/15": { orden: ORDEN } },
    });
    await persona.type(await screen.findByLabelText("Qué hay que hacer"), ORDEN.titulo);
    await persona.selectOptions(screen.getByLabelText("Técnico"), "Ana Molina");
    await persona.click(screen.getByRole("button", { name: "Crear orden" }));

    expect(await screen.findByText(/Orden creada/)).toBeVisible();
    expect(direccion()).toBe("/ordenes/15");
    expect(pedidas("POST /ordenes")[0].datos).toMatchObject({
      titulo: ORDEN.titulo, maquina_id: "5", tecnico_id: "2", tipo: "preventiva", prioridad: "media",
    });
  });

  test("con errores conserva lo escrito y lleva al primer campo por corregir", async () => {
    const { persona, pedidas } = abrir("/ordenes/nueva", {
      usuario: SUPERVISOR,
      rutas: { "POST /ordenes": falla(400, "Revisa los datos enviados.", { maquina_id: "Elige una opción." }) },
    });
    const titulo = await screen.findByLabelText("Qué hay que hacer");
    await persona.type(titulo, "Cambiar filtro");
    await persona.click(screen.getByRole("button", { name: "Crear orden" }));

    await waitFor(() => expect(screen.getByLabelText("Máquina")).toHaveFocus());
    expect(titulo).toHaveValue("Cambiar filtro");
    expect(pedidas("POST /ordenes")[0].datos).not.toHaveProperty("maquina_id");
  });
});

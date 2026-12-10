import { screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { ORDEN, SUPERVISOR, TECNICO, abrir, falla } from "./ayudas";

describe("ingreso", () => {
  test("la demo de técnico abre sus órdenes, sin panel ni botón de crear", async () => {
    const { persona, pedidas } = abrir("/", { rutas: { "POST /sesion/demo": { usuario: TECNICO } } });
    await persona.click(await screen.findByRole("button", { name: /Entrar como técnico/ }));

    expect(await screen.findByRole("heading", { name: "Mis órdenes" })).toBeVisible();
    expect(pedidas("POST /sesion/demo")[0].datos).toEqual({ rol: "tecnico" });
    expect(screen.queryByRole("link", { name: "Panel" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Crear orden" })).toBeNull();
  });

  test("si la demo está apagada no se ofrecen sus botones", async () => {
    abrir("/", { rutas: { "GET /sesion/demo": { activa: false } } });
    await screen.findByRole("button", { name: "Ingresar" });
    expect(screen.queryByRole("button", { name: /Entrar como/ })).toBeNull();
  });

  test("muestra qué corregir y deja volver a intentar", async () => {
    let intentos = 0;
    const { persona } = abrir("/", {
      rutas: {
        "POST /sesion": () =>
          ++intentos === 1
            ? falla(400, "Revisa los datos enviados.", { clave: "Escribe tu contraseña." })
            : falla(401, "El correo o la contraseña no son correctos."),
      },
    });
    await persona.type(await screen.findByLabelText("Correo"), "ana@planta.com");
    await persona.click(screen.getByRole("button", { name: "Ingresar" }));
    expect(await screen.findByLabelText("Contraseña")).toHaveAccessibleDescription("Escribe tu contraseña.");

    await persona.type(screen.getByLabelText("Contraseña"), "mala");
    await persona.click(screen.getByRole("button", { name: "Ingresar" }));
    expect(await screen.findByText("El correo o la contraseña no son correctos.")).toBeVisible();
  });

  test("al ingresar se queda en la dirección que había abierto", async () => {
    const { persona, direccion } = abrir("/ordenes/15", {
      rutas: { "POST /sesion/demo": { usuario: TECNICO }, "GET /ordenes/15": { orden: ORDEN } },
    });
    await persona.click(await screen.findByRole("button", { name: /Entrar como técnico/ }));
    expect(await screen.findByRole("heading", { name: ORDEN.titulo })).toBeVisible();
    expect(direccion()).toBe("/ordenes/15");
  });
});

describe("sesión", () => {
  test.each(["/panel", "/ordenes/nueva"])("un técnico que abre %s va a sus órdenes", async (ruta) => {
    const { direccion } = abrir(ruta, { usuario: TECNICO });
    await screen.findByRole("heading", { name: "Mis órdenes" });
    expect(direccion()).toBe("/ordenes");
  });

  test("si vence mientras se usa, pide ingresar de nuevo", async () => {
    abrir("/ordenes", { usuario: SUPERVISOR, rutas: { "GET /ordenes": falla(401, "Inicia sesión para continuar.") } });
    expect(await screen.findByText(/Tu sesión terminó/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Ingresar" })).toBeVisible();
  });

  test("si no se pudo cerrar, lo dice y no finge haber salido", async () => {
    const { persona } = abrir("/ordenes", { usuario: SUPERVISOR, rutas: { "DELETE /sesion": falla(500, "Falló.") } });
    await persona.click(await screen.findByRole("button", { name: "Salir" }));
    expect(await screen.findByText("No se pudo cerrar la sesión. Falló.")).toBeVisible();
    expect(screen.getByText("Sofía Vargas")).toBeVisible();
  });

  test("sin conexión al abrir, ofrece reintentar", async () => {
    let conectado = false;
    const { persona } = abrir("/ordenes", {
      rutas: {
        "GET /sesion": () => {
          if (!conectado) throw new TypeError("Failed to fetch");
          return { usuario: SUPERVISOR };
        },
      },
    });
    expect(await screen.findByText(/No pudimos conectar/)).toBeVisible();
    conectado = true;
    await persona.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("heading", { name: "Órdenes" })).toBeVisible();
  });
});

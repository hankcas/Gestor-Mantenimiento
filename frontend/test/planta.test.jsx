import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { MAQUINA, ORDEN, SUPERVISOR, TECNICO, abrir, falla } from "./ayudas";

describe("máquinas", () => {
  test("el supervisor cambia el estado", async () => {
    const { persona, pedidas } = abrir("/maquinas", {
      usuario: SUPERVISOR,
      rutas: { "PATCH /maquinas/5": ({ datos }) => ({ maquina: { ...MAQUINA, ...datos } }) },
    });
    const selector = await screen.findByLabelText("Cambiar estado");
    await persona.selectOptions(selector, "Detenida");
    await waitFor(() => expect(selector).toHaveValue("detenida"));
    expect(pedidas("PATCH /maquinas/5")[0].datos).toEqual({ estado: "detenida" });
  });

  test("si no se pudo guardar, conserva el estado anterior y lo explica", async () => {
    const { persona } = abrir("/maquinas", {
      usuario: SUPERVISOR,
      rutas: { "PATCH /maquinas/5": falla(500, "Ocurrió un error en el servidor.") },
    });
    const selector = await screen.findByLabelText("Cambiar estado");
    await persona.selectOptions(selector, "Detenida");
    expect(await screen.findByText("Ocurrió un error en el servidor.")).toBeVisible();
    expect(selector).toHaveValue("operativa");
  });

  test("el técnico las ve sin poder cambiarlas", async () => {
    abrir("/maquinas", { usuario: TECNICO });
    expect(await screen.findByRole("heading", { name: "Torno CNC" })).toBeVisible();
    expect(screen.queryByLabelText("Cambiar estado")).toBeNull();
  });
});

describe("panel", () => {
  const resumen = { ordenes_abiertas: 10, ordenes_atrasadas: 7, fallas_30_dias: 3, maquinas_detenidas: 1 };
  const fallas_por_maquina = [{ id: 5, codigo: "TC-05", nombre: "Torno CNC", fallas: 3 }];

  test("resume la planta y lleva al detalle de cada cifra", async () => {
    abrir("/panel", {
      usuario: SUPERVISOR,
      rutas: { "GET /panel": { resumen, atrasadas: [{ ...ORDEN, atrasada: true }], fallas_por_maquina } },
    });
    expect(await screen.findByRole("link", { name: "7 Órdenes atrasadas" })).toHaveAttribute(
      "href",
      "/ordenes?estado=atrasada"
    );
    expect(screen.getByRole("link", { name: "Ver las 7" })).toBeVisible(); // la lista muestra solo las primeras
    expect(within(screen.getByRole("main")).getByText("Atrasada")).toBeVisible();
  });

  test("sin atrasos ni fallas lo dice, sin gráficas rotas", async () => {
    abrir("/panel", {
      usuario: SUPERVISOR,
      rutas: {
        "GET /panel": {
          resumen: { ordenes_abiertas: 0, ordenes_atrasadas: 0, fallas_30_dias: 0, maquinas_detenidas: 0 },
          atrasadas: [],
          fallas_por_maquina: [{ ...fallas_por_maquina[0], fallas: 0 }],
        },
      },
    });
    expect(await screen.findByText(/Todo está al día/)).toBeVisible();
  });
});

import { beforeEach, describe, expect, test, vi } from "vitest";
import { fecha, fechaEnPlanta, plazo, plural } from "../src/textos";

describe("fechas de la planta", () => {
  // En Colombia son las 11 de la noche del 9, pero en hora universal ya es 10
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-12-10T04:00:00Z") });
  });

  test("usan el día de Colombia, no el del computador", () => {
    expect(fechaEnPlanta()).toBe("2026-12-09");
    expect(fechaEnPlanta(7)).toBe("2026-12-16");
  });

  test.each([
    ["2026-12-07", "venció hace 2 días"],
    ["2026-12-08", "venció ayer"],
    ["2026-12-09", "vence hoy"],
    ["2026-12-10", "vence mañana"],
    ["2027-01-01", "vence en 23 días"],
  ])("%s: %s", (dia, texto) => {
    expect(plazo(dia)).toBe(texto);
  });

  test("una fecha se muestra en el mismo día en que vence", () => {
    expect(fecha("2026-12-07")).toMatch(/^7 dic\.? 2026$/);
  });
});

test("plural", () => {
  expect(plural(1, "orden", "órdenes")).toBe("1 orden");
  expect(plural(0, "orden", "órdenes")).toBe("0 órdenes");
});

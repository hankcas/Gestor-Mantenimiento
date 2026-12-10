import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router";
import { vi } from "vitest";
import App from "../src/App";
import ProveedorSesion from "../src/sesion/ProveedorSesion";

export const SUPERVISOR = { id: 1, nombre: "Sofía Vargas", correo: "supervisor@demo.local", rol: "supervisor" };
export const TECNICO = { id: 2, nombre: "Ana Molina", correo: "tecnico@demo.local", rol: "tecnico" };

export const ORDEN = {
  id: 15, titulo: "Calibración del eje Z", descripcion: "", tipo: "preventiva", prioridad: "media",
  estado: "pendiente", atrasada: false, vence_el: "2099-01-10", creada_en: "2026-12-01T15:00:00Z",
  iniciada_en: null, cerrada_en: null, trabajo_realizado: null,
  maquina_id: 5, maquina_codigo: "TC-05", maquina_nombre: "Torno CNC", tecnico_id: 2, tecnico_nombre: "Ana Molina",
};

export const MAQUINA = {
  id: 5, codigo: "TC-05", nombre: "Torno CNC", ubicacion: "Taller", estado: "operativa",
  ordenes_abiertas: 2, fallas_30_dias: 1,
};

/** Respuesta con error de la API falsa */
export const falla = (estado, error, campos) => ({ estado, cuerpo: { error, campos } });

/**
 * Abre la aplicación completa contra una API falsa.
 * rutas: { "GET /ordenes": respuesta o función que recibe { url, datos } }
 */
export function abrir(direccion, { usuario = null, rutas = {} } = {}) {
  const peticiones = [];
  const api = {
    "GET /sesion": usuario ? { usuario } : falla(401, "Inicia sesión para continuar."),
    "GET /sesion/demo": { activa: true },
    "GET /maquinas": { maquinas: [MAQUINA] },
    "GET /tecnicos": { tecnicos: [{ id: 2, nombre: "Ana Molina" }] },
    "GET /ordenes": { ordenes: [ORDEN], total: 1, pagina: 1, paginas: 1 },
    ...rutas,
  };

  vi.stubGlobal("fetch", async (ruta, { method = "GET", body } = {}) => {
    const url = new URL(ruta, "http://localhost");
    const datos = body && JSON.parse(body);
    const nombre = `${method} ${url.pathname.replace("/api", "")}`;
    peticiones.push({ nombre, url, datos });
    const respuesta = typeof api[nombre] === "function" ? await api[nombre]({ url, datos }) : api[nombre];
    if (!respuesta) throw new Error(`La prueba no define ${nombre}`);
    const { estado = 200, cuerpo = respuesta } = respuesta.cuerpo ? respuesta : {};
    return Response.json(cuerpo, { status: estado });
  });

  let ubicacion;
  function Espia() {
    ubicacion = useLocation();
    return null;
  }
  render(
    <MemoryRouter initialEntries={[direccion]}>
      <ProveedorSesion>
        <App />
      </ProveedorSesion>
      <Espia />
    </MemoryRouter>
  );

  return {
    persona: userEvent.setup(),
    pedidas: (nombre) => peticiones.filter((p) => p.nombre === nombre),
    direccion: () => ubicacion.pathname + ubicacion.search,
  };
}

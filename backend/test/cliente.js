import { once } from "node:events";
import { crearApp } from "../src/app.js";

/** Enciende la API en un puerto libre y devuelve cómo hablarle. */
export async function encender(opciones) {
  const servidor = crearApp(opciones).listen(0, "127.0.0.1");
  await once(servidor, "listening");
  const base = `http://127.0.0.1:${servidor.address().port}/api`;

  /** Simula un navegador: guarda la cookie de sesión y la reenvía. */
  function navegador() {
    let cookie = "";
    const pedir = async (metodo, ruta, cuerpo) => {
      const res = await fetch(base + ruta, {
        method: metodo,
        headers: { ...(cookie && { cookie }), ...(cuerpo !== undefined && { "content-type": "application/json" }) },
        body: cuerpo === undefined ? undefined : typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
      });
      const recibida = res.headers.get("set-cookie");
      if (recibida) cookie = recibida.split(";")[0];
      const texto = await res.text();
      return { estado: res.status, datos: texto ? JSON.parse(texto) : null, cabeceras: res.headers, cookieRecibida: recibida };
    };
    return {
      get: (ruta) => pedir("GET", ruta),
      post: (ruta, cuerpo) => pedir("POST", ruta, cuerpo),
      patch: (ruta, cuerpo) => pedir("PATCH", ruta, cuerpo),
      delete: (ruta) => pedir("DELETE", ruta),
      usarCookie: (valor) => (cookie = valor),
      verCookie: () => cookie,
    };
  }

  return {
    base,
    navegador,
    apagar: () => new Promise((listo) => { servidor.close(listo); servidor.closeAllConnections(); }),
  };
}

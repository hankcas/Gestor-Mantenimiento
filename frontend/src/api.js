/** Error con un mensaje que se puede mostrar. campos dice qué corregir en un formulario. */
export class ErrorApi extends Error {
  constructor(estado, mensaje, campos = {}) {
    super(mensaje);
    this.estado = estado;
    this.campos = campos;
  }
}

export const SESION_TERMINADA = "sesion-terminada";

const SIN_CONEXION = "No pudimos conectar con el servidor. Revisa tu conexión e intenta de nuevo.";

/** Llama a la API y devuelve su respuesta, o lanza un ErrorApi. */
export async function pedir(ruta, { metodo = "GET", datos, signal } = {}) {
  let respuesta;
  try {
    respuesta = await fetch(`/api${ruta}`, {
      method: metodo,
      signal,
      headers: datos && { "Content-Type": "application/json" },
      body: datos && JSON.stringify(datos),
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new ErrorApi(0, SIN_CONEXION);
  }

  if (respuesta.status === 204) return null;
  // Si quien responde no es la API (por ejemplo, un proxy con la API apagada) no llega JSON
  const cuerpo = await respuesta.json().catch(() => null);
  if (respuesta.ok && cuerpo) return cuerpo;

  // La sesión venció mientras se usaba la aplicación
  if (respuesta.status === 401 && !ruta.startsWith("/sesion")) {
    window.dispatchEvent(new Event(SESION_TERMINADA));
  }
  throw new ErrorApi(respuesta.status, cuerpo?.error ?? SIN_CONEXION, cuerpo?.campos);
}

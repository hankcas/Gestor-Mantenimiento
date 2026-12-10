import { ZodError } from "zod";

/** Error previsto, con un mensaje que se le puede mostrar a la persona. */
export class ErrorHttp extends Error {
  constructor(estado, mensaje, campos) {
    super(mensaje);
    this.estado = estado;
    this.campos = campos;
  }
}

export function rutaNoEncontrada(req, res, next) {
  next(new ErrorHttp(404, "Esta ruta no existe."));
}

// Express reconoce un manejador de errores por sus cuatro parámetros
// eslint-disable-next-line no-unused-vars
export function manejarErrores(error, req, res, next) {
  if (error instanceof ZodError) {
    const campos = {};
    for (const { path, message } of error.issues) campos[path.join(".")] ??= message;
    return res.status(400).json({ error: "Revisa los datos enviados.", campos });
  }
  if (error instanceof ErrorHttp) {
    return res.status(error.estado).json({ error: error.message, campos: error.campos });
  }
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ error: "El contenido enviado no es JSON válido." });
  }
  if (error.type === "entity.too.large") {
    return res.status(413).json({ error: "El contenido enviado es demasiado grande." });
  }

  // Lo inesperado se registra en el servidor, pero no se le cuenta al cliente
  console.error(error);
  res.status(500).json({ error: "Ocurrió un error en el servidor. Intenta de nuevo." });
}

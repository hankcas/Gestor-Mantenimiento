import { rateLimit } from "express-rate-limit";
import { ErrorHttp } from "./errores.js";

const VENTANA_MS = 15 * 60 * 1000;

/** Guarda los contadores de express-rate-limit en PostgreSQL. */
class ContadorEnBase {
  localKeys = false; // todas las copias de la API comparten la cuenta

  constructor(pool, nombre) {
    this.pool = pool;
    this.prefix = `${nombre}:`;
  }

  async increment(clave) {
    await this.pool.query("DELETE FROM intentos WHERE vence_en <= now()");
    // Sumar y leer en una sola instrucción: dos intentos a la vez nunca cuentan como uno
    const { rows } = await this.pool.query(
      `INSERT INTO intentos AS i (clave, cantidad, vence_en)
       VALUES ($1, 1, now() + make_interval(secs => $2))
       ON CONFLICT (clave) DO UPDATE SET cantidad = i.cantidad + 1
       RETURNING cantidad, vence_en`,
      [this.prefix + clave, VENTANA_MS / 1000]
    );
    return { totalHits: rows[0].cantidad, resetTime: rows[0].vence_en };
  }

  async decrement(clave) {
    await this.pool.query("UPDATE intentos SET cantidad = cantidad - 1 WHERE clave = $1 AND cantidad > 0", [
      this.prefix + clave,
    ]);
  }

  async resetKey(clave) {
    await this.pool.query("DELETE FROM intentos WHERE clave = $1", [this.prefix + clave]);
  }
}

/**
 * Permite cierta cantidad de peticiones por IP cada 15 minutos. Con
 * middleware.descontar(req) una petición deja de contar, por ejemplo un ingreso correcto.
 */
export function limitar(pool, nombre, cantidad, opciones) {
  const contador = new ContadorEnBase(pool, nombre);
  const middleware = rateLimit({
    windowMs: VENTANA_MS,
    limit: cantidad,
    store: contador,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res, next) => next(new ErrorHttp(429, "Demasiados intentos. Espera unos minutos.")),
    ...opciones,
  });
  middleware.descontar = (req) => contador.decrement(req.rateLimit.key);
  return middleware;
}

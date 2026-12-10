import { createHash, randomBytes } from "node:crypto";
import { ErrorHttp } from "./errores.js";

export const COOKIE = "sesion";
const DURACION_HORAS = 8; // un turno de trabajo

const hash = (token) => createHash("sha256").update(token).digest();

export const opcionesCookie = (produccion) => ({
  httpOnly: true, // el JavaScript de la página no puede leerla
  sameSite: "lax", // otros sitios no pueden usarla para enviar cambios
  secure: produccion, // en producción solo viaja por HTTPS
  path: "/api",
});

/** Abre una sesión y devuelve el token que va en la cookie. */
export async function abrirSesion(pool, usuarioId) {
  const token = randomBytes(32).toString("base64url");
  await pool.query("DELETE FROM sesiones WHERE vence_en <= now()");
  await pool.query(
    "INSERT INTO sesiones (token_hash, usuario_id, vence_en) VALUES ($1, $2, now() + make_interval(hours => $3))",
    [hash(token), usuarioId, DURACION_HORAS]
  );
  return token;
}

export async function cerrarSesion(pool, token) {
  if (token) await pool.query("DELETE FROM sesiones WHERE token_hash = $1", [hash(token)]);
}

/** Deja en req.usuario a quien tiene la sesión abierta, o responde 401. */
export function exigirSesion(pool) {
  return async (req, res, next) => {
    const token = req.cookies[COOKIE];
    if (typeof token === "string" && token) {
      const { rows } = await pool.query(
        `SELECT u.id, u.nombre, u.correo, u.rol
         FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id
         WHERE s.token_hash = $1 AND s.vence_en > now() AND u.activo`,
        [hash(token)]
      );
      if (rows[0]) {
        req.usuario = rows[0];
        return next();
      }
    }
    throw new ErrorHttp(401, "Inicia sesión para continuar.");
  };
}

/** Solo deja pasar a quien tenga el rol indicado. Va después de exigirSesion. */
export function exigirRol(rol) {
  return (req, res, next) => {
    if (req.usuario.rol !== rol) throw new ErrorHttp(403, "Tu rol no tiene permiso para hacer esto.");
    next();
  };
}

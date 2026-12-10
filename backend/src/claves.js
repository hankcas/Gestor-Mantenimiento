import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derivar = promisify(scrypt);
const LARGO = 64;

/** Convierte una contraseña en "sal:hash". La contraseña original nunca se guarda. */
export async function cifrarClave(clave) {
  const sal = randomBytes(16);
  const hash = await derivar(clave, sal, LARGO);
  return `${sal.toString("hex")}:${hash.toString("hex")}`;
}

export async function verificarClave(clave, guardada) {
  const [sal, hash] = guardada.split(":").map((parte) => Buffer.from(parte, "hex"));
  return timingSafeEqual(hash, await derivar(clave, sal, LARGO));
}

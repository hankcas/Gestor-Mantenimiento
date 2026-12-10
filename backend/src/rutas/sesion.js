import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { cifrarClave, verificarClave } from "../claves.js";
import { ErrorHttp } from "../errores.js";
import { limitar } from "../limites.js";
import { COOKIE, abrirSesion, cerrarSesion, exigirSesion, opcionesCookie } from "../sesiones.js";

const Ingreso = z.object({
  correo: z.string("Escribe tu correo.").trim().toLowerCase().min(1, "Escribe tu correo.").max(200),
  clave: z.string("Escribe tu contraseña.").min(1, "Escribe tu contraseña.").max(200),
});

const IngresoDemo = z.object({
  rol: z.enum(["supervisor", "tecnico"], "El rol debe ser supervisor o tecnico."),
});

export function rutasSesion({ pool, produccion, demo }) {
  const rutas = Router();
  const cookie = opcionesCookie(produccion);

  // Si el correo no existe se compara contra este hash, para que la respuesta
  // tarde lo mismo y no revele qué correos están registrados
  const hashDeRelleno = cifrarClave(randomUUID());

  const responderConSesion = async (res, { id, nombre, correo, rol }) => {
    res.cookie(COOKIE, await abrirSesion(pool, id), cookie);
    res.status(201).json({ usuario: { id, nombre, correo, rol } });
  };

  const limiteIngreso = limitar(pool, "ingreso", 10);
  rutas.post("/", limiteIngreso, async (req, res) => {
    const { correo, clave } = Ingreso.parse(req.body ?? {});
    const { rows } = await pool.query("SELECT * FROM usuarios WHERE correo = $1 AND activo", [correo]);
    const usuario = rows[0];
    const coincide = await verificarClave(clave, usuario?.clave_hash ?? (await hashDeRelleno));
    if (!usuario || !coincide) throw new ErrorHttp(401, "El correo o la contraseña no son correctos.");
    await limiteIngreso.descontar(req); // solo cuentan los intentos fallidos
    await responderConSesion(res, usuario);
  });

  // La página pregunta si la demo está activa para mostrar o no sus botones
  rutas.get("/demo", (req, res) => res.json({ activa: demo }));

  // Entrar a la demo sin contraseña. Solo existe si se activa a propósito.
  if (demo) {
    rutas.post("/demo", limitar(pool, "demo", 60), async (req, res) => {
      const { rol } = IngresoDemo.parse(req.body ?? {});
      const { rows } = await pool.query("SELECT * FROM usuarios WHERE correo = $1 AND activo", [`${rol}@demo.local`]);
      if (!rows[0]) throw new ErrorHttp(503, "La demo no está disponible en este momento.");
      await responderConSesion(res, rows[0]);
    });
  }

  rutas.get("/", exigirSesion(pool), (req, res) => res.json({ usuario: req.usuario }));

  rutas.delete("/", async (req, res) => {
    await cerrarSesion(pool, req.cookies[COOKIE]);
    res.clearCookie(COOKIE, cookie).status(204).end();
  });

  return rutas;
}

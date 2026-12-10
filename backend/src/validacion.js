import { z } from "zod";

// Mensajes en español para las reglas que no definen el suyo
z.config(z.locales.es());

const MAXIMO_INTEGER = 2_147_483_647; // tope del tipo integer de PostgreSQL

export const Id = z.coerce
  .number("Elige una opción.")
  .int("El identificador no es válido.")
  .positive("El identificador no es válido.")
  .max(MAXIMO_INTEGER, "El identificador no es válido.");

const formato = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" });

/** Fecha de hoy en la planta como AAAA-MM-DD, sin depender de la zona horaria del servidor. */
export const hoyEnPlanta = () => formato.format(new Date());

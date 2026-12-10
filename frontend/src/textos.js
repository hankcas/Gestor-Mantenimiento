export const ESTADO_ORDEN = { pendiente: "Pendiente", en_proceso: "En proceso", cerrada: "Cerrada", atrasada: "Atrasada" };
export const ESTADO_MAQUINA = { operativa: "Operativa", en_mantenimiento: "En mantenimiento", detenida: "Detenida" };
export const TIPO = { preventiva: "Preventiva", correctiva: "Correctiva" };
export const PRIORIDAD = { baja: "Baja", media: "Media", alta: "Alta" };

/** plural(1, "orden", "órdenes") → "1 orden" */
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

const ZONA = "America/Bogota"; // la hora de la planta, sin importar desde dónde se abra la página
const DIA = 24 * 60 * 60 * 1000;
const formatoIso = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA });
const formatoFecha = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const formatoMomento = new Intl.DateTimeFormat("es-CO", {
  day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: ZONA,
});

/** Fecha en la planta como AAAA-MM-DD, dentro de los días indicados. */
export const fechaEnPlanta = (dentroDe = 0) => formatoIso.format(new Date(Date.now() + dentroDe * DIA));

/** "2026-12-07" → "7 dic 2026" */
export const fecha = (iso) => formatoFecha.format(new Date(iso)).replaceAll(" de ", " ");

/** Día y hora de algo que ya pasó */
export const momento = (instante) => formatoMomento.format(new Date(instante)).replaceAll(" de ", " ");

/** Cuánto falta para el vencimiento, o hace cuánto pasó. */
export function plazo(venceEl) {
  const dias = Math.round((new Date(venceEl) - new Date(fechaEnPlanta())) / DIA);
  if (dias === 0) return "vence hoy";
  if (dias === 1) return "vence mañana";
  if (dias === -1) return "venció ayer";
  return dias > 0 ? `vence en ${dias} días` : `venció hace ${-dias} días`;
}

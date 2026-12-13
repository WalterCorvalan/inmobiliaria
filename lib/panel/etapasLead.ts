// Etapas de venta del rubro inmobiliario (7/12/2026, idea tomada de otros CRM del rubro): Nuevo → Contactado → Visita →
// Negociación → Reservado → Cerrado, y Descartado aparte. Una sola lista para el tablero, la ficha del lead y los filtros.
//
// Se guardan en la columna `estado_lead` de las 5 tablas de leads. Los valores viejos siguen sirviendo:
// - "asignado" y "calificando" (los ponen la ronda y el bot) se muestran como Contactado.
// - "convertido" es Cerrado y "perdido" es Descartado (los usan los avisos, la base y los reportes: no se renombran).
// Visita, negociación y reservado son nuevos (migraciones/sql_015_etapas_venta.sql).

export const ETAPAS_VENTA = ["nuevo", "asignado", "visita", "negociacion", "reservado", "convertido"] as const;
export type EtapaVenta = (typeof ETAPAS_VENTA)[number] | "perdido";

export interface InfoEtapa { valor: EtapaVenta; etiqueta: string; plural: string; punto: string; borde: string; pastilla: string }

export const INFO_ETAPA: Record<EtapaVenta, InfoEtapa> = {
  nuevo: { valor: "nuevo", etiqueta: "Nuevo", plural: "Nuevos", punto: "bg-sky-500", borde: "border-t-sky-400", pastilla: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:border-sky-500/20" },
  asignado: { valor: "asignado", etiqueta: "Contactado", plural: "Contactados", punto: "bg-indigo-500", borde: "border-t-indigo-400", pastilla: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:border-indigo-500/20" },
  visita: { valor: "visita", etiqueta: "Visita", plural: "Visita", punto: "bg-violet-500", borde: "border-t-violet-400", pastilla: "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:border-violet-500/20" },
  negociacion: { valor: "negociacion", etiqueta: "Negociación", plural: "Negociación", punto: "bg-amber-500", borde: "border-t-amber-400", pastilla: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20" },
  reservado: { valor: "reservado", etiqueta: "Reservado", plural: "Reservados", punto: "bg-orange-500", borde: "border-t-orange-400", pastilla: "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/10 dark:text-orange-300 dark:border-orange-500/20" },
  convertido: { valor: "convertido", etiqueta: "Cerrado", plural: "Cerrados", punto: "bg-emerald-500", borde: "border-t-emerald-500", pastilla: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20" },
  perdido: { valor: "perdido", etiqueta: "Descartado", plural: "Descartados", punto: "bg-rose-500", borde: "border-t-rose-400", pastilla: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/20" },
};

/** Todas las columnas del tablero, en orden, con Descartado al final. */
export const COLUMNAS_TABLERO: InfoEtapa[] = [...ETAPAS_VENTA.map((e) => INFO_ETAPA[e]), INFO_ETAPA.perdido];

/** La etapa que corresponde a un estado guardado (los viejos y los vacíos incluidos). */
export function etapaDe(estado: string | null | undefined): EtapaVenta {
  if (!estado) return "nuevo";
  if (estado === "calificando") return "asignado";
  return estado in INFO_ETAPA ? (estado as EtapaVenta) : "nuevo";
}

export const etiquetaEtapa = (estado: string | null | undefined) => INFO_ETAPA[etapaDe(estado)].etiqueta;

/** Lugar de la etapa en el camino (Descartado = -1). */
export function indiceEtapa(estado: string | null | undefined): number {
  const e = etapaDe(estado);
  return e === "perdido" ? -1 : ETAPAS_VENTA.indexOf(e);
}

/** Cerrado o descartado: ya no se trabaja. */
export const etapaFinal = (estado: string | null | undefined) => {
  const e = etapaDe(estado);
  return e === "convertido" || e === "perdido";
};

/** Estados que el bot y la ronda pueden pisar solos. Más adelante (visita, negociación, reservado, cerrado, descartado) solo los cambia una persona. */
export const ESTADOS_QUE_PISA_EL_SISTEMA = ["nuevo", "asignado", "calificando"] as const;

/** Texto del historial al cambiar de etapa: "Pasó de Contactado a Visita". */
export function textoCambioEtapa(antes: string | null | undefined, despues: string, desde?: string): string {
  return `Pasó de ${etiquetaEtapa(antes)} a ${etiquetaEtapa(despues)}${desde ? ` (${desde})` : ""}`;
}

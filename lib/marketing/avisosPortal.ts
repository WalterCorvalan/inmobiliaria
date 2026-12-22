// Rendimiento de cada aviso en cada portal (22/12/2026, traído de la otra versión de estas funciones): vistas, consultas,
// costo por consulta y qué le pasa a un aviso que no rinde. Los números los carga el asesor en la ficha de la propiedad.
// Funciones puras con test.

export interface MetricasAviso { visitas: number; preguntas: number; contactos: number; dias: number }
export type AlertaAviso = "sin_visitas" | "mirado_sin_consultas" | "rinde_bien" | null;
export const ALERTA_AVISO_LABEL: Record<Exclude<AlertaAviso, null>, string> = {
  sin_visitas: "Casi nadie lo ve: mejorá la foto de portada o el título",
  mirado_sin_consultas: "Lo miran pero no consultan: revisá el precio",
  rinde_bien: "Rinde bien",
};

/** Consultas (preguntas + contactos) cada 100 visitas. */
export function tasaConsulta(m: Pick<MetricasAviso, "visitas" | "preguntas" | "contactos">): number {
  return m.visitas > 0 ? Math.round(((m.preguntas + m.contactos) / m.visitas) * 1000) / 10 : 0;
}

/**
 * Qué le pasa a un aviso (después de 7 días publicado, antes no se juzga):
 *  - menos de 15 visitas por día en promedio de una semana: casi nadie lo ve;
 *  - muchas visitas (150 o más) y menos de 0,8 consultas cada 100: el precio está alto para lo que muestran;
 *  - 2 o más consultas cada 100 visitas: rinde bien.
 * (En los portales de propiedades consulta 1 de cada 100 que miran, menos que en autos: por eso los cortes son más bajos.)
 */
export function alertaAviso(m: MetricasAviso): AlertaAviso {
  if (m.dias < 7) return null;
  if (m.visitas / m.dias < 15 / 7) return "sin_visitas";
  const tasa = tasaConsulta(m);
  if (m.visitas >= 150 && tasa < 0.8) return "mirado_sin_consultas";
  if (tasa >= 2) return "rinde_bien";
  return null;
}

export const PORTALES = ["zonaprop", "argenprop", "mercadolibre", "properati", "instagram", "facebook", "web", "otro"] as const;
export type Portal = (typeof PORTALES)[number];
export const PORTAL_LABEL: Record<Portal, string> = {
  zonaprop: "Zonaprop", argenprop: "Argenprop", mercadolibre: "Mercado Libre", properati: "Properati", instagram: "Instagram", facebook: "Facebook", web: "Tu web", otro: "Otro",
};

/** Costo por consulta de un portal en el mes: lo que se paga dividido las consultas (null si no trajo ninguna). */
export function costoPorConsulta(gasto: number, consultas: number): number | null {
  return consultas > 0 && gasto > 0 ? Math.round(gasto / consultas) : null;
}

/** Días desde que se publicó (0 si es de hoy o la fecha no sirve). */
export function diasPublicado(iso: string, hoy = new Date()): number {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? 0 : Math.max(0, Math.floor((hoy.getTime() - t) / 86_400_000));
}

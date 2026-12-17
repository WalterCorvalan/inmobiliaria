// Marketing (13/12/2026; en Automotora vino del CRM de Pfaffen, acá llevado a una inmobiliaria): el embudo
// de las charlas a las operaciones cerradas, de qué portal o red vienen los leads y cómo rinde cada aviso (Zonaprop, Argenprop, Mercado Libre, redes).
// Funciones puras con test; la pantalla es app/panel/marketing.

export interface PasoEmbudo { clave: string; texto: string; cantidad: number; /** % sobre el paso anterior. */ conversion: number | null }

export function embudo(pasos: { clave: string; texto: string; cantidad: number }[]): PasoEmbudo[] {
  return pasos.map((p, i) => {
    const anterior = i > 0 ? pasos[i - 1].cantidad : null;
    return { ...p, conversion: anterior ? Math.round((p.cantidad / anterior) * 1000) / 10 : null };
  });
}

/** Leads por canal de entrada, de mayor a menor, con su porcentaje. */
export function porCanal(canales: string[]): { canal: string; cantidad: number; pct: number }[] {
  const m = new Map<string, number>();
  for (const c of canales) m.set(c, (m.get(c) ?? 0) + 1);
  const total = canales.length || 1;
  return [...m.entries()].map(([canal, cantidad]) => ({ canal, cantidad, pct: Math.round((cantidad / total) * 1000) / 10 })).sort((a, b) => b.cantidad - a.cantidad);
}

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

/** Ranking de propiedades por consultas que trajeron (para "Las más consultadas"). */
export function masConsultadas<T extends { id: string }>(lista: T[], consultas: Record<string, number>, n = 5): (T & { consultas: number })[] {
  return lista.map((a) => ({ ...a, consultas: consultas[a.id] ?? 0 })).filter((a) => a.consultas > 0).sort((a, b) => b.consultas - a.consultas).slice(0, n);
}

export const PORTALES = ["zonaprop", "argenprop", "mercadolibre", "properati", "instagram", "facebook", "web", "otro"] as const;
export type Portal = (typeof PORTALES)[number];
export const PORTAL_LABEL: Record<Portal, string> = {
  zonaprop: "Zonaprop", argenprop: "Argenprop", mercadolibre: "Mercado Libre", properati: "Properati", instagram: "Instagram", facebook: "Facebook", web: "Tu web", otro: "Otro",
};

/** Costo por lead de cada portal: lo que se pagó en el período dividido los leads que trajo (null si no trajo ninguno). */
export function costoPorLead(gasto: number, leads: number): number | null {
  return leads > 0 && gasto > 0 ? Math.round(gasto / leads) : null;
}

/** De qué portal viene un lead según su origen ("Zonaprop", "MercadoLibre", "WhatsApp"...). */
export function portalDeOrigen(origen: string | null | undefined): string {
  const o = (origen ?? "").toLowerCase().replace(/\s+/g, "");
  if (o.includes("zonaprop")) return "Zonaprop";
  if (o.includes("argenprop")) return "Argenprop";
  if (o.includes("mercadolibre") || o === "ml") return "Mercado Libre";
  if (o.includes("properati")) return "Properati";
  if (o.includes("instagram")) return "Instagram";
  if (o.includes("facebook") || o.includes("messenger")) return "Facebook";
  if (o.includes("web") || o.includes("google")) return "Web";
  if (o.includes("whatsapp")) return "WhatsApp directo";
  if (o.includes("oficina") || o.includes("llamada")) return "Oficina o llamada";
  return "Otro";
}

// Recontactos y dormidos (28/12/2026, traído de Pfaffen y adaptado a la inmobiliaria): gente que consultó, no cerró y hace
// semanas que no habla con nadie. La lista sale de los leads de los 5 canales; "ya le escribí" se anota como un evento del
// lead (eventos_lead, tipo "recontacto"), así no hace falta una tabla nueva y queda en el historial del lead.
import type { CanalLead } from "./inicio";

export interface LeadBasico {
  id: string;
  canal: CanalLead;
  nombre: string;
  telefono: string | null;
  vendedor_id: string | null;
  calificacion: string | null;
  estado_lead: string | null;
  last_message_at: string | null;
  created_at: string;
  es_basura?: boolean | null;
}

/** Columna de eventos_lead / tareas_lead que apunta a cada canal. */
export const COLUMNA_LEAD: Record<CanalLead, string> = {
  whatsapp: "whatsapp_conversacion_id", instagram: "instagram_conversacion_id", messenger: "messenger_conversacion_id", rodi: "rodi_conversacion_id", manual: "leads_manuales_id",
};

/** Nombre de cada canal para mostrar. */
export const CANAL_TEXTO: Record<CanalLead, string> = { whatsapp: "WhatsApp", instagram: "Instagram", messenger: "Messenger", rodi: "Chat de la web", manual: "Oficina" };

export const TIPO_EVENTO_RECONTACTO = "recontacto";
/** Después de un recontacto, el lead no vuelve a la lista por estos días. */
export const DIAS_DESCANSO = 14;
export const OPCIONES_DIAS = [15, 30, 60, 90] as const;

const CERRADOS = new Set(["convertido", "perdido"]);
export const claveLead = (canal: string, id: string) => `${canal}:${id}`;

export function diasDesde(fecha: string | null | undefined, ahora: Date = new Date()): number {
  if (!fecha) return 0;
  return Math.max(0, Math.floor((ahora.getTime() - new Date(fecha).getTime()) / 86_400_000));
}

/** De un evento de eventos_lead, la clave del lead al que pertenece. */
export function claveDeEvento(e: Record<string, unknown>): string | null {
  for (const [canal, col] of Object.entries(COLUMNA_LEAD)) if (typeof e[col] === "string") return claveLead(canal, e[col] as string);
  return null;
}

export interface LeadDormido extends LeadBasico { dias: number; ultimoRecontacto: string | null }

/**
 * Leads abiertos sin movimiento hace `dias` o más, que nadie recontactó en los últimos DIAS_DESCANSO días.
 * Primero los calientes, después los que más tiempo llevan quietos.
 */
export function leadsDormidos(leads: LeadBasico[], recontactos: { clave: string; fecha: string }[], opts: { dias: number; ahora?: Date }): LeadDormido[] {
  const ahora = opts.ahora ?? new Date();
  const ultimo = new Map<string, string>();
  for (const r of recontactos) if (!ultimo.has(r.clave) || ultimo.get(r.clave)! < r.fecha) ultimo.set(r.clave, r.fecha);
  const PESO: Record<string, number> = { caliente: 3, tibio: 2, frio: 1 };
  return leads
    .filter((l) => !l.es_basura && !CERRADOS.has(l.estado_lead || "nuevo"))
    .map((l) => ({ ...l, dias: diasDesde(l.last_message_at || l.created_at, ahora), ultimoRecontacto: ultimo.get(claveLead(l.canal, l.id)) ?? null }))
    .filter((l) => l.dias >= opts.dias && (!l.ultimoRecontacto || diasDesde(l.ultimoRecontacto, ahora) >= DIAS_DESCANSO))
    .sort((a, b) => (PESO[b.calificacion || ""] ?? 0) - (PESO[a.calificacion || ""] ?? 0) || b.dias - a.dias);
}

/** Mensaje sugerido para volver a escribirle (se puede cambiar antes de mandar). */
export function mensajeRecontacto(nombre: string, inmobiliaria: string, asesor?: string | null): string {
  const primero = nombre.replace(/^@/, "").split(" ")[0];
  return `¡Hola ${primero}! Soy ${asesor ? `${asesor.split(" ")[0]} de ` : ""}${inmobiliaria}. Hace un tiempo nos consultaste por una propiedad: ¿seguís buscando? Entraron opciones nuevas que te pueden interesar.`;
}

/** Link para abrir WhatsApp con el mensaje listo (solo con teléfono). */
export function linkWhatsapp(telefono: string | null | undefined, texto: string): string | null {
  const t = (telefono ?? "").replace(/\D/g, "");
  if (t.length < 8) return null;
  return `https://wa.me/${t}?text=${encodeURIComponent(texto)}`;
}

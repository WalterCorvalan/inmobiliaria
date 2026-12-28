// Mi día del asesor (28/12/2026, traído de Pfaffen): lo que cada asesor tiene que hacer hoy, en una sola pantalla. Junta las
// visitas de hoy, las tareas vencidas o de hoy, las charlas que esperan respuesta, los papeles que vencen y a quién volver a
// escribir. Función pura: el dueño y el encargado pueden mirar el día de cualquiera del equipo.
import { leadsDormidos, type LeadBasico, type LeadDormido } from "./dormidos";

export interface VisitaDia { id: string; vendedor_id: string | null; fecha_visita: string; horario_visita: string | null; estado: string; nombre_cliente: string; propiedad: string | null }
export interface TareaDia { id: string; titulo: string | null; tipo: string | null; fecha_vencimiento: string; completada: boolean | null; lead_clave: string | null }
export interface PapelDia { id: string; nombre: string; vence: string | null; estado: string; operacion: string; asesor_id: string | null }

export interface MiDia {
  visitas: VisitaDia[];
  tareas: (TareaDia & { vencida: boolean })[];
  sinResponder: LeadBasico[];
  papeles: (PapelDia & { vencido: boolean })[];
  recontactar: LeadDormido[];
  total: number;
}

/** Lo del día de un asesor (o de todo el equipo con asesorId = null). */
export function armarMiDia(
  d: { visitas: VisitaDia[]; tareas: TareaDia[]; leads: (LeadBasico & { unread_count?: number | null })[]; papeles: PapelDia[]; recontactos: { clave: string; fecha: string }[] },
  asesorId: string | null,
  hoy: string,
  ahora: Date = new Date(),
): MiDia {
  const mio = (id: string | null | undefined) => asesorId === null || id === asesorId;
  const leadsMios = d.leads.filter((l) => mio(l.vendedor_id));
  const clavesMias = new Set(leadsMios.map((l) => `${l.canal}:${l.id}`));
  const visitas = d.visitas
    .filter((v) => v.fecha_visita === hoy && v.estado !== "Cancelada" && mio(v.vendedor_id))
    .sort((a, b) => (a.horario_visita || "").localeCompare(b.horario_visita || ""));
  const finDeHoy = new Date(`${hoy}T23:59:59-03:00`).getTime();
  const tareas = d.tareas
    .filter((t) => !t.completada && new Date(t.fecha_vencimiento).getTime() <= finDeHoy && (asesorId === null || (t.lead_clave !== null && clavesMias.has(t.lead_clave))))
    .map((t) => ({ ...t, vencida: new Date(t.fecha_vencimiento).getTime() < ahora.getTime() }))
    .sort((a, b) => a.fecha_vencimiento.localeCompare(b.fecha_vencimiento));
  const sinResponder = leadsMios
    .filter((l) => (l.unread_count ?? 0) > 0 && !l.es_basura && !["convertido", "perdido"].includes(l.estado_lead || ""))
    .sort((a, b) => (b.last_message_at || "").localeCompare(a.last_message_at || ""));
  const enUnaSemana = new Date(Date.parse(`${hoy}T12:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);
  const papeles = d.papeles
    .filter((p) => p.estado !== "listo" && !!p.vence && p.vence <= enUnaSemana && mio(p.asesor_id))
    .map((p) => ({ ...p, vencido: (p.vence as string) < hoy }))
    .sort((a, b) => (a.vence as string).localeCompare(b.vence as string));
  const recontactar = leadsDormidos(leadsMios, d.recontactos, { dias: 30, ahora }).slice(0, 5);
  return { visitas, tareas, sinResponder, papeles, recontactar, total: visitas.length + tareas.length + sinResponder.length + papeles.length + recontactar.length };
}

// Lectura de los leads de los 5 canales en una sola lista (para Mi día, Recontactos, Clientes y Reportes, 28/12/2026).
// Cada fuente por separado: si una tabla falla, el resto sale igual. Solo se usa en el servidor.
import type { createClient } from "@/lib/supabase/server";
import { COLUMNA_LEAD, claveDeEvento, TIPO_EVENTO_RECONTACTO, type LeadBasico } from "./dormidos";

type Supa = Awaited<ReturnType<typeof createClient>>;
type Resultado = PromiseLike<{ data: unknown; error: { message: string } | null }>;

export interface LeadServidor extends LeadBasico { unread_count: number; cliente_id: string | null }

export async function filas<T>(p: Resultado, etiqueta: string): Promise<T[]> {
  const { data, error } = await p;
  if (error) console.error(`[panel] ${etiqueta}:`, error.message);
  return (data as T[] | null) ?? [];
}

type Fila = { id: string; vendedor_id: string | null; cliente_id: string | null; calificacion: string | null; estado_lead: string | null; unread_count?: number | null; last_message_at?: string | null; created_at: string; es_basura?: boolean | null };

/** Todos los leads de la empresa (hasta 1000 por canal), con nombre y teléfono. */
export async function traerLeads(supabase: Supa): Promise<LeadServidor[]> {
  const base = "id, vendedor_id, cliente_id, calificacion, estado_lead, unread_count, last_message_at, created_at";
  const [wa, ig, ms, web, man] = await Promise.all([
    filas<Fila & { whatsapp_contactos: { nombre_perfil: string | null; telefono: string | null } | null }>(supabase.from("whatsapp_conversaciones").select(`${base}, es_basura, whatsapp_contactos ( nombre_perfil, telefono )`).order("last_message_at", { ascending: false }).limit(1000), "whatsapp"),
    filas<Fila & { instagram_contactos: { username: string | null; nombre_perfil: string | null } | null }>(supabase.from("instagram_conversaciones").select(`${base}, es_basura, instagram_contactos ( username, nombre_perfil )`).order("last_message_at", { ascending: false }).limit(1000), "instagram"),
    filas<Fila & { messenger_contactos: { nombre_perfil: string | null } | null }>(supabase.from("messenger_conversaciones").select(`${base}, messenger_contactos ( nombre_perfil )`).order("last_message_at", { ascending: false }).limit(1000), "messenger"),
    filas<Fila & { nombre_contacto: string | null; telefono_contacto: string | null }>(supabase.from("rodi_conversaciones").select(`${base}, es_basura, nombre_contacto, telefono_contacto`).order("last_message_at", { ascending: false }).limit(1000), "web"),
    filas<Fila & { nombre: string | null; telefono: string | null }>(supabase.from("leads_manuales").select("id, vendedor_id, cliente_id, calificacion, estado_lead, created_at, es_basura, nombre, telefono").order("created_at", { ascending: false }).limit(1000), "manuales"),
  ]);
  const comun = (c: Fila) => ({ id: c.id, vendedor_id: c.vendedor_id, cliente_id: c.cliente_id ?? null, calificacion: c.calificacion, estado_lead: c.estado_lead, unread_count: c.unread_count ?? 0, last_message_at: c.last_message_at ?? c.created_at, created_at: c.created_at, es_basura: !!c.es_basura });
  return [
    ...wa.map((c) => ({ ...comun(c), canal: "whatsapp" as const, telefono: c.whatsapp_contactos?.telefono || null, nombre: c.whatsapp_contactos?.nombre_perfil || c.whatsapp_contactos?.telefono || "Sin nombre" })),
    ...ig.map((c) => ({ ...comun(c), canal: "instagram" as const, telefono: null, nombre: c.instagram_contactos?.username ? `@${c.instagram_contactos.username}` : c.instagram_contactos?.nombre_perfil || "Sin nombre" })),
    ...ms.map((c) => ({ ...comun(c), canal: "messenger" as const, telefono: null, nombre: c.messenger_contactos?.nombre_perfil || "Contacto de Messenger" })),
    ...web.map((c) => ({ ...comun(c), canal: "rodi" as const, telefono: c.telefono_contacto || null, nombre: c.nombre_contacto || "Visitante de la web" })),
    ...man.map((c) => ({ ...comun(c), canal: "manual" as const, telefono: c.telefono || null, nombre: c.nombre || "Sin nombre" })),
  ];
}

/** Los recontactos anotados (eventos_lead tipo "recontacto"), con la clave del lead. */
export async function traerRecontactos(supabase: Supa): Promise<{ clave: string; fecha: string }[]> {
  const ev = await filas<Record<string, unknown>>(supabase.from("eventos_lead").select(`created_at, ${Object.values(COLUMNA_LEAD).join(", ")}`).eq("tipo", TIPO_EVENTO_RECONTACTO).order("created_at", { ascending: false }).limit(2000), "recontactos");
  return ev.flatMap((e) => { const clave = claveDeEvento(e); return clave ? [{ clave, fecha: e.created_at as string }] : []; });
}

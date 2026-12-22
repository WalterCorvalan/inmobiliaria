import { createClient } from "@/lib/supabase/server";
import { hoyArgentina, sumarDiasISO } from "@/lib/panel/inicio";
import type { Propiedad } from "@/lib/propiedades/propiedades";
import MarketingClient, { type Campana, type DatosMarketing } from "./MarketingClient";

export const metadata = { title: "Marketing | Inmobiliaria CRM" };

// Marketing (13/12/2026, como la sección de Automotora): Resumen (de qué canal vienen los leads, el embudo de charlas a
// operaciones y las propiedades más y menos consultadas), Campañas (inversión y costo por lead) y Avisos (el texto de cada
// propiedad para portales, Instagram y WhatsApp). Últimos 90 días.
export default async function MarketingPage() {
  const supabase = await createClient();
  const lista = async <T,>(q: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> => {
    const r = await q;
    if (r.error) console.error("[marketing]", r.error.message);
    return (r.data as T[] | null) ?? [];
  };
  const hoy = hoyArgentina();
  const desde = `${sumarDiasISO(hoy, -90)}T00:00:00-03:00`;
  type Fila = { id: string; created_at?: string };
  const [wa, ig, ms, rodi, manuales, visitas, reservas, operaciones, propiedades, campanas, cfg] = await Promise.all([
    lista<Fila>(supabase.from("whatsapp_conversaciones").select("id, created_at").gte("created_at", desde).limit(5000)),
    lista<Fila>(supabase.from("instagram_conversaciones").select("id, created_at").gte("created_at", desde).limit(5000)),
    lista<Fila>(supabase.from("messenger_conversaciones").select("id, created_at").gte("created_at", desde).limit(5000)),
    lista<Fila>(supabase.from("rodi_conversaciones").select("id, created_at").gte("created_at", desde).limit(5000)),
    lista<Fila>(supabase.from("leads_manuales").select("id, created_at").gte("created_at", desde).limit(5000)),
    lista<{ id: string; propiedad_id: string | null }>(supabase.from("visitas").select("id, propiedad_id").gte("created_at", desde).limit(5000)),
    lista<{ id: string; propiedad_id: string | null }>(supabase.from("reservas").select("id, propiedad_id").gte("created_at", desde).limit(5000)),
    lista<Fila>(supabase.from("operaciones").select("id").gte("created_at", desde).limit(5000)),
    lista<Propiedad>(supabase.from("propiedades").select("*, propiedad_fotos ( id, url, orden, es_portada )").in("estado", ["disponible", "reservada"]).order("created_at", { ascending: false }).limit(500)),
    supabase.from("campanas").select("*").order("desde", { ascending: false }).limit(300),
    supabase.from("configuracion_empresa").select("branding_nombre").maybeSingle(),
  ]);
  // Avisos por portal (sql_019): si todavía no se corrió, la tarjeta queda vacía.
  const avisosPortal = await supabase.from("propiedad_avisos").select("portal, estado, visitas, consultas, contactos, costo_mensual").limit(3000);
  const consultas: Record<string, number> = {};
  for (const v of [...visitas, ...reservas]) if (v.propiedad_id) consultas[v.propiedad_id] = (consultas[v.propiedad_id] ?? 0) + 1;
  const datos: DatosMarketing = {
    canales: [...wa.map(() => "WhatsApp"), ...ig.map(() => "Instagram"), ...ms.map(() => "Messenger"), ...rodi.map(() => "Chat de la web"), ...manuales.map(() => "Cargado a mano")],
    charlas: wa.length + ig.length + ms.length + rodi.length + manuales.length, visitas: visitas.length, reservas: reservas.length, operaciones: operaciones.length,
    propiedades, consultas,
    avisos: (avisosPortal.data ?? []) as DatosMarketing["avisos"],
  };
  const aviso = campanas.error ? `No se pudieron cargar las campañas (${campanas.error.message}). Si es la primera vez, falta correr la migración sql_018_ficha_tasaciones_presupuestos.sql.` : null;
  return <MarketingClient datos={datos} campanas={(campanas.data as Campana[] | null) ?? []} hoy={hoy} aviso={aviso} empresa={(cfg.data as { branding_nombre?: string | null } | null)?.branding_nombre ?? null} />;
}

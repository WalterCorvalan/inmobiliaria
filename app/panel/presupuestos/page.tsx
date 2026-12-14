import { createClient } from "@/lib/supabase/server";
import { hoyArgentina } from "@/lib/panel/inicio";
import type { Propiedad } from "@/lib/propiedades/propiedades";
import PresupuestosClient, { type Presupuesto } from "./PresupuestosClient";

export const metadata = { title: "Presupuestos | Inmobiliaria CRM" };

// Presupuestos (13/12/2026, como las cotizaciones de Automotora): cuánto necesita el cliente en total para comprar o para
// entrar a alquilar, con el mensaje para WhatsApp. El bot deja uno en borrador cuando alguien quiere negociar una propiedad.
export default async function PresupuestosPage({ searchParams }: { searchParams: Promise<{ nuevo?: string; propiedad?: string; abrir?: string; cliente?: string; tel?: string }> }) {
  const q = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [presupuestos, { data: propiedades }, { data: perfiles }, { data: cfg }] = await Promise.all([
    supabase.from("presupuestos").select("*").order("created_at", { ascending: false }).limit(500),
    supabase.from("propiedades").select("id, codigo, titulo, tipo, operacion, estado, precio, moneda, barrio, propiedad_fotos ( id, url, orden, es_portada )").order("titulo"),
    supabase.from("perfiles").select("id, nombre").eq("activo", true).order("nombre"),
    supabase.from("configuracion_empresa").select("branding_nombre").maybeSingle(),
  ]);
  const aviso = presupuestos.error ? `No se pudieron cargar los presupuestos (${presupuestos.error.message}). Si es la primera vez, falta correr la migración sql_018_ficha_tasaciones_presupuestos.sql.` : null;
  const nuevo = q.nuevo === "1" ? { propiedadId: q.propiedad ?? "", cliente: (q.cliente || "").slice(0, 120), telefono: (q.tel || "").slice(0, 40) } : null;
  return (
    <PresupuestosClient iniciales={(presupuestos.data as Presupuesto[] | null) ?? []} propiedades={(propiedades as unknown as Propiedad[] | null) ?? []} asesores={perfiles ?? []}
      miId={user?.id ?? ""} hoy={hoyArgentina()} aviso={aviso} nuevo={nuevo} abrirId={q.abrir ?? null} empresa={(cfg as { branding_nombre?: string | null } | null)?.branding_nombre ?? null} />
  );
}

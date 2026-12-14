import { createClient } from "@/lib/supabase/server";
import { hoyArgentina } from "@/lib/panel/inicio";
import type { ParaComparar } from "@/lib/mercado/valorMercado";
import TasacionesClient, { type Tasacion } from "./TasacionesClient";

export const metadata = { title: "Tasaciones | Inmobiliaria CRM" };

// Tasaciones (13/12/2026, como la tasación del usado en Automotora): dueños que quieren vender o alquilar, la visita, el
// valor que sale de comparar con las parecidas de la cartera y, si se toma, la propiedad cargada en un toque.
export default async function TasacionesPage({ searchParams }: { searchParams: Promise<{ nueva?: string; abrir?: string; cliente?: string; tel?: string }> }) {
  const q = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [tasaciones, { data: cartera }, { data: perfiles }, { data: cfg }] = await Promise.all([
    supabase.from("tasaciones").select("*").order("created_at", { ascending: false }).limit(500),
    supabase.from("propiedades").select("id, codigo, titulo, tipo, operacion, precio, moneda, barrio, ciudad, ambientes, superficie_total, superficie_cubierta, estado").limit(2000),
    supabase.from("perfiles").select("id, nombre").eq("activo", true).order("nombre"),
    supabase.from("configuracion_empresa").select("branding_nombre").maybeSingle(),
  ]);
  const aviso = tasaciones.error ? `No se pudieron cargar las tasaciones (${tasaciones.error.message}). Si es la primera vez, falta correr la migración sql_018_ficha_tasaciones_presupuestos.sql.` : null;
  return (
    <TasacionesClient iniciales={(tasaciones.data as Tasacion[] | null) ?? []} cartera={(cartera as ParaComparar[] | null) ?? []} asesores={perfiles ?? []} miId={user?.id ?? ""} hoy={hoyArgentina()}
      aviso={aviso} abrirId={q.abrir ?? null} nueva={q.nueva === "1" ? { nombre: (q.cliente || "").slice(0, 120), telefono: (q.tel || "").slice(0, 40) } : null}
      empresa={(cfg as { branding_nombre?: string | null } | null)?.branding_nombre ?? null} />
  );
}

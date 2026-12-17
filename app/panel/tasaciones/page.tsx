import { createClient } from "@/lib/supabase/server";
import type { Tasacion } from "@/lib/tasaciones/tasaciones";
import TasacionesClient from "./TasacionesClient";

export const metadata = { title: "Tasaciones | Inmobiliaria CRM" };

// Tasaciones (13/12/2026): dueños que quieren vender o alquilar. En Automotora son los usados ofrecidos y las
// consignaciones del CRM de Pfaffen; acá es cómo entra la cartera nueva. Cuentas en lib/tasaciones y lib/mercado.
export default async function TasacionesPage({ searchParams }: { searchParams: Promise<{ ver?: string; nueva?: string }> }) {
  const q = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [tasaciones, { data: perfiles }, { data: marca }] = await Promise.all([
    supabase.from("tasaciones").select("*").order("created_at", { ascending: false }).limit(500),
    supabase.from("perfiles").select("id, nombre").eq("activo", true).order("nombre"),
    supabase.from("configuracion_empresa").select("branding_nombre").maybeSingle(),
  ]);
  const aviso = tasaciones.error ? `No se pudieron cargar las tasaciones (${tasaciones.error.message}). Si es la primera vez, falta correr la migración sql_018_ficha_presupuestos_tasaciones.sql.` : null;
  return (
    <TasacionesClient
      iniciales={(tasaciones.data as Tasacion[] | null) ?? []}
      asesores={perfiles ?? []}
      miId={user?.id ?? ""}
      inmobiliaria={(marca as { branding_nombre?: string | null } | null)?.branding_nombre || "la inmobiliaria"}
      aviso={aviso}
      abrir={{ ver: q.ver ?? null, nueva: q.nueva === "1" }}
    />
  );
}

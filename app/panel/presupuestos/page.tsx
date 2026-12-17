import { createClient } from "@/lib/supabase/server";
import PresupuestosClient, { type FilaPresupuesto, type PropiedadElegible } from "./PresupuestosClient";

export const metadata = { title: "Presupuestos | Inmobiliaria CRM" };

// Presupuestos para clientes (13/12/2026; en Automotora son las "cotizaciones" del CRM de Pfaffen): compra con gastos de
// escritura o lo que hay que tener para entrar a un alquiler, con el mensaje listo para WhatsApp. Cuentas en lib/presupuestos.
export default async function PresupuestosPage({ searchParams }: { searchParams: Promise<{ nuevo?: string; propiedad?: string; ver?: string }> }) {
  const q = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [presupuestos, { data: propiedades }, { data: perfiles }, { data: marca }] = await Promise.all([
    supabase.from("presupuestos").select("*").order("created_at", { ascending: false }).limit(500),
    supabase.from("propiedades").select("id, codigo, titulo, barrio, operacion, estado, precio, moneda, expensas, tipo, superficie_cubierta, superficie_total, ambientes").in("estado", ["disponible", "reservada"]).order("titulo"),
    supabase.from("perfiles").select("id, nombre").eq("activo", true).order("nombre"),
    supabase.from("configuracion_empresa").select("branding_nombre").maybeSingle(),
  ]);
  const aviso = presupuestos.error ? `No se pudieron cargar los presupuestos (${presupuestos.error.message}). Si es la primera vez, falta correr la migración sql_018_ficha_presupuestos_tasaciones.sql.` : null;
  return (
    <PresupuestosClient
      iniciales={(presupuestos.data as FilaPresupuesto[] | null) ?? []}
      propiedades={(propiedades as PropiedadElegible[] | null) ?? []}
      asesores={perfiles ?? []}
      miId={user?.id ?? ""}
      inmobiliaria={(marca as { branding_nombre?: string | null } | null)?.branding_nombre || "la inmobiliaria"}
      aviso={aviso}
      abrir={{ nuevo: q.nuevo === "1", propiedad: q.propiedad ?? null, ver: q.ver ?? null }}
    />
  );
}

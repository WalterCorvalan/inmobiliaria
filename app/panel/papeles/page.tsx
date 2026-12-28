import { createClient } from "@/lib/supabase/server";
import { hoyArgentina } from "@/lib/panel/inicio";
import { puedeVerFinanzas } from "@/lib/panel/permisosModulos";
import { filas } from "@/lib/panel/leadsServidor";
import type { OperacionCerrada } from "@/lib/finanzas/operaciones";
import type { Papel } from "@/lib/operaciones/papeles";
import PapelesClient from "./PapelesClient";

export const metadata = { title: "Papeles | Inmobiliaria CRM" };

// Papeles de la operación (28/12/2026, los expedientes de Pfaffen adaptados): qué falta para firmar cada venta o alquiler.
// El asesor ve las operaciones suyas; el dueño y el encargado, todas.
export default async function PapelesPage({ searchParams }: { searchParams: Promise<{ op?: string }> }) {
  const { op } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [ops, papeles, perfiles] = await Promise.all([
    filas<OperacionCerrada>(supabase.from("operaciones").select("*").order("fecha", { ascending: false }).limit(300), "operaciones"),
    supabase.from("operacion_papeles").select("*").order("orden").limit(3000),
    filas<{ id: string; nombre: string | null; roles: string[] | null }>(supabase.from("perfiles").select("id, nombre, roles").limit(200), "perfiles"),
  ]);
  const veTodo = puedeVerFinanzas(perfiles.find((p) => p.id === user?.id)?.roles ?? []);
  const aviso = papeles.error ? "Falta preparar la base para los papeles (migración sql_020_papeles_operacion.sql). Mientras tanto no se pueden guardar." : null;
  return (
    <PapelesClient operaciones={veTodo ? ops : ops.filter((o) => o.asesor_id === user?.id)} iniciales={(papeles.data as Papel[] | null) ?? []}
      equipo={perfiles.map((p) => ({ id: p.id, nombre: p.nombre || "Sin nombre" }))} hoy={hoyArgentina()} abierta={op ?? null} aviso={aviso} veTodo={veTodo} />
  );
}

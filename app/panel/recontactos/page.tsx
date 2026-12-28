import { createClient } from "@/lib/supabase/server";
import { hoyArgentina } from "@/lib/panel/inicio";
import { puedeVerFinanzas } from "@/lib/panel/permisosModulos";
import { filas, traerLeads, traerRecontactos } from "@/lib/panel/leadsServidor";
import RecontactosClient, { type ClienteParaLlamar } from "./RecontactosClient";

export const metadata = { title: "Recontactos | Inmobiliaria CRM" };

// Recontactos y dormidos (28/12/2026, traído de Pfaffen): la gente que consultó, no cerró y hace semanas que no habla con
// nadie, para volver a escribirle con un toque. El asesor ve los suyos; el dueño y el encargado, los de todo el equipo.
export default async function RecontactosPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const hoy = hoyArgentina();
  const [leads, recontactos, perfiles, clientes, cfg] = await Promise.all([
    traerLeads(supabase),
    traerRecontactos(supabase),
    filas<{ id: string; nombre: string | null; roles: string[] | null }>(supabase.from("perfiles").select("id, nombre, roles").limit(200), "perfiles"),
    filas<ClienteParaLlamar>(supabase.from("clientes").select("id, nombre, apellido, telefono, tipo, vendedor_id, proximo_contacto, proxima_accion").is("deleted_at", null).lte("proximo_contacto", hoy).order("proximo_contacto").limit(100), "clientes"),
    supabase.from("configuracion_empresa").select("branding_nombre").maybeSingle(),
  ]);
  const yo = perfiles.find((p) => p.id === user?.id);
  const veTodo = puedeVerFinanzas(yo?.roles ?? []);
  const mios = <T extends { vendedor_id: string | null }>(xs: T[]) => (veTodo ? xs : xs.filter((x) => x.vendedor_id === user?.id));
  return (
    <RecontactosClient leads={mios(leads)} recontactos={recontactos} clientes={mios(clientes)} miId={user?.id ?? ""} miNombre={yo?.nombre ?? null}
      equipo={perfiles.map((p) => ({ id: p.id, nombre: p.nombre || "Sin nombre" }))} inmobiliaria={(cfg.data as { branding_nombre?: string } | null)?.branding_nombre || "la inmobiliaria"} veTodo={veTodo} />
  );
}

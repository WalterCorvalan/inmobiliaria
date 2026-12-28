import { createClient } from "@/lib/supabase/server";
import { hoyArgentina } from "@/lib/panel/inicio";
import { puedeVerFinanzas } from "@/lib/panel/permisosModulos";
import { filas, traerLeads } from "@/lib/panel/leadsServidor";
import type { ClienteFicha, FuentesHistorial } from "@/lib/clientes/clientes";
import ClientesClient from "./ClientesClient";

export const metadata = { title: "Clientes | Inmobiliaria CRM" };

// Clientes (28/12/2026, traído de Pfaffen): una ficha por persona, sea comprador, inquilino, propietario o inversor, con
// todo lo que pasó con ella. El asesor ve sus clientes y los que no tienen asesor; el dueño y el encargado, todos.
export default async function ClientesPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [clientes, leads, perfiles, visitas, reservas, operaciones, contratos, propiedades] = await Promise.all([
    filas<ClienteFicha>(supabase.from("clientes").select("id, nombre, apellido, telefono, email, tipo, origen, vendedor_id, observaciones, ultimo_contacto, proximo_contacto, proxima_accion, created_at, deleted_at").is("deleted_at", null).order("created_at", { ascending: false }).limit(3000), "clientes"),
    traerLeads(supabase),
    filas<{ id: string; nombre: string | null; roles: string[] | null }>(supabase.from("perfiles").select("id, nombre, roles").limit(200), "perfiles"),
    filas<{ id: string; cliente_id: string | null; telefono_cliente: string | null; fecha_visita: string; horario_visita: string | null; estado: string; propiedad_codigo: string | null }>(supabase.from("visitas").select("id, cliente_id, telefono_cliente, fecha_visita, horario_visita, estado, propiedad_codigo").order("fecha_visita", { ascending: false }).limit(2000), "visitas"),
    filas<{ id: string; cliente_nombre: string; cliente_telefono: string | null; fecha: string; estado: string; propiedad_id: string | null }>(supabase.from("reservas").select("id, cliente_nombre, cliente_telefono, fecha, estado, propiedad_id").limit(1000), "reservas"),
    filas<{ id: string; cliente_nombre: string; cliente_telefono: string | null; fecha: string; tipo: string; propiedad_descripcion: string | null }>(supabase.from("operaciones").select("id, cliente_nombre, cliente_telefono, fecha, tipo, propiedad_descripcion").limit(1000), "operaciones"),
    filas<{ id: string; inquilino_nombre: string; inquilino_telefono: string | null; propietario_nombre: string | null; propietario_telefono: string | null; inicio: string; propiedad_descripcion: string }>(supabase.from("contratos_alquiler").select("id, inquilino_nombre, inquilino_telefono, propietario_nombre, propietario_telefono, inicio, propiedad_descripcion").limit(1000), "contratos"),
    filas<{ id: string; codigo: string | null; titulo: string | null }>(supabase.from("propiedades").select("id, codigo, titulo").limit(3000), "propiedades"),
  ]);
  const yo = perfiles.find((p) => p.id === user?.id);
  const veTodo = puedeVerFinanzas(yo?.roles ?? []);
  const propiedad = (id: string | null) => { const p = propiedades.find((x) => x.id === id); return p ? [p.codigo, p.titulo].filter(Boolean).join(" · ") : null; };
  const fuentes: FuentesHistorial = {
    charlas: leads.map((l) => ({ id: l.id, canal: l.canal, cliente_id: l.cliente_id, telefono: l.telefono, last_message_at: l.last_message_at, created_at: l.created_at })),
    visitas: visitas.map((v) => ({ ...v, propiedad: v.propiedad_codigo ? `Propiedad ${v.propiedad_codigo}` : null })),
    reservas: reservas.map((r) => ({ ...r, propiedad: propiedad(r.propiedad_id) })),
    operaciones,
    contratos: contratos.map((k) => ({ ...k, fecha_inicio: k.inicio, propiedad: k.propiedad_descripcion })),
  };
  return (
    <ClientesClient iniciales={veTodo ? clientes : clientes.filter((x) => !x.vendedor_id || x.vendedor_id === user?.id)} fuentes={fuentes}
      equipo={perfiles.map((p) => ({ id: p.id, nombre: p.nombre || "Sin nombre" }))} miId={user?.id ?? ""} hoy={hoyArgentina()} elegido={c ?? null} veTodo={veTodo} />
  );
}

import { createClient } from "@/lib/supabase/server";
import { unificarDesdeChats } from "@/lib/desdeChats/desdeChats";
import DesdeChatsClient from "./DesdeChatsClient";

export const metadata = { title: "Desde los chats | Inmobiliaria CRM" };

// "Desde los chats" (13/12/2026, como en Automotora): todo lo que el bot dejó armado en las charlas en una sola lista: visitas,
// tasaciones, búsquedas y presupuestos, con el canal, el link a la charla y la pantalla donde se trabaja.
export default async function DesdeChatsPage() {
  const supabase = await createClient();
  const lista = async (q: PromiseLike<{ data: unknown; error: { message: string } | null }>) => {
    const r = await q;
    if (r.error) console.error("[desde los chats]", r.error.message);
    return ((r.data as (Record<string, unknown> & { id: string })[] | null) ?? []);
  };
  const [visitas, tasaciones, busquedas, presupuestos] = await Promise.all([
    lista(supabase.from("visitas").select("*").not("canal_origen", "is", null).order("created_at", { ascending: false }).limit(300)),
    lista(supabase.from("tasaciones").select("*").not("canal_origen", "is", null).order("created_at", { ascending: false }).limit(300)),
    lista(supabase.from("busquedas_lead").select("*").eq("creada_por_bot", true).order("created_at", { ascending: false }).limit(300)),
    lista(supabase.from("presupuestos").select("*").not("canal_origen", "is", null).order("created_at", { ascending: false }).limit(300)),
  ]);
  return <DesdeChatsClient items={unificarDesdeChats({ visitas, tasaciones, busquedas, presupuestos })} />;
}

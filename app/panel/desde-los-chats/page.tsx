import { createClient } from "@/lib/supabase/server";
import { unificar } from "@/lib/chats/desdeLosChats";
import DesdeLosChatsClient from "./DesdeLosChatsClient";

export const metadata = { title: "Desde los chats | Inmobiliaria CRM" };

// Desde los chats (13/12/2026; en Automotora es la pantalla de operaciones del bot): todo lo que el bot dejó armado al
// pasarle la charla a un asesor (visitas, tasaciones, búsquedas, presupuestos) y los pedidos que llegan por la web.
// Si una tabla todavía no existe (falta sql_018) esa parte queda vacía y se avisa.
/** Fecha de hace `n` días (fuera del componente: la regla de pureza no deja leer el reloj adentro). */
const haceDias = (n: number) => new Date(Date.now() - n * 86_400_000);

export default async function DesdeLosChatsPage() {
  const supabase = await createClient();
  const desde = haceDias(60).toISOString();
  const [visitas, tasaciones, busquedas, presupuestos, solicitudes] = await Promise.all([
    supabase.from("visitas").select("*").gte("created_at", desde).order("created_at", { ascending: false }).limit(300),
    supabase.from("tasaciones").select("*").gte("created_at", desde).order("created_at", { ascending: false }).limit(300),
    supabase.from("busquedas_lead").select("*").gte("created_at", desde).order("created_at", { ascending: false }).limit(300),
    supabase.from("presupuestos").select("*").gte("created_at", desde).order("created_at", { ascending: false }).limit(300),
    supabase.from("solicitudes_web").select("*").gte("created_at", desde).order("created_at", { ascending: false }).limit(300),
  ]);
  const falta = [tasaciones, presupuestos, solicitudes].some((r) => r.error);
  const items = unificar({
    visitas: (visitas.data ?? []) as never, tasaciones: (tasaciones.data ?? []) as never, busquedas: (busquedas.data ?? []) as never,
    presupuestos: (presupuestos.data ?? []) as never, solicitudes: (solicitudes.data ?? []) as never,
  });
  return <DesdeLosChatsClient items={items} aviso={falta ? "Falta correr la migración sql_018_ficha_presupuestos_tasaciones.sql: por ahora solo se ven las visitas y las búsquedas." : null} />;
}

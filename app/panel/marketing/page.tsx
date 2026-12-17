import { createClient } from "@/lib/supabase/server";
import { embudo, porCanal, portalDeOrigen } from "@/lib/marketing/marketing";
import MarketingClient, { type AvisoFila } from "./MarketingClient";

export const metadata = { title: "Marketing | Inmobiliaria CRM" };

// Marketing (13/12/2026; en Automotora vino del CRM de Pfaffen): de dónde vienen los interesados, el embudo de los
// últimos 30 días y cómo rinde cada aviso en los portales. Cuentas en lib/marketing/marketing.ts.
/** Fecha de hace `n` días (fuera del componente: la regla de pureza no deja leer el reloj adentro). */
const haceDias = (n: number) => new Date(Date.now() - n * 86_400_000);

export default async function MarketingPage() {
  const supabase = await createClient();
  const desde = haceDias(30);
  const iso = desde.toISOString();
  const dia = iso.slice(0, 10);
  const [wa, ig, ms, web, manuales, visitas, reservas, operaciones, avisos, propiedades] = await Promise.all([
    supabase.from("whatsapp_conversaciones").select("id", { count: "exact", head: true }).gte("created_at", iso),
    supabase.from("instagram_conversaciones").select("id", { count: "exact", head: true }).gte("created_at", iso),
    supabase.from("messenger_conversaciones").select("id", { count: "exact", head: true }).gte("created_at", iso),
    supabase.from("rodi_conversaciones").select("id", { count: "exact", head: true }).gte("created_at", iso),
    supabase.from("leads_manuales").select("canal_origen").gte("created_at", iso).limit(2000),
    supabase.from("visitas").select("id, propiedad_id", { count: "exact" }).gte("created_at", iso).limit(2000),
    supabase.from("reservas").select("id", { count: "exact", head: true }).gte("fecha", dia),
    supabase.from("operaciones").select("id", { count: "exact", head: true }).gte("fecha", dia),
    supabase.from("propiedad_avisos").select("*").order("updated_at", { ascending: false }).limit(1000),
    supabase.from("propiedades").select("id, codigo, titulo, barrio, estado, precio, moneda, operacion").limit(2000),
  ]);

  const canales = [
    ...Array(wa.count ?? 0).fill("WhatsApp"), ...Array(ig.count ?? 0).fill("Instagram"), ...Array(ms.count ?? 0).fill("Facebook"), ...Array(web.count ?? 0).fill("Chat de la web"),
    ...((manuales.data ?? []) as { canal_origen: string | null }[]).map((l) => portalDeOrigen(l.canal_origen)),
  ];
  const listaAvisos = (avisos.data ?? []) as AvisoFila[];
  const vistas = listaAvisos.filter((a) => a.estado !== "finalizado").reduce((s, a) => s + a.visitas, 0);
  const pasos = embudo([
    { clave: "consultas", texto: "Consultaron", cantidad: canales.length },
    { clave: "visitas", texto: "Fueron a ver", cantidad: visitas.count ?? 0 },
    { clave: "reservas", texto: "Reservaron", cantidad: reservas.count ?? 0 },
    { clave: "cerradas", texto: "Cerraron", cantidad: operaciones.count ?? 0 },
  ]);
  const visitasPorPropiedad: Record<string, number> = {};
  for (const v of (visitas.data ?? []) as { propiedad_id: string | null }[]) if (v.propiedad_id) visitasPorPropiedad[v.propiedad_id] = (visitasPorPropiedad[v.propiedad_id] ?? 0) + 1;

  return (
    <MarketingClient
      pasos={pasos}
      vistas={vistas}
      canales={porCanal(canales)}
      avisos={listaAvisos}
      propiedades={(propiedades.data ?? []) as never}
      visitasPorPropiedad={visitasPorPropiedad}
      aviso={avisos.error ? "Para ver los avisos falta correr la migración sql_018_ficha_presupuestos_tasaciones.sql." : null}
    />
  );
}

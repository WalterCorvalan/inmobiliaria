import { createClient } from "@/lib/supabase/server";
import { esDemoDelPedido } from "@/lib/demo/modoPedido";
import type { Propiedad } from "@/lib/propiedades/propiedades";
import CreditoClient, { type ConsultaCredito } from "./CreditoClient";

export const metadata = { title: "Crédito hipotecario | Inmobiliaria CRM" };

// Crédito hipotecario (pedido de Walter, 29/11/2026: "algo parecido al historial crediticio de Automotora, pero para el
// crédito hipotecario"). Consulta la situación del cliente en el BCRA, simula el UVA en varios bancos y dice si califica.
export default async function CreditoPage({ searchParams }: { searchParams: Promise<{ nombre?: string; tel?: string; lead_origen?: string; lead_id?: string; propiedad?: string }> }) {
  const q = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [consultas, { data: propiedades }, { data: perfiles }] = await Promise.all([
    supabase.from("consultas_credito").select("*").order("created_at", { ascending: false }).limit(300),
    supabase.from("propiedades").select("id, codigo, titulo, tipo, operacion, estado, precio, moneda, barrio, ambientes, superficie_total, propiedad_fotos ( id, url, orden, es_portada )").eq("operacion", "venta").order("precio"),
    supabase.from("perfiles").select("id, nombre").eq("activo", true).order("nombre"),
  ]);
  const aviso = consultas.error ? `No se pudieron cargar las consultas (${consultas.error.message}). Si es la primera vez, falta correr la migración sql_012_consultas_credito.sql.` : null;
  const enVenta = ((propiedades as unknown as Propiedad[] | null) ?? []).filter((p) => p.moneda === "USD" && (p.estado === "disponible" || p.estado === "reservada") && ["departamento", "casa", "ph"].includes(p.tipo ?? ""));
  // Solo vivienda: el hipotecario UVA es para casa, departamento o PH (no para lotes ni locales).
  return (
    <CreditoClient iniciales={(consultas.data as ConsultaCredito[] | null) ?? []} propiedades={enVenta} asesores={perfiles ?? []} miId={user?.id ?? ""} aviso={aviso} esDemo={await esDemoDelPedido()}
      prefijado={{ nombre: (q.nombre ?? "").slice(0, 120), tel: (q.tel ?? "").slice(0, 30), leadOrigen: q.lead_origen ?? null, leadId: q.lead_id ?? null, propiedadId: q.propiedad ?? null }} />
  );
}

import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Propiedad } from "@/lib/propiedades/propiedades";
import type { ParaComparar } from "@/lib/mercado/valorMercado";
import type { DatosExtras } from "@/components/panel/ficha/ExtrasFicha";
import FichaPropiedadClient, { type VisitaFicha, type PresupuestoFicha } from "./FichaPropiedadClient";

export const metadata = { title: "Ficha de la propiedad | Inmobiliaria CRM" };

// Ficha completa de una propiedad (13/12/2026, como la ficha del auto en Automotora): fotos, datos, valor de mercado contra las
// parecidas de la cartera, clientes que la buscan, visitas, presupuestos y el texto del aviso listo para copiar.
export default async function FichaPropiedadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: propiedad } = await supabase.from("propiedades").select("*, propiedad_fotos ( id, url, orden, es_portada )").eq("id", id).maybeSingle();
  if (!propiedad) notFound();
  const lista = async <T,>(q: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> => {
    const r = await q;
    if (r.error) console.error("[ficha propiedad]", r.error.message);
    return (r.data as T[] | null) ?? [];
  };
  const p = propiedad as Propiedad;
  const [cartera, visitas, presupuestos, sucursales, asesores, cfg] = await Promise.all([
    lista<ParaComparar>(supabase.from("propiedades").select("id, codigo, titulo, tipo, operacion, precio, moneda, barrio, ciudad, ambientes, superficie_total, superficie_cubierta, estado").eq("tipo", p.tipo).limit(2000)),
    lista<VisitaFicha>(p.codigo
      ? supabase.from("visitas").select("id, nombre_cliente, telefono_cliente, fecha_visita, horario_visita, estado, propiedad_id, propiedad_codigo").or(`propiedad_id.eq.${p.id},propiedad_codigo.eq.${p.codigo}`).order("fecha_visita", { ascending: false }).limit(30)
      : supabase.from("visitas").select("id, nombre_cliente, telefono_cliente, fecha_visita, horario_visita, estado, propiedad_id, propiedad_codigo").eq("propiedad_id", p.id).order("fecha_visita", { ascending: false }).limit(30)),
    lista<PresupuestoFicha>(supabase.from("presupuestos").select("id, cliente_nombre, total, moneda, estado, created_at").eq("propiedad_id", p.id).order("created_at", { ascending: false }).limit(20)),
    lista<{ id: string; nombre: string }>(supabase.from("sucursales").select("id, nombre").order("nombre")),
    lista<{ id: string; nombre: string }>(supabase.from("perfiles").select("id, nombre").eq("activo", true).order("nombre")),
    supabase.from("configuracion_empresa").select("branding_nombre").maybeSingle(),
  ]);
  // Extras de sql_019 (gastos, historial de precio y avisos por portal): si todavía no se corrió, quedan vacíos y la ficha lo dice.
  const [gastos, precios, avisosPortal] = await Promise.all([
    supabase.from("propiedad_gastos").select("*").eq("propiedad_id", p.id).order("fecha", { ascending: false }).limit(200),
    supabase.from("propiedad_precios").select("*").eq("propiedad_id", p.id).order("created_at", { ascending: true }).limit(200),
    supabase.from("propiedad_avisos").select("*").eq("propiedad_id", p.id).order("publicado_at", { ascending: true }).limit(20),
  ]);
  const extras: DatosExtras = {
    gastos: (gastos.data ?? []) as DatosExtras["gastos"], precios: (precios.data ?? []) as DatosExtras["precios"], avisos: (avisosPortal.data ?? []) as DatosExtras["avisos"],
    falta: !!(gastos.error || precios.error || avisosPortal.error),
  };
  return (
    <FichaPropiedadClient inicial={p} cartera={cartera} extras={extras} visitas={visitas} presupuestos={presupuestos} sucursales={sucursales} asesores={asesores}
      miId={user?.id ?? ""} empresa={(cfg.data as { branding_nombre?: string | null } | null)?.branding_nombre ?? null} />
  );
}

import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { charlaNombraPropiedad, type CambioPrecio, type GastoPropiedad } from "@/lib/propiedades/ficha";
import FichaPropiedadClient, { type AvisoPropiedad, type ConsultaPropiedad, type DatosFicha, type PropiedadFicha } from "./FichaPropiedadClient";

export const metadata = { title: "Ficha de la propiedad | Inmobiliaria CRM" };

const CANALES_CHAT = ["whatsapp", "instagram", "messenger", "rodi"] as const;
type Fila = Record<string, unknown>;

// Ficha completa de la propiedad (13/12/2026, pedido de Walter: lo que Automotora trajo del CRM de Pfaffen, llevado a una
// inmobiliaria y con el diseño de Inmobiliaria): resumen con el valor de mercado, honorarios y gastos, avisos en portales,
// historial de precios y todo lo que pasó, y los interesados.
export default async function FichaPropiedadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: prop, error } = await supabase.from("propiedades").select("*, propiedad_fotos ( id, url, orden, es_portada )").eq("id", id).maybeSingle();
  if (error) console.error("[ficha-propiedad]", error.message);
  if (!prop) notFound();

  // Lo que no existe todavía (falta correr sql_018) vuelve vacío: la ficha se ve igual, sin esas partes.
  const falta = { migracion: false };
  const lista = async (p: PromiseLike<{ data: unknown; error: { message: string } | null }>, nueva = false) => {
    const r = await p;
    if (r.error) {
      console.error("[ficha-propiedad]", r.error.message);
      if (nueva) falta.migracion = true;
    }
    return ((r.data as Fila[] | null) ?? []);
  };
  const [sucursales, asesores, cfg, gastos, precios, avisos, visitas, reservas, operaciones, presupuestos, ...charlas] = await Promise.all([
    lista(supabase.from("sucursales").select("id, nombre").order("nombre")),
    lista(supabase.from("perfiles").select("id, nombre").eq("activo", true).order("nombre")),
    lista(supabase.from("configuracion_empresa").select("branding_nombre").limit(1)),
    lista(supabase.from("propiedad_gastos").select("*").eq("propiedad_id", id).order("fecha", { ascending: false }), true),
    lista(supabase.from("propiedad_precios").select("*").eq("propiedad_id", id).order("created_at", { ascending: true }), true),
    lista(supabase.from("propiedad_avisos").select("*").eq("propiedad_id", id).order("publicado_at", { ascending: true }), true),
    lista(supabase.from("visitas").select("*").eq("propiedad_id", id).order("fecha_visita", { ascending: false }).limit(100)),
    lista(supabase.from("reservas").select("*").eq("propiedad_id", id).order("fecha", { ascending: false })),
    lista(supabase.from("operaciones").select("*").eq("propiedad_id", id).order("fecha", { ascending: false })),
    lista(supabase.from("presupuestos").select("*").eq("propiedad_id", id).order("created_at", { ascending: false }), true),
    ...CANALES_CHAT.map((c) => lista(supabase.from(`${c}_conversaciones`).select(c === "rodi" ? "*" : `*, ${c}_contactos(*)`).order("last_message_at", { ascending: false }).limit(300))),
  ]);
  const p = prop as PropiedadFicha;

  // Charlas que hablan de esta propiedad: las que la nombran en el resumen del bot (por código, o tipo y barrio).
  const consultas: ConsultaPropiedad[] = [];
  charlas.forEach((filas, i) => {
    const canal = CANALES_CHAT[i];
    for (const c of filas) {
      const resumen = typeof c.handoff_resumen === "string" ? c.handoff_resumen : typeof c.resumen_ia === "string" ? c.resumen_ia : "";
      if (!charlaNombraPropiedad(resumen, p)) continue;
      const contacto = (c[`${canal}_contactos`] ?? null) as Fila | null;
      const nombre = (canal === "rodi" ? c.nombre_contacto : contacto?.nombre_perfil ?? (contacto?.username ? `@${contacto.username}` : null)) as string | null;
      consultas.push({ id: String(c.id), canal, nombre: nombre || "Cliente", resumen: resumen || null, calificacion: (c.calificacion as string) ?? null, fecha: String(c.last_message_at ?? c.created_at ?? "") });
    }
  });

  const datos: DatosFicha = {
    propiedad: p,
    sucursales: sucursales as { id: string; nombre: string }[],
    asesores: asesores as { id: string; nombre: string }[],
    inmobiliaria: (cfg[0] as { branding_nombre?: string } | undefined)?.branding_nombre || "la inmobiliaria",
    gastos: gastos as unknown as GastoPropiedad[],
    precios: precios as unknown as CambioPrecio[],
    avisos: avisos as unknown as AvisoPropiedad[],
    visitas, reservas, operaciones, presupuestos,
    consultas: consultas.sort((a, b) => b.fecha.localeCompare(a.fecha)),
    faltaMigracion: falta.migracion,
  };
  return <FichaPropiedadClient datos={datos} miId={user?.id ?? ""} />;
}


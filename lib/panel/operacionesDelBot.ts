// Lo que el bot deja armado al pasar la charla a un asesor (13/12/2026, traído de Automotora, que lo tomó del CRM de
// Pfaffen). La visita ya se agendaba en cada canal; esto suma:
//  - el ORIGEN de la visita (canal y charla), para verla en "Desde los chats";
//  - una TASACIÓN nueva cuando el cliente quiere vender o alquilar lo suyo (intención TASACION);
//  - la BÚSQUEDA guardada cuando busca algo y no eligió ninguna propiedad (para el cruce con la cartera);
//  - un PRESUPUESTO en borrador cuando quiere negociar una propiedad puntual.
// No se repite: si esa charla ya tiene uno, no se agrega otro. Si falta correr sql_018, falla en silencio (queda en el log).
// Solo rutas de servidor.
import type { SupabaseClient } from "@supabase/supabase-js";
import { registrarError } from "@/lib/panel/logger";
import { busquedaDeInteres, operacionesDeLaRespuesta, type RespuestaBot } from "@/lib/chats/desdeLosChats";
import { POR_DEFECTO } from "@/lib/presupuestos/presupuesto";
import { tipoDeTexto, operacionDeTexto } from "@/lib/propiedades/traerDeLink";

export type CanalBot = "whatsapp" | "instagram" | "messenger" | "rodi";
type Prop = { id: string; codigo: string | null; titulo: string; barrio: string | null; operacion: string; precio: number | null; moneda: string; expensas: number | null; estado: string };

export async function registrarOperacionesDelBot(supabase: SupabaseClient, d: {
  respuesta: RespuestaBot; canal: CanalBot; conversacionId: string; nombre: string; telefono?: string | null; asesorId?: string | null; visitaId?: string | null;
}): Promise<void> {
  try {
    if (d.visitaId) {
      const { error } = await supabase.from("visitas").update({ canal_origen: d.canal, conversacion_id: d.conversacionId }).eq("id", d.visitaId);
      if (error) await supabase.from("visitas").update({ canal_origen: d.canal }).eq("id", d.visitaId);
    }
    const { data: cartera } = await supabase.from("propiedades").select("id, codigo, titulo, barrio, operacion, precio, moneda, expensas, estado").in("estado", ["disponible", "reservada"]).limit(1000);
    const props = (cartera ?? []) as Prop[];
    const ops = operacionesDeLaRespuesta(d.respuesta, props);
    const dd = d.respuesta.datos_detectados ?? {};
    const telefono = d.telefono && d.telefono !== "sin dato" ? d.telefono : null;

    if (ops.includes("tasacion")) {
      const { data: ya } = await supabase.from("tasaciones").select("id").eq("conversacion_id", d.conversacionId).limit(1).maybeSingle();
      if (!ya) {
        const texto = dd.interes ?? "";
        const operacion = operacionDeTexto(texto);
        const { error } = await supabase.from("tasaciones").insert({
          propietario_nombre: d.nombre.slice(0, 120), propietario_telefono: telefono, tipo: tipoDeTexto(texto), operacion: operacion === "temporario" ? "alquiler" : operacion,
          detalle: texto.trim().slice(0, 500) || null, moneda: operacion === "venta" ? "USD" : "ARS", estado: "nueva", asesor_id: d.asesorId || null,
          canal_origen: d.canal, conversacion_id: d.conversacionId,
        });
        if (error) registrarError("bot:tasacion", error, { conversacionId: d.conversacionId });
      }
    }

    if (ops.includes("busqueda") && dd.interes) {
      const b = busquedaDeInteres(dd.interes, dd.presupuesto);
      const { error } = await supabase.from("busquedas_lead").upsert({
        lead_origen: d.canal, lead_id: d.conversacionId, lead_nombre: d.nombre, lead_telefono: telefono, ...b,
        notas: `Lo anotó el bot: "${dd.interes.trim().slice(0, 160)}"`, activa: true, asesor_id: d.asesorId || null, updated_at: new Date().toISOString(),
      }, { onConflict: "empresa_id,lead_origen,lead_id" });
      if (error) registrarError("bot:busqueda", error, { conversacionId: d.conversacionId });
    }

    if (ops.includes("presupuesto") && dd.propiedad_codigo) {
      const p = props.find((x) => x.codigo?.toLowerCase() === dd.propiedad_codigo!.trim().toLowerCase());
      const { data: ya } = await supabase.from("presupuestos").select("id").eq("conversacion_id", d.conversacionId).limit(1).maybeSingle();
      if (p && !ya) {
        const tipo = p.operacion === "venta" ? "compra" : "alquiler";
        const { error } = await supabase.from("presupuestos").insert({
          tipo, cliente_nombre: d.nombre.slice(0, 120), cliente_telefono: telefono, propiedad_id: p.id,
          propiedad_descripcion: [p.titulo, p.barrio].filter(Boolean).join(", "), precio: p.precio ?? 0, moneda: p.moneda === "ARS" ? "ARS" : "USD",
          ...POR_DEFECTO[tipo], expensas: p.expensas ?? null,
          valido_hasta: new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10), estado: "borrador",
          canal_origen: d.canal, conversacion_id: d.conversacionId, asesor_id: d.asesorId || null,
          notas: "Lo armó el bot: quiere negociar el precio. Revisá los números y mandalo.",
        });
        if (error) registrarError("bot:presupuesto", error, { conversacionId: d.conversacionId });
      }
    }
  } catch (err) {
    registrarError("bot:operaciones", err, { conversacionId: d.conversacionId });
  }
}

// Lo que el bot deja armado en el panel cuando pasa la charla a un asesor ("Desde los chats", 13/12/2026, como en
// Automotora). Lo llaman las tres derivaciones: WhatsApp, chat de la web y Instagram/Messenger (lib/panel/botDespuesDelAgente.ts).
//  - la visita que acaba de agendar queda atada a la charla;
//  - si quiere vender o alquilar lo suyo, una tasación pendiente;
//  - si dijo qué busca y no eligió nada de la cartera, su búsqueda (entra al cruce automático);
//  - si quiere negociar una propiedad puntual, un presupuesto en borrador con los gastos habituales.
// Nunca repite: una tasación, una búsqueda y un presupuesto por charla. Si algo falla se anota y la charla sigue igual:
// esto es una ayuda, no puede romper la derivación. Solo servidor (cliente de la empresa).
import type { SupabaseClient } from "@supabase/supabase-js";
import { registrarError } from "@/lib/panel/logger";
import { busquedaDeTexto, leerPresupuesto, operacionTasacion, queArmaElBot, type CanalChat, type RespuestaBot } from "@/lib/desdeChats/desdeChats";
import { calcularPresupuesto, GASTOS_HABITUALES } from "@/lib/presupuestos/presupuesto";

export interface DatosDerivacion {
  canal: CanalChat;
  conversacionId: string;
  respuesta: RespuestaBot & { resumen_handoff?: string | null };
  nombre: string | null;
  telefono: string | null;
  asesorId: string | null;
  /** La visita que se acaba de crear en esta derivación (si hubo). */
  visitaId?: string | null;
}

type PropCartera = { id: string; codigo: string | null; estado: string; titulo: string | null; operacion: string; precio: number | null; moneda: string; barrio: string | null; ciudad: string | null };

export async function registrarDelBot(supabase: SupabaseClient, d: DatosDerivacion): Promise<void> {
  try {
    await armar(supabase, d);
  } catch (err) {
    registrarError(`bot:${d.canal}:desde-chats`, err, { conversacionId: d.conversacionId });
  }
}

async function armar(supabase: SupabaseClient, d: DatosDerivacion) {
  const { canal, conversacionId, respuesta, asesorId } = d;
  const datos = respuesta.datos_detectados ?? {};
  const nombre = d.nombre?.trim() || `Cliente de ${canal === "rodi" ? "la web" : canal}`;
  const telefono = d.telefono && d.telefono !== "sin dato" ? d.telefono : null;

  // La visita: se ata a la charla (la columna es de sql_018; si todavía no se corrió, no pasa nada).
  if (d.visitaId) {
    const { error } = await supabase.from("visitas").update({ conversacion_id: conversacionId }).eq("id", d.visitaId);
    if (error) registrarError(`bot:${canal}:visita-charla`, error, { conversacionId });
  }

  const { data: carteraCruda } = await supabase.from("propiedades").select("id, codigo, estado, titulo, operacion, precio, moneda, barrio, ciudad").limit(1000);
  const cartera = (carteraCruda ?? []) as PropCartera[];
  const arma = queArmaElBot(respuesta, cartera);
  const notas = respuesta.resumen_handoff?.trim() || datos.interes?.trim() || null;

  if (arma.includes("tasacion")) {
    const { data: ya } = await supabase.from("tasaciones").select("id").eq("conversacion_id", conversacionId).limit(1);
    if (!ya?.length) {
      const zonas = [...new Set(cartera.map((p) => p.barrio).filter((b): b is string => !!b))];
      const lectura = busquedaDeTexto(datos.interes ?? "", null, zonas);
      const { error } = await supabase.from("tasaciones").insert({
        propietario_nombre: nombre, propietario_telefono: telefono, operacion: operacionTasacion(datos.interes),
        tipo: lectura.tipos[0] ?? "departamento", barrio: lectura.zonas[0] ?? null,
        ambientes: lectura.ambientes_min, dormitorios: lectura.dormitorios_min,
        estado: "pendiente", canal_origen: canal, conversacion_id: conversacionId, asesor_id: asesorId, notas,
      });
      if (error) registrarError(`bot:${canal}:crear-tasacion`, error, { conversacionId });
    }
  }

  if (arma.includes("busqueda") && datos.interes) {
    const { data: ya } = await supabase.from("busquedas_lead").select("id").eq("lead_origen", canal).eq("lead_id", conversacionId).limit(1);
    if (!ya?.length) {
      const zonas = [...new Set(cartera.flatMap((p) => [p.barrio, p.ciudad]).filter((b): b is string => !!b))];
      const b = busquedaDeTexto(datos.interes, datos.presupuesto, zonas);
      const fila = {
        lead_origen: canal, lead_id: conversacionId, lead_nombre: nombre, lead_telefono: telefono,
        operacion: b.operacion, tipos: b.tipos, zonas: b.zonas, presupuesto_max: b.presupuesto_max, moneda: b.moneda,
        ambientes_min: b.ambientes_min, dormitorios_min: b.dormitorios_min, notas: datos.interes.slice(0, 500), asesor_id: asesorId,
      };
      let { error } = await supabase.from("busquedas_lead").insert({ ...fila, creada_por_bot: true });
      // Sin sql_018 no existe creada_por_bot: se guarda igual para el cruce.
      if (error && /creada_por_bot/.test(error.message ?? "")) ({ error } = await supabase.from("busquedas_lead").insert(fila));
      if (error) registrarError(`bot:${canal}:crear-busqueda`, error, { conversacionId });
    }
  }

  if (arma.includes("presupuesto") && datos.propiedad_codigo) {
    const prop = cartera.find((p) => p.codigo?.toLowerCase() === datos.propiedad_codigo!.trim().toLowerCase());
    if (prop?.precio) {
      const { data: ya } = await supabase.from("presupuestos").select("id").eq("conversacion_id", conversacionId).eq("propiedad_id", prop.id).limit(1);
      if (!ya?.length) {
        const operacion = prop.operacion === "venta" ? "venta" : "alquiler";
        const moneda = prop.moneda === "ARS" ? "ARS" : "USD";
        const g = operacion === "venta"
          ? { honorarios_pct: GASTOS_HABITUALES.venta.honorariosPct, escritura_pct: GASTOS_HABITUALES.venta.escrituraPct, sellos_pct: GASTOS_HABITUALES.venta.sellosPct, deposito_meses: null, meses_contrato: null }
          : { honorarios_pct: GASTOS_HABITUALES.alquiler.honorariosPct, escritura_pct: null, sellos_pct: null, deposito_meses: GASTOS_HABITUALES.alquiler.depositoMeses, meses_contrato: GASTOS_HABITUALES.alquiler.meses };
        const { total } = calcularPresupuesto({ operacion, precio: prop.precio, moneda, ...g });
        const ofrece = leerPresupuesto(datos.presupuesto, operacion);
        const { error } = await supabase.from("presupuestos").insert({
          cliente_nombre: nombre, cliente_telefono: telefono, propiedad_id: prop.id,
          propiedad_descripcion: [prop.codigo, prop.titulo].filter(Boolean).join(" · ") || null,
          operacion, precio: prop.precio, moneda, ...g, total, estado: "borrador",
          canal_origen: canal, conversacion_id: conversacionId, asesor_id: asesorId,
          notas: [ofrece ? `El cliente habló de ${ofrece.moneda} ${ofrece.monto.toLocaleString("es-AR")}.` : null, notas].filter(Boolean).join(" ") || null,
        });
        if (error) registrarError(`bot:${canal}:crear-presupuesto`, error, { conversacionId });
      }
    }
  }
}

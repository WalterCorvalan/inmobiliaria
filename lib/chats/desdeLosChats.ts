// Lo que sale solo de las charlas (13/12/2026; en Automotora es "Desde los chats", del CRM de Pfaffen: "que a través de las
// conversaciones se creen operaciones como visitas, permutas, solicitudes desde la web o del chat").
//  - Qué arma el sistema con lo que entendió el bot (operacionesDeLaRespuesta), para los webhooks.
//  - La lista unificada de todo lo que entró por los chats y la web, para la pantalla "Desde los chats".
// Funciones puras con test.
import { operacionDeTexto, tipoDeTexto } from "@/lib/propiedades/traerDeLink";

export const TIPOS_ITEM = ["visita", "tasacion", "busqueda", "presupuesto", "solicitud"] as const;
export type TipoItem = (typeof TIPOS_ITEM)[number];
export const TIPO_ITEM_LABEL: Record<TipoItem, string> = {
  visita: "Visita", tasacion: "Tasación", busqueda: "Búsqueda", presupuesto: "Presupuesto", solicitud: "Pedido de la web",
};

export const CANALES_CHAT = ["whatsapp", "instagram", "messenger", "rodi"] as const;
export const CANAL_LABEL: Record<string, string> = { whatsapp: "WhatsApp", instagram: "Instagram", messenger: "Messenger", rodi: "Chat de la web", web: "Formulario de la web", manual: "Cargado a mano" };

export interface RespuestaBot {
  intencion?: string | null;
  datos_detectados?: { interes?: string | null; presupuesto?: string | null; dia_visita?: string | null; horario_visita?: string | null; propiedad_codigo?: string | null } | null;
}
type PropiedadBot = { codigo: string | null; estado: string };

/** Qué arma el sistema con esta respuesta del bot: visita (ya se hacía), tasación, búsqueda y presupuesto en borrador. */
export function operacionesDeLaRespuesta(r: RespuestaBot, propiedades: PropiedadBot[]): TipoItem[] {
  const d = r.datos_detectados ?? {};
  const out: TipoItem[] = [];
  if (d.dia_visita && d.horario_visita) out.push("visita");
  if (r.intencion === "TASACION") return [...out, "tasacion"];
  const prop = d.propiedad_codigo ? propiedades.find((p) => p.codigo?.toLowerCase() === d.propiedad_codigo!.trim().toLowerCase()) : null;
  if (prop && r.intencion === "NEGOCIAR") out.push("presupuesto");
  // Busca algo y no eligió ninguna propiedad puntual: queda anotado qué busca, para el cruce con la cartera.
  if (!prop && d.interes?.trim() && /[a-záéíóú]{4,}/i.test(d.interes)) out.push("busqueda");
  return out;
}

/** Presupuesto que dijo el cliente ("hasta 120 mil dólares", "USD 118.000", "700 mil pesos") como número y moneda. */
export function leerPresupuesto(texto: string | null | undefined): { monto: number; moneda: "USD" | "ARS" } | null {
  if (!texto) return null;
  const t = texto.toLowerCase().replace(/\s+/g, " ");
  const m = t.match(/(\d+(?:[.,]\d+)*)\s*(millones|millon|mil|k|palos|m\b)?/);
  if (!m) return null;
  let n = Number(m[1].replace(/\.(?=\d{3}\b)/g, "").replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return null;
  const mult = m[2];
  if (mult === "mil" || mult === "k") n *= 1_000;
  if (mult === "millones" || mult === "millon" || mult === "palos" || mult === "m") n *= 1_000_000;
  // Sin moneda: lo que pasa de 400 mil es en pesos (un alquiler); menos, dólares (una compra).
  const usd = /usd|u\$s|dolar|dólar|verdes/.test(t) || (!/\$|peso/.test(t) && n < 400_000);
  return { monto: Math.round(n), moneda: usd ? "USD" : "ARS" };
}

/** Búsqueda para el cruce armada con lo que dijo el cliente ("depto de 2 ambientes en alquiler, hasta 700 mil"). */
export function busquedaDeInteres(interes: string, presupuesto?: string | null) {
  const t = interes.toLowerCase();
  const tipo = tipoDeTexto(t);
  const amb = t.match(/(\d{1,2})\s*amb/);
  const p = leerPresupuesto(presupuesto ?? interes);
  const operacion = operacionDeTexto(t) === "venta" && !/compr|venta|vend/.test(t) && p?.moneda === "ARS" ? "alquiler" : operacionDeTexto(t) === "temporario" ? "alquiler" : operacionDeTexto(t);
  return {
    operacion: operacion as "venta" | "alquiler", tipos: tipo === "otro" ? [] : [tipo], zonas: [] as string[],
    presupuesto_max: p?.monto ?? null, moneda: p?.moneda ?? (operacion === "venta" ? "USD" : "ARS"), ambientes_min: amb ? Number(amb[1]) : null,
  };
}

export interface ItemChat {
  id: string;
  tipo: TipoItem;
  cliente: string;
  telefono: string | null;
  canal: string;
  titulo: string;
  detalle: string | null;
  estado: string;
  fecha: string;
  /** Pantalla donde se trabaja. */
  href: string;
  /** Charla de donde salió (si hay). */
  hrefCharla: string | null;
}

const esDeChat = (canal: unknown) => typeof canal === "string" && (CANALES_CHAT as readonly string[]).includes(canal);
/** Algunas tablas guardan "WhatsApp" o "Web": todo a minúscula y el chat de la web es "rodi". */
export const canalDe = (v: unknown) => {
  const c = String(v ?? "").trim().toLowerCase();
  return c === "web" || c === "chat de la web" ? "rodi" : c;
};

type Fila = Record<string, unknown> & { id: string };
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
/** "2026-12-14" → "lun 14/12". */
export const diaCorto = (iso: string | null) => {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null;
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  return `${DIAS[d.getUTCDay()]} ${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
};
const s = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const charla = (canal: string, conv: unknown) => (s(conv) ? `/panel/${canal}?conversacion=${conv}` : null);
const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });

export const TIPO_SOLICITUD = ["tasacion", "visita", "consulta", "credito"] as const;
export type TipoSolicitud = (typeof TIPO_SOLICITUD)[number];
export const TIPO_SOLICITUD_LABEL: Record<TipoSolicitud, string> = {
  tasacion: "Quiere tasar su propiedad", visita: "Pidió una visita", consulta: "Consulta por una propiedad", credito: "Consulta por crédito hipotecario",
};

/** Junta lo que entró por los chats y la web, de lo más nuevo a lo más viejo. Lo cargado a mano no va. */
export function unificar(t: { visitas?: Fila[]; tasaciones?: Fila[]; busquedas?: Fila[]; presupuestos?: Fila[]; solicitudes?: Fila[] }): ItemChat[] {
  const out: ItemChat[] = [];
  for (const v of t.visitas ?? []) {
    const canal = canalDe(v.canal_origen);
    if (!esDeChat(canal)) continue;
    out.push({
      id: v.id, tipo: "visita", cliente: s(v.nombre_cliente) ?? "Cliente", telefono: s(v.telefono_cliente), canal,
      titulo: `Visita${s(v.propiedad_codigo) ? ` · ${v.propiedad_codigo}` : ""}`, detalle: [diaCorto(s(v.fecha_visita)), s(v.horario_visita)?.slice(0, 5), s(v.sucursal)].filter(Boolean).join(" · ") || null,
      estado: s(v.estado) ?? "Pendiente", fecha: s(v.created_at) ?? "", href: "/panel/visitas", hrefCharla: charla(canal, v.conversacion_id),
    });
  }
  for (const x of t.tasaciones ?? []) {
    const canal = canalDe(x.canal_origen);
    if (!esDeChat(canal)) continue;
    const donde = [s(x.direccion), s(x.barrio)].filter(Boolean).join(", ");
    out.push({
      id: x.id, tipo: "tasacion", cliente: s(x.propietario_nombre) ?? "Dueño", telefono: s(x.propietario_telefono), canal,
      titulo: `Quiere ${x.operacion === "venta" ? "vender" : "alquilar"} su ${s(x.tipo) ?? "propiedad"}${donde ? ` en ${donde}` : ""}`, detalle: s(x.detalle),
      estado: s(x.estado) ?? "nueva", fecha: s(x.created_at) ?? "", href: `/panel/tasaciones?ver=${x.id}`, hrefCharla: charla(canal, x.conversacion_id),
    });
  }
  for (const b of t.busquedas ?? []) {
    const canal = canalDe(b.lead_origen);
    if (!esDeChat(canal) || b.activa === false) continue;
    const tipos = Array.isArray(b.tipos) && b.tipos.length ? (b.tipos as string[]).join(" o ") : "propiedad";
    const zonas = Array.isArray(b.zonas) && b.zonas.length ? ` en ${(b.zonas as string[]).slice(0, 3).join(", ")}` : "";
    const tope = Number(b.presupuesto_max) > 0 ? `Hasta ${b.moneda === "USD" ? "USD " : "$ "}${miles.format(Number(b.presupuesto_max))}` : null;
    out.push({
      id: b.id, tipo: "busqueda", cliente: s(b.lead_nombre) ?? "Cliente", telefono: s(b.lead_telefono), canal,
      titulo: `Busca ${tipos} en ${b.operacion === "venta" ? "venta" : "alquiler"}${zonas}`, detalle: [tope, s(b.notas)].filter(Boolean).join(" · ") || null,
      estado: "activa", fecha: s(b.created_at) ?? "", href: `/panel/${canal}?conversacion=${b.lead_id}`, hrefCharla: charla(canal, b.lead_id),
    });
  }
  for (const p of t.presupuestos ?? []) {
    const canal = canalDe(p.canal_origen);
    if (!esDeChat(canal)) continue;
    out.push({
      id: p.id, tipo: "presupuesto", cliente: s(p.cliente_nombre) ?? "Cliente", telefono: s(p.cliente_telefono), canal,
      titulo: `Presupuesto de ${p.tipo === "alquiler" ? "alquiler" : "compra"} · ${s(p.propiedad_descripcion) ?? "propiedad"}`, detalle: s(p.notas),
      estado: s(p.estado) ?? "borrador", fecha: s(p.created_at) ?? "", href: `/panel/presupuestos?ver=${p.id}`, hrefCharla: charla(canal, p.conversacion_id),
    });
  }
  for (const w of t.solicitudes ?? []) {
    out.push({
      id: w.id, tipo: "solicitud", cliente: s(w.nombre) ?? "Visitante", telefono: s(w.telefono), canal: "web",
      titulo: TIPO_SOLICITUD_LABEL[String(w.tipo) as TipoSolicitud] ?? "Pedido de la web", detalle: s(w.mensaje), estado: s(w.estado) ?? "nueva",
      fecha: s(w.created_at) ?? "", href: "/panel/desde-los-chats", hrefCharla: null,
    });
  }
  return out.filter((o) => o.fecha).sort((a, b) => b.fecha.localeCompare(a.fecha));
}

/** Cuántas de cada tipo, y cuántas en los últimos `dias` días. */
export function resumenItems(items: Pick<ItemChat, "tipo" | "fecha">[], hoy = new Date(), dias = 7) {
  const desde = hoy.getTime() - dias * 86_400_000;
  const porTipo = Object.fromEntries(TIPOS_ITEM.map((t) => [t, 0])) as Record<TipoItem, number>;
  let recientes = 0;
  for (const o of items) {
    porTipo[o.tipo]++;
    if (Date.parse(o.fecha) >= desde) recientes++;
  }
  return { total: items.length, recientes, porTipo };
}

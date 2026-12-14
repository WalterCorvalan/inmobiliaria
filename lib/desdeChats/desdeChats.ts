// "Desde los chats" (13/12/2026, Walter: lo mismo que en Automotora). Lo que el bot deja armado cuando pasa la charla a un
// asesor, y una sola lista con todo lo que entró por los chats:
//  - VISITA: dio día y horario (ya se agendaba; ahora queda atada a la charla);
//  - TASACIÓN: quiere vender o alquilar su propiedad;
//  - BÚSQUEDA: dice qué busca y no eligió ninguna de la cartera (queda en "Qué busca" del lead y entra al cruce automático);
//  - PRESUPUESTO: quiere negociar o saber cuánto necesita para una propiedad puntual.
// Funciones puras con test; lo que escribe en la base está en lib/desdeChats/registrarDelBot.ts.
import type { TipoPropiedad } from "@/lib/propiedades/propiedades";

export const TIPOS_DESDE_CHAT = ["visita", "tasacion", "busqueda", "presupuesto"] as const;
export type TipoDesdeChat = (typeof TIPOS_DESDE_CHAT)[number];
export const TIPO_DESDE_CHAT_LABEL: Record<TipoDesdeChat, string> = {
  visita: "Visita", tasacion: "Tasación", busqueda: "Búsqueda", presupuesto: "Presupuesto",
};
export const CANALES_CHAT = ["whatsapp", "instagram", "messenger", "rodi"] as const;
export type CanalChat = (typeof CANALES_CHAT)[number];
export const CANAL_LABEL: Record<string, string> = { whatsapp: "WhatsApp", instagram: "Instagram", messenger: "Messenger", rodi: "Chat de la web", manual: "Cargado a mano" };

export interface RespuestaBot {
  intencion?: string | null;
  datos_detectados?: {
    interes?: string | null; presupuesto?: string | null; dia_visita?: string | null; horario_visita?: string | null; propiedad_codigo?: string | null;
  } | null;
}
type PropiedadCartera = { codigo: string | null; estado: string };

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Qué deja armado el bot con esta respuesta. */
export function queArmaElBot(r: RespuestaBot, cartera: PropiedadCartera[]): TipoDesdeChat[] {
  const d = r.datos_detectados ?? {};
  const out: TipoDesdeChat[] = [];
  if (d.dia_visita && d.horario_visita) out.push("visita");
  if (r.intencion === "TASACION") out.push("tasacion");
  const prop = d.propiedad_codigo ? cartera.find((p) => p.codigo?.toLowerCase() === d.propiedad_codigo!.trim().toLowerCase()) : null;
  if (prop && r.intencion === "NEGOCIAR") out.push("presupuesto");
  if (!prop && r.intencion !== "TASACION" && d.interes?.trim() && /[a-z]{3,}/i.test(d.interes) && busquedaDeTexto(d.interes, d.presupuesto, []).util) out.push("busqueda");
  return out;
}

/** "hasta 120 mil dólares", "USD 95.000", "700 mil pesos", "1,5 millones" → número y moneda. Sin moneda: menos de 2 millones es USD si es venta. */
export function leerPresupuesto(texto: string | null | undefined, operacion: "venta" | "alquiler" = "venta"): { monto: number; moneda: "USD" | "ARS" } | null {
  if (!texto) return null;
  const t = sinTildes(texto).replace(/\s+/g, " ");
  const m = t.match(/(\d+(?:[.,]\d+)*)\s*(millones|millon|mil|k|palos|lucas|m\b)?/);
  if (!m) return null;
  const crudo = m[1];
  let n = Number(/[.,]\d{3}\b/.test(crudo) && !/[.,]\d{1,2}$/.test(crudo) ? crudo.replace(/[.,]/g, "") : crudo.replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return null;
  const mult = m[2];
  if (mult === "mil" || mult === "k" || mult === "lucas") n *= 1_000;
  if (mult === "millones" || mult === "millon" || mult === "palos" || mult === "m") n *= 1_000_000;
  const dicePesos = /\$(?!s)|peso|ars|lucas/.test(t) && !/u\$s|usd/.test(t);
  const diceDolares = /usd|u\$s|dolar|verdes/.test(t);
  const moneda = diceDolares ? "USD" : dicePesos ? "ARS" : operacion === "venta" && n < 2_000_000 ? "USD" : "ARS";
  return { monto: Math.round(n), moneda };
}

export interface BusquedaDeTexto {
  operacion: "venta" | "alquiler";
  tipos: TipoPropiedad[];
  zonas: string[];
  presupuesto_max: number | null;
  moneda: "USD" | "ARS";
  ambientes_min: number | null;
  dormitorios_min: number | null;
  /** Si dice algo concreto (tipo, zona, ambientes o presupuesto): si no, no vale la pena guardarla. */
  util: boolean;
}

const TIPOS_TEXTO: [RegExp, TipoPropiedad][] = [
  [/\bph\b/, "ph"], [/departamento|depto|monoambiente|dpto/, "departamento"], [/\bcasa|chalet/, "casa"], [/terreno|lote/, "terreno"],
  [/\blocal\b/, "local"], [/oficina|consultorio/, "oficina"], [/cochera/, "cochera"],
];

/** Lee "busco un 3 ambientes en Belgrano o Núñez para comprar, hasta 150 mil" con los barrios que tiene la cartera. */
export function busquedaDeTexto(interes: string, presupuesto: string | null | undefined, zonasConocidas: string[]): BusquedaDeTexto {
  const t = sinTildes(interes);
  const operacion = /alquil|rentar|renta\b/.test(t) ? "alquiler" : "venta";
  const tipos = [...new Set(TIPOS_TEXTO.filter(([re]) => re.test(t)).map(([, tipo]) => tipo))];
  const zonas = zonasConocidas.filter((z) => z.trim() && t.includes(sinTildes(z)));
  const amb = /monoambiente/.test(t) ? 1 : Number(t.match(/(\d)\s*amb/)?.[1]) || null;
  const dorm = Number(t.match(/(\d)\s*(?:dorm|habitac|cuartos?)/)?.[1]) || null;
  const p = leerPresupuesto(presupuesto || (/(hasta|presupuesto|usd|u\$s|dolar|\$|mil|millon)/.test(t) ? interes : null), operacion);
  return {
    operacion, tipos, zonas, presupuesto_max: p?.monto ?? null, moneda: p?.moneda ?? (operacion === "venta" ? "USD" : "ARS"),
    ambientes_min: amb, dormitorios_min: dorm, util: tipos.length > 0 || zonas.length > 0 || !!amb || !!dorm || !!p,
  };
}

/** Qué quiere hacer el dueño que pide tasación. */
export const operacionTasacion = (texto: string | null | undefined): "venta" | "alquiler" => (/alquil/.test(sinTildes(texto ?? "")) ? "alquiler" : "venta");

// ---------- La lista unificada ----------
export interface ItemDesdeChat {
  id: string;
  tipo: TipoDesdeChat;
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

type FilaLibre = Record<string, unknown> & { id: string };
const s = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
/** El bot guarda "WhatsApp" o "Web" en algunas tablas: todo a minúscula y "web" es el chat de la web ("rodi"). */
export const canalDe = (v: unknown) => {
  const c = String(v ?? "").trim().toLowerCase();
  return c === "web" || c === "chat de la web" ? "rodi" : c;
};
const esDeChat = (c: string) => (CANALES_CHAT as readonly string[]).includes(c);
const charla = (canal: string, conv: unknown) => (s(conv) ? `/panel/${canal}?conversacion=${conv}` : null);
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
/** "2026-12-14" → "lun 14/12". */
export const diaCorto = (iso: string | null) => {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null;
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  return `${DIAS[d.getUTCDay()]} ${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
};
const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const plata = (n: unknown, m: unknown) => (Number(n) > 0 ? `${m === "ARS" ? "$" : "USD"} ${miles.format(Number(n))}` : null);

/** Junta todo lo que entró por los chats, de lo más nuevo a lo más viejo. Lo cargado a mano no va. */
export function unificarDesdeChats(t: { visitas?: FilaLibre[]; tasaciones?: FilaLibre[]; busquedas?: FilaLibre[]; presupuestos?: FilaLibre[] }): ItemDesdeChat[] {
  const out: ItemDesdeChat[] = [];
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
    out.push({
      id: x.id, tipo: "tasacion", cliente: s(x.propietario_nombre) ?? "Propietario", telefono: s(x.propietario_telefono), canal,
      titulo: `Tasar para ${x.operacion === "alquiler" ? "alquilar" : "vender"}${s(x.direccion) ? ` · ${x.direccion}` : s(x.barrio) ? ` · ${x.barrio}` : ""}`, detalle: s(x.notas),
      estado: s(x.estado) ?? "pendiente", fecha: s(x.created_at) ?? "", href: `/panel/tasaciones?abrir=${x.id}`, hrefCharla: charla(canal, x.conversacion_id),
    });
  }
  for (const b of t.busquedas ?? []) {
    const canal = canalDe(b.lead_origen);
    if (!esDeChat(canal) || !b.creada_por_bot) continue;
    const tipos = Array.isArray(b.tipos) ? (b.tipos as string[]) : [];
    const zonas = Array.isArray(b.zonas) ? (b.zonas as string[]) : [];
    out.push({
      id: b.id, tipo: "busqueda", cliente: s(b.lead_nombre) ?? "Cliente", telefono: s(b.lead_telefono), canal,
      titulo: `Busca ${tipos.length ? tipos.join(" o ") : "propiedad"} para ${b.operacion === "alquiler" ? "alquilar" : "comprar"}`,
      detalle: [zonas.join(", ") || null, b.ambientes_min ? `${b.ambientes_min}+ amb.` : null, plata(b.presupuesto_max, b.moneda) ? `hasta ${plata(b.presupuesto_max, b.moneda)}` : null].filter(Boolean).join(" · ") || s(b.notas),
      estado: b.activa === false ? "pausada" : "activa", fecha: s(b.created_at) ?? "", href: charla(canal, b.lead_id) ?? "/panel/leads", hrefCharla: charla(canal, b.lead_id),
    });
  }
  for (const p of t.presupuestos ?? []) {
    const canal = canalDe(p.canal_origen);
    if (!esDeChat(canal)) continue;
    out.push({
      id: p.id, tipo: "presupuesto", cliente: s(p.cliente_nombre) ?? "Cliente", telefono: s(p.cliente_telefono), canal,
      titulo: `Presupuesto · ${s(p.propiedad_descripcion) ?? "propiedad"}`, detalle: s(p.notas),
      estado: s(p.estado) ?? "borrador", fecha: s(p.created_at) ?? "", href: `/panel/presupuestos?abrir=${p.id}`, hrefCharla: charla(canal, p.conversacion_id),
    });
  }
  return out.filter((o) => o.fecha).sort((a, b) => b.fecha.localeCompare(a.fecha));
}

/** Cuántas de cada tipo y cuántas en los últimos `dias` días. */
export function resumenDesdeChats(items: Pick<ItemDesdeChat, "tipo" | "fecha">[], hoy = new Date(), dias = 7) {
  const desde = hoy.getTime() - dias * 86_400_000;
  const porTipo = Object.fromEntries(TIPOS_DESDE_CHAT.map((t) => [t, 0])) as Record<TipoDesdeChat, number>;
  let recientes = 0;
  for (const o of items) {
    porTipo[o.tipo]++;
    if (Date.parse(o.fecha) >= desde) recientes++;
  }
  return { total: items.length, recientes, porTipo };
}

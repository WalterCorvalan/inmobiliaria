// Ficha completa de la propiedad (13/12/2026, pedido de Walter: traer a Inmobiliaria lo que Automotora sumó del CRM de
// Pfaffen, adaptado al rubro). Una inmobiliaria no compra la propiedad: gana honorarios. Por eso la cuenta es honorarios
// esperados contra lo que gastó en venderla (portales, fotos, cartel, planos...). Pesos y dólares nunca se suman.
// Funciones puras con test; la pantalla es app/panel/propiedades/[id].
import type { Moneda, Operacion } from "./propiedades";

export const CATEGORIAS_GASTO = ["portales", "fotos", "cartel", "documentacion", "mantenimiento", "otro"] as const;
export type CategoriaGasto = (typeof CATEGORIAS_GASTO)[number];
export const CATEGORIA_GASTO_LABEL: Record<CategoriaGasto, string> = {
  portales: "Avisos y portales", fotos: "Fotos, video y plano", cartel: "Cartel y folletos", documentacion: "Planos e informes", mantenimiento: "Limpieza y arreglos", otro: "Otro",
};

export interface GastoPropiedad { id: string; propiedad_id: string; fecha: string; categoria: CategoriaGasto; detalle: string; monto: number; moneda: Moneda; created_at?: string }
export interface CambioPrecio { id: string; propiedad_id: string; precio_anterior: number | null; precio_nuevo: number; moneda: Moneda; usuario_id?: string | null; created_at: string }

/** Honorarios de costumbre: 3 % en venta (la parte del vendedor), un mes en alquiler y 10 % del total en temporario. */
export const HONORARIOS_PCT_POR_DEFECTO: Record<Operacion, number> = { venta: 3, alquiler: 100, temporario: 10 };

export interface Honorarios { monto: number; moneda: Moneda; base: string }

/**
 * Cuánto cobraría la inmobiliaria si cierra la propiedad al precio publicado.
 * - Venta: porcentaje del precio (por defecto 3 %).
 * - Alquiler: porcentaje de UN mes (100 % = un mes de alquiler).
 * - Temporario: porcentaje del precio publicado (noche, semana o mes).
 * Un monto fijo cargado a mano gana sobre el porcentaje.
 */
export function honorariosEsperados(p: { operacion: Operacion; precio: number | null; moneda: Moneda; honorarios_pct?: number | null; honorarios_monto?: number | null }): Honorarios | null {
  if (p.honorarios_monto && p.honorarios_monto > 0) return { monto: Math.round(Number(p.honorarios_monto)), moneda: p.moneda, base: "Monto acordado con el dueño" };
  if (!p.precio || p.precio <= 0) return null;
  const pct = p.honorarios_pct != null && p.honorarios_pct >= 0 ? Number(p.honorarios_pct) : HONORARIOS_PCT_POR_DEFECTO[p.operacion];
  const monto = Math.round((Number(p.precio) * pct) / 100);
  const pctTexto = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(pct);
  const base = p.operacion === "alquiler"
    ? pct === 100 ? "Un mes de alquiler" : `${pctTexto} % de un mes de alquiler`
    : `${pctTexto} % del precio${p.operacion === "temporario" ? " publicado" : ""}`;
  return { monto, moneda: p.moneda, base };
}

export interface CuentaMoneda { honorarios: number; gastos: number; resultado: number }
export interface Rentabilidad {
  /** Pesos y dólares nunca se suman: cada moneda tiene su cuenta. */
  porMoneda: Partial<Record<Moneda, CuentaMoneda>>;
  /** Qué parte de los honorarios se va en gastos (solo si todo está en la misma moneda). */
  gastosSobreHonorariosPct: number | null;
  gastosPorCategoria: { categoria: CategoriaGasto; moneda: Moneda; total: number }[];
  honorarios: Honorarios | null;
}

export function rentabilidad(
  p: { operacion: Operacion; precio: number | null; moneda: Moneda; honorarios_pct?: number | null; honorarios_monto?: number | null },
  gastos: Pick<GastoPropiedad, "categoria" | "monto" | "moneda">[],
): Rentabilidad {
  const porMoneda: Partial<Record<Moneda, CuentaMoneda>> = {};
  const cuenta = (m: Moneda) => (porMoneda[m] ??= { honorarios: 0, gastos: 0, resultado: 0 });
  const h = honorariosEsperados(p);
  if (h) cuenta(h.moneda).honorarios += h.monto;
  const cat = new Map<string, { categoria: CategoriaGasto; moneda: Moneda; total: number }>();
  for (const g of gastos) {
    const monto = Number(g.monto);
    if (!Number.isFinite(monto) || monto < 0) continue;
    cuenta(g.moneda).gastos += monto;
    const k = `${g.categoria}|${g.moneda}`;
    const fila = cat.get(k) ?? { categoria: g.categoria, moneda: g.moneda, total: 0 };
    fila.total += monto;
    cat.set(k, fila);
  }
  for (const c of Object.values(porMoneda)) c!.resultado = c!.honorarios - c!.gastos;
  const monedas = Object.keys(porMoneda);
  const c = h ? porMoneda[h.moneda] : undefined;
  const gastosSobreHonorariosPct = monedas.length === 1 && c && c.honorarios > 0 ? Math.round((c.gastos / c.honorarios) * 1000) / 10 : null;
  return { porMoneda, gastosSobreHonorariosPct, gastosPorCategoria: [...cat.values()].sort((a, b) => b.total - a.total), honorarios: h };
}

/** Cuántas veces se bajó el precio y cuánto en total (solo cambios en la misma moneda). */
export function resumenPrecios(cambios: Pick<CambioPrecio, "precio_anterior" | "precio_nuevo" | "moneda" | "created_at">[], moneda: Moneda) {
  let bajas = 0, subas = 0, bajado = 0;
  for (const c of cambios) {
    if (c.moneda !== moneda || c.precio_anterior == null) continue;
    const d = Number(c.precio_nuevo) - Number(c.precio_anterior);
    if (d < 0) { bajas++; bajado += -d; } else if (d > 0) subas++;
  }
  const primero = [...cambios].filter((c) => c.moneda === moneda).sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
  return { bajas, subas, bajado, primerPrecio: primero ? Number(primero.precio_anterior ?? primero.precio_nuevo) : null };
}

/** Puntos para el gráfico de precio: cada cambio en la moneda actual, y el precio de hoy al final. */
export function puntosPrecio(cambios: Pick<CambioPrecio, "precio_anterior" | "precio_nuevo" | "moneda" | "created_at">[], moneda: Moneda, precioHoy: number | null, hoy: string): { fecha: string; precio: number }[] {
  const out = [...cambios].filter((c) => c.moneda === moneda).sort((a, b) => a.created_at.localeCompare(b.created_at)).map((c) => ({ fecha: c.created_at.slice(0, 10), precio: Number(c.precio_nuevo) }));
  if (precioHoy && precioHoy > 0 && (!out.length || out[out.length - 1].precio !== precioHoy)) out.push({ fecha: hoy, precio: precioHoy });
  if (out.length === 1) out.unshift({ ...out[0] });
  return out;
}

export type TipoEvento = "alta" | "precio" | "aviso" | "consulta" | "visita" | "reserva" | "operacion" | "gasto" | "presupuesto" | "tasacion";
export interface EventoPropiedad { fecha: string; tipo: TipoEvento; titulo: string; detalle?: string | null; href?: string | null }

/** Todo lo que le pasó a la propiedad, de lo más nuevo a lo más viejo (sin repetidos exactos). */
export function lineaDeTiempo(eventos: EventoPropiedad[]): EventoPropiedad[] {
  const vistos = new Set<string>();
  return eventos
    .filter((e) => e.fecha && !Number.isNaN(Date.parse(e.fecha)))
    .filter((e) => {
      const k = `${e.tipo}|${e.fecha}|${e.titulo}`;
      if (vistos.has(k)) return false;
      vistos.add(k);
      return true;
    })
    .sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha));
}

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** ¿El texto de una charla nombra esta propiedad? Por su código ("V201") o por el tipo y el barrio ("casa ... Banfield"). */
export function charlaNombraPropiedad(texto: string, p: { codigo: string | null; tipo: string; barrio: string | null }): boolean {
  const t = sinTildes(texto);
  if (!t.trim()) return false;
  if (p.codigo && new RegExp(`\\b${sinTildes(p.codigo).replace(/[^a-z0-9]/g, "")}\\b`).test(t)) return true;
  if (!p.barrio) return false;
  const barrio = sinTildes(p.barrio);
  const tipo = p.tipo === "departamento" ? /\b(depto|departamento|ambientes?|monoambiente)\b/ : p.tipo === "ph" ? /\bph\b/ : new RegExp(`\\b${sinTildes(p.tipo)}`);
  return t.includes(barrio) && tipo.test(t);
}

/** Informe para el dueño por WhatsApp: cuánta gente vio el aviso, cuántos consultaron y cuántos la visitaron. */
export function textoInformeDuenio(d: {
  duenio: string | null; titulo: string; inmobiliaria: string; dias: number;
  vistas: number; consultas: number; visitas: number; proximaVisita?: string | null; sugerencia?: string | null;
}): string {
  const nombre = (d.duenio ?? "").trim().split(/\s+/)[0];
  const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
  const lineas = [
    `¡Hola${nombre ? ` ${nombre}` : ""}! Te paso cómo viene tu propiedad (${d.titulo}) en ${d.inmobiliaria}:`,
    "",
    `👀 ${miles.format(d.vistas)} personas vieron los avisos`,
    `💬 ${miles.format(d.consultas)} consultas`,
    `🏠 ${d.visitas} ${d.visitas === 1 ? "visita" : "visitas"}`,
    `📅 ${d.dias} días publicada`,
  ];
  if (d.proximaVisita) lineas.push("", `Próxima visita: ${d.proximaVisita}.`);
  if (d.sugerencia) lineas.push("", d.sugerencia);
  lineas.push("", "Cualquier duda, escribime.");
  return lineas.join("\n");
}

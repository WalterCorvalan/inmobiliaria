// Valor de mercado de una propiedad (13/12/2026; idea del "precio de mercado" del CRM de Pfaffen, llevada al rubro).
// Junta publicaciones parecidas (mismo tipo, misma operación, mismo barrio) y saca cuánto se pide por metro cuadrado:
// mínimo, mediana y máximo, a cuánto conviene publicarla y un rango de tasación. Sirve para la ficha de la propiedad, para
// las tasaciones (captar una propiedad nueva) y para el presupuesto. Funciones puras con test.

export type MonedaMercado = "USD" | "ARS";

export interface Comparable {
  sitio: string; // "Mercado Libre", "Zonaprop"...
  titulo: string;
  barrio: string | null;
  m2: number | null;
  ambientes: number | null;
  precio: number;
  moneda: MonedaMercado;
  url: string | null;
}

export interface BusquedaMercado {
  tipo: string; // departamento, casa, ph...
  operacion: "venta" | "alquiler" | "temporario";
  barrio: string;
  ciudad?: string | null;
  m2?: number | null;
  ambientes?: number | null;
}

export interface ResumenMercado {
  moneda: MonedaMercado;
  cantidad: number;
  /** Publicaciones que no entraron en la cuenta: otra moneda, sin metros o un precio por m² que no tiene sentido. */
  descartadas: number;
  m2Minimo: number;
  m2Maximo: number;
  /** Precio por m² del medio (la mitad pide menos, la mitad más). */
  m2Mediana: number;
  /** Valor sugerido para publicar: mediana por m² × los metros de la propiedad. null si no se saben los metros. */
  valorSugerido: number | null;
  /** Rango de tasación: ±6 % alrededor del sugerido. */
  rango: { desde: number; hasta: number } | null;
  /** A cuánto suele cerrarse: en venta se negocia (−6 % del publicado); en alquiler casi no. */
  cierreEstimado: number | null;
  sitios: { sitio: string; cantidad: number }[];
}

/** Lo que se suele bajar al cerrar una venta respecto del precio publicado. */
export const DESCUENTO_CIERRE_VENTA_PCT = 6;
export const RANGO_TASACION_PCT = 6;

const redondear = (n: number, moneda: MonedaMercado) => {
  const paso = moneda === "USD" ? (n >= 20_000 ? 500 : 10) : n >= 1_000_000 ? 10_000 : 1_000;
  return Math.round(n / paso) * paso;
};

export function mediana(numeros: number[]): number {
  if (!numeros.length) return 0;
  const o = [...numeros].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
}

/** La moneda en la que más se publica (venta casi siempre en dólares; alquiler casi siempre en pesos). */
export function monedaPrincipal(lista: Pick<Comparable, "moneda">[], operacion?: BusquedaMercado["operacion"]): MonedaMercado {
  const usd = lista.filter((c) => c.moneda === "USD").length;
  if (usd === lista.length - usd) return operacion === "venta" ? "USD" : "ARS";
  return usd > lista.length - usd ? "USD" : "ARS";
}

/** Las publicaciones que sirven: misma moneda, con metros, tamaño parecido (±40 %) y sin precios por m² absurdos. */
export function filtrarComparables(lista: Comparable[], b: BusquedaMercado, moneda: MonedaMercado): Comparable[] {
  const conM2 = lista.filter((c) => c.moneda === moneda && c.precio > 0 && c.m2 && c.m2 >= 10 && (!b.m2 || (c.m2 >= b.m2 * 0.6 && c.m2 <= b.m2 * 1.4)));
  const med = mediana(conM2.map((c) => c.precio / c.m2!));
  // Afuera lo que está a menos de la mitad o a más del doble de la mediana por m²: suele ser un error de tipeo o una cochera.
  return conM2.filter((c) => {
    const x = c.precio / c.m2!;
    return x >= med * 0.5 && x <= med * 2;
  });
}

export function resumirMercado(lista: Comparable[], b: BusquedaMercado, opciones: { moneda?: MonedaMercado } = {}): ResumenMercado | null {
  const moneda = opciones.moneda ?? monedaPrincipal(lista, b.operacion);
  const sirven = filtrarComparables(lista, b, moneda);
  if (!sirven.length) return null;
  const porM2 = sirven.map((c) => c.precio / c.m2!);
  const med = mediana(porM2);
  const decimales = moneda === "USD" ? 1 : 0;
  const r1 = (n: number) => Math.round(n * 10 ** decimales) / 10 ** decimales;
  const valorSugerido = b.m2 && b.m2 > 0 ? redondear(med * b.m2, moneda) : null;
  const sitios = new Map<string, number>();
  for (const c of sirven) sitios.set(c.sitio, (sitios.get(c.sitio) ?? 0) + 1);
  return {
    moneda,
    cantidad: sirven.length,
    descartadas: lista.length - sirven.length,
    m2Minimo: r1(Math.min(...porM2)),
    m2Maximo: r1(Math.max(...porM2)),
    m2Mediana: r1(med),
    valorSugerido,
    rango: valorSugerido ? { desde: redondear(valorSugerido * (1 - RANGO_TASACION_PCT / 100), moneda), hasta: redondear(valorSugerido * (1 + RANGO_TASACION_PCT / 100), moneda) } : null,
    cierreEstimado: valorSugerido ? (b.operacion === "venta" ? redondear(valorSugerido * (1 - DESCUENTO_CIERRE_VENTA_PCT / 100), moneda) : valorSugerido) : null,
    sitios: [...sitios.entries()].map(([sitio, cantidad]) => ({ sitio, cantidad })).sort((x, y) => y.cantidad - x.cantidad),
  };
}

export type PosicionPrecio = "barato" | "en_precio" | "caro";
export const POSICION_LABEL: Record<PosicionPrecio, string> = { barato: "Por debajo del mercado", en_precio: "En precio", caro: "Por encima del mercado" };

/** Dónde queda el precio publicado contra el sugerido: hasta ±6 % está "en precio". */
export function posicionPrecio(precio: number, r: Pick<ResumenMercado, "valorSugerido">): { posicion: PosicionPrecio; diferenciaPct: number } | null {
  if (!r.valorSugerido || r.valorSugerido <= 0 || !precio) return null;
  const diferenciaPct = Math.round(((precio - r.valorSugerido) / r.valorSugerido) * 1000) / 10;
  return { posicion: diferenciaPct > RANGO_TASACION_PCT ? "caro" : diferenciaPct < -RANGO_TASACION_PCT ? "barato" : "en_precio", diferenciaPct };
}

const TIPO_BUSQUEDA: Record<string, string> = { departamento: "departamento", casa: "casa", ph: "ph", local: "local", oficina: "oficina", terreno: "terreno", cochera: "cochera" };
/** Texto para buscar: "departamento venta Belgrano 2 ambientes". */
export function textoBusqueda(b: BusquedaMercado): string {
  const op = b.operacion === "venta" ? "venta" : "alquiler";
  return [TIPO_BUSQUEDA[b.tipo] ?? "", op, b.barrio.trim(), b.ambientes ? `${b.ambientes} ambientes` : ""].filter(Boolean).join(" ");
}

type AtributoML = { id: string; value_name?: string | null; value_struct?: { number?: number } | null };
const numAttr = (a?: AtributoML) => a?.value_struct?.number ?? (a?.value_name ? Number(a.value_name.replace(/[^\d.,]/g, "").replace(/\./g, "").replace(",", ".")) || null : null);

/** Lee una publicación de la búsqueda de Mercado Libre (api.mercadolibre.com/sites/MLA/search, Inmuebles) como Comparable. */
export function comparableDesdeML(r: {
  title?: string; price?: number | null; currency_id?: string; permalink?: string; attributes?: AtributoML[];
  location?: { neighborhood?: { name?: string } | null; city?: { name?: string } | null } | null;
}): Comparable | null {
  if (!r.price || r.price <= 0 || (r.currency_id !== "USD" && r.currency_id !== "ARS")) return null;
  const attr = (id: string) => r.attributes?.find((a) => a.id === id);
  const m2 = numAttr(attr("COVERED_AREA")) ?? numAttr(attr("TOTAL_AREA"));
  return {
    sitio: "Mercado Libre", titulo: r.title?.trim() || "Publicación", barrio: r.location?.neighborhood?.name ?? r.location?.city?.name ?? null,
    m2: m2 && m2 > 0 ? m2 : null, ambientes: numAttr(attr("ROOMS")), precio: r.price, moneda: r.currency_id, url: r.permalink ?? null,
  };
}

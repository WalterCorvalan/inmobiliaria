// Valor de mercado de una propiedad (13/12/2026, como el "precio de mercado" de Automotora): se compara con las propiedades
// parecidas (misma operación, mismo tipo, misma moneda) por precio por m². Primero del mismo barrio; si hay pocas, de la
// misma ciudad; si no, todas las del tipo. Funciones puras con test: sirven para la ficha, la tasación y el bot.

export interface ParaComparar {
  id?: string;
  codigo?: string | null;
  titulo?: string | null;
  tipo: string;
  operacion: string;
  precio: number | null;
  moneda: string;
  barrio: string | null;
  ciudad: string | null;
  ambientes?: number | null;
  superficie_total: number | null;
  superficie_cubierta: number | null;
  estado?: string | null;
}

export type Alcance = "barrio" | "ciudad" | "tipo";
export interface ValorMercado {
  alcance: Alcance;
  zona: string | null;
  cantidad: number;
  m2Mediana: number;
  m2Min: number;
  m2Max: number;
  /** Valor estimado para la superficie de la propiedad (mediana × m²). */
  estimado: number | null;
  /** Cuánto se aparta su precio del estimado, en %. Positivo = está más cara. */
  diferenciaPct: number | null;
  posicion: "barata" | "en_precio" | "cara" | null;
  comparables: (ParaComparar & { m2: number; precioM2: number })[];
}

/** m² para comparar: cubierta si está, si no la total (un terreno solo tiene total). */
export const m2Comparable = (p: Pick<ParaComparar, "superficie_total" | "superficie_cubierta">): number | null => {
  const m = Number(p.superficie_cubierta) || Number(p.superficie_total) || 0;
  return m > 0 ? m : null;
};
const norm = (s: string | null | undefined) => (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();

export function mediana(nums: number[]): number {
  if (!nums.length) return 0;
  const o = [...nums].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
}

/** Banda de "en precio": ±10 % del estimado. */
export const BANDA_PCT = 10;
/** Mínimo de comparables para quedarse con el barrio o la ciudad. */
export const MINIMO = 3;

/**
 * Valor de mercado de `p` contra `cartera`. Se usan las disponibles, reservadas y las ya vendidas/alquiladas (son precio real);
 * se dejan afuera las pausadas y la propia. Saca los extremos raros (más de 2,5 veces o menos de 0,4 veces la mediana).
 */
export function valorDeMercado(p: ParaComparar, cartera: ParaComparar[]): ValorMercado | null {
  const base = cartera
    .filter((c) => c !== p && (!p.id || c.id !== p.id) && c.estado !== "pausada")
    .filter((c) => c.tipo === p.tipo && c.operacion === p.operacion && c.moneda === p.moneda && Number(c.precio) > 0)
    .map((c) => ({ ...c, m2: m2Comparable(c) ?? 0 }))
    .filter((c) => c.m2 > 0)
    .map((c) => ({ ...c, precioM2: Number(c.precio) / c.m2 }));
  const niveles: [Alcance, string | null, typeof base][] = [
    ["barrio", p.barrio, base.filter((c) => p.barrio && norm(c.barrio) === norm(p.barrio))],
    ["ciudad", p.ciudad, base.filter((c) => p.ciudad && norm(c.ciudad) === norm(p.ciudad))],
    ["tipo", null, base],
  ];
  const elegido = niveles.find(([, , l]) => l.length >= MINIMO) ?? niveles.find(([, , l]) => l.length >= 2); // con una sola no se compara: queda sin valor
  if (!elegido) return null;
  const [alcance, zona, lista] = elegido;
  const med0 = mediana(lista.map((c) => c.precioM2));
  const limpios = lista.filter((c) => c.precioM2 <= med0 * 2.5 && c.precioM2 >= med0 * 0.4);
  const precios = limpios.map((c) => c.precioM2);
  const med = mediana(precios);
  const m2 = m2Comparable(p);
  const estimado = m2 ? Math.round(med * m2) : null;
  const dif = estimado && Number(p.precio) > 0 ? Math.round(((Number(p.precio) - estimado) / estimado) * 1000) / 10 : null;
  return {
    alcance, zona, cantidad: limpios.length, m2Mediana: Math.round(med), m2Min: Math.round(Math.min(...precios)), m2Max: Math.round(Math.max(...precios)),
    estimado, diferenciaPct: dif,
    posicion: dif === null ? null : dif > BANDA_PCT ? "cara" : dif < -BANDA_PCT ? "barata" : "en_precio",
    comparables: limpios.sort((a, b) => Math.abs(a.m2 - (m2 ?? a.m2)) - Math.abs(b.m2 - (m2 ?? b.m2))).slice(0, 8),
  };
}

export const POSICION_LABEL = { barata: "Debajo del mercado", en_precio: "En precio", cara: "Arriba del mercado" } as const;
export const ALCANCE_LABEL: Record<Alcance, string> = { barrio: "del barrio", ciudad: "de la ciudad", tipo: "de tu cartera" };

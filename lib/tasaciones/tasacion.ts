// Tasaciones (13/12/2026, como el peritaje/tasación del usado en Automotora): el dueño quiere vender o alquilar su
// propiedad, el asesor la visita y le da un valor. Funciones puras con test.
// El valor sale de los m² ponderados × el precio por m² de propiedades parecidas (lib/mercado/valorMercado.ts), ajustado por
// el estado y la antigüedad. El asesor siempre puede cambiar el valor final: esto es una base para no tasar a ojo.
import { mediana } from "@/lib/mercado/valorMercado";

export const ESTADOS_TASACION = ["pendiente", "visitada", "entregada", "captada", "perdida"] as const;
export type EstadoTasacion = (typeof ESTADOS_TASACION)[number];
export const ESTADO_TASACION_LABEL: Record<EstadoTasacion, string> = {
  pendiente: "Para visitar", visitada: "Visitada", entregada: "Entregada al dueño", captada: "La tomamos", perdida: "No la tomamos",
};

export const CONSERVACION = ["a_estrenar", "muy_bueno", "bueno", "regular", "a_reciclar"] as const;
export type Conservacion = (typeof CONSERVACION)[number];
export const CONSERVACION_LABEL: Record<Conservacion, string> = {
  a_estrenar: "A estrenar", muy_bueno: "Muy bueno", bueno: "Bueno", regular: "Regular", a_reciclar: "A reciclar",
};
/** Ajuste por estado, en %. */
export const AJUSTE_CONSERVACION: Record<Conservacion, number> = { a_estrenar: 8, muy_bueno: 4, bueno: 0, regular: -7, a_reciclar: -18 };

/** m² ponderados: cubierta entera, semicubierta (balcón, galería) a la mitad, descubierta (patio, terraza) al 30 %. */
export function m2Ponderados(d: { cubierta?: number | null; semicubierta?: number | null; descubierta?: number | null }): number {
  const v = (n: number | null | undefined) => (typeof n === "number" && n > 0 ? n : 0);
  return Math.round((v(d.cubierta) + v(d.semicubierta) * 0.5 + v(d.descubierta) * 0.3) * 10) / 10;
}

/** Ajuste por antigüedad, en %: hasta 5 años nada, después −0,5 % por año, con tope en −15 %. */
export function ajusteAntiguedad(anios: number | null | undefined): number {
  if (typeof anios !== "number" || anios <= 5) return 0;
  return -Math.min(15, Math.round((anios - 5) * 0.5 * 10) / 10);
}

export interface Comparable { precio: number; m2: number; titulo?: string | null }
export interface ResultadoTasacion {
  m2: number;
  precioM2Base: number;
  ajustePct: number;
  precioM2: number;
  sugerido: number;
  minimo: number;
  maximo: number;
  comparables: number;
}

/** Redondeo como se publica: a 1.000 en dólares, a 100.000 en pesos. */
export const redondeoPublicable = (n: number, moneda: "USD" | "ARS") => {
  const paso = moneda === "USD" ? 1000 : 100_000;
  return Math.round(n / paso) * paso;
};

/**
 * Valor sugerido. Si no hay comparables y el asesor puso un precio por m² de referencia, usa ese.
 * Rango: ±5 % del sugerido, redondeado.
 */
export function tasar(d: {
  cubierta?: number | null; semicubierta?: number | null; descubierta?: number | null;
  conservacion?: Conservacion | null; antiguedad?: number | null; moneda: "USD" | "ARS";
  comparables: Comparable[]; precioM2Referencia?: number | null;
}): ResultadoTasacion | null {
  const m2 = m2Ponderados(d);
  if (m2 <= 0) return null;
  const validos = d.comparables.filter((c) => c.precio > 0 && c.m2 > 0);
  const base = validos.length ? mediana(validos.map((c) => c.precio / c.m2)) : Number(d.precioM2Referencia) || 0;
  if (base <= 0) return null;
  const ajuste = (d.conservacion ? AJUSTE_CONSERVACION[d.conservacion] : 0) + ajusteAntiguedad(d.antiguedad);
  const precioM2 = base * (1 + ajuste / 100);
  const bruto = precioM2 * m2;
  return {
    m2, precioM2Base: Math.round(base), ajustePct: Math.round(ajuste * 10) / 10, precioM2: Math.round(precioM2),
    sugerido: redondeoPublicable(bruto, d.moneda), minimo: redondeoPublicable(bruto * 0.95, d.moneda), maximo: redondeoPublicable(bruto * 1.05, d.moneda),
    comparables: validos.length,
  };
}

const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const plata = (n: number, m: "USD" | "ARS") => (m === "USD" ? `USD ${miles.format(n)}` : `$ ${miles.format(n)}`);

/** Informe corto para mandarle al dueño por WhatsApp. */
export function mensajeTasacion(t: {
  propietario_nombre?: string | null; direccion?: string | null; operacion: "venta" | "alquiler"; moneda: "USD" | "ARS";
  valor_sugerido: number | null; valor_minimo?: number | null; valor_maximo?: number | null; m2?: number | null; comparables?: number | null; empresa?: string | null;
}): string {
  const nombre = t.propietario_nombre?.trim().split(/\s+/)[0];
  const out = [`Hola${nombre ? ` ${nombre}` : ""}, te paso la tasación${t.direccion ? ` de ${t.direccion}` : ""}:`, ""];
  if (t.valor_sugerido) out.push(`*Valor sugerido de ${t.operacion === "venta" ? "venta" : "alquiler"}: ${plata(t.valor_sugerido, t.moneda)}${t.operacion === "alquiler" ? " por mes" : ""}*`);
  if (t.valor_minimo && t.valor_maximo) out.push(`Rango: ${plata(t.valor_minimo, t.moneda)} a ${plata(t.valor_maximo, t.moneda)}`);
  if (t.m2) out.push(`Superficie considerada: ${String(t.m2).replace(".", ",")} m²`);
  if (t.comparables) out.push(`Lo comparamos con ${t.comparables} ${t.comparables === 1 ? "propiedad parecida" : "propiedades parecidas"} de la zona.`);
  out.push("", "Si querés, la publicamos y te armamos el plan para venderla rápido. ¿Lo hablamos?");
  if (t.empresa) out.push(t.empresa);
  return out.join("\n");
}

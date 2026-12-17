// Publicaciones de ejemplo para el valor de mercado en la DEMO (13/12/2026). Siempre las mismas para la misma propiedad,
// con valores por m² creíbles para cada barrio. Ninguna es real: la pantalla lo dice ("ejemplos de la demo").
import type { BusquedaMercado, Comparable } from "./precioMercado";

/** Dólares por m² que se piden en venta (departamentos; las casas, un 20 % menos). */
const VENTA_M2: Record<string, number> = {
  palermo: 3100, belgrano: 2450, nunez: 2900, "villa urquiza": 2350, colegiales: 2600, caballito: 2200, recoleta: 3000,
  banfield: 1450, "lomas de zamora": 1350, temperley: 1300, adrogue: 1400,
};
/** Pesos por m² que se piden de alquiler por mes. */
const ALQUILER_M2: Record<string, number> = {
  palermo: 17000, belgrano: 14500, nunez: 15000, "villa urquiza": 12000, colegiales: 13500, caballito: 12500, recoleta: 16500,
  banfield: 7500, "lomas de zamora": 7000, temperley: 6800, adrogue: 7200,
};
const SITIOS = ["Mercado Libre", "Zonaprop", "Argenprop", "Mercado Libre", "Properati", "Zonaprop"];
const TIPO_TXT: Record<string, string> = { departamento: "Departamento", casa: "Casa", ph: "PH", local: "Local", oficina: "Oficina", terreno: "Lote", cochera: "Cochera" };

const clave = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
/** Número fijo entre 0 y 1 para cada texto (así la demo no cambia en cada visita). */
function azarFijo(texto: string, i: number): number {
  let h = 2166136261 ^ i;
  for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 10_000) / 10_000;
}

export function comparablesDemo(b: BusquedaMercado): Comparable[] {
  const barrio = clave(b.barrio);
  const venta = b.operacion === "venta";
  const tabla = venta ? VENTA_M2 : ALQUILER_M2;
  let m2Base = tabla[barrio] ?? (venta ? 1900 : 10000);
  if (b.tipo === "casa" || b.tipo === "terreno") m2Base *= b.tipo === "terreno" ? 0.35 : 0.8;
  if (b.tipo === "ph") m2Base *= 0.9;
  if (b.tipo === "local") m2Base *= 1.1;
  if (b.operacion === "temporario") m2Base = 30; // USD por m² por mes, aprox.
  const m2Prop = b.m2 && b.m2 > 0 ? b.m2 : b.tipo === "casa" ? 120 : 55;
  const moneda = venta || b.operacion === "temporario" ? "USD" : "ARS";
  const out: Comparable[] = [];
  for (let i = 0; i < 14; i++) {
    const r1 = azarFijo(`${barrio}|${b.tipo}|${b.operacion}`, i);
    const r2 = azarFijo(`${barrio}|${b.tipo}`, i + 50);
    const m2 = Math.round(m2Prop * (0.75 + r1 * 0.5));
    const porM2 = m2Base * (0.85 + r2 * 0.3);
    const precio = Math.round((m2 * porM2) / (moneda === "USD" ? 500 : 10_000)) * (moneda === "USD" ? 500 : 10_000);
    const amb = b.ambientes ? Math.max(1, b.ambientes + (r1 > 0.8 ? 1 : r1 < 0.15 ? -1 : 0)) : null;
    out.push({
      sitio: SITIOS[i % SITIOS.length],
      titulo: `${TIPO_TXT[b.tipo] ?? "Propiedad"}${amb ? ` ${amb} ambientes` : ""} en ${b.barrio}`,
      barrio: b.barrio, m2, ambientes: amb, precio, moneda, url: null,
    });
  }
  // Una publicación con un error de tipeo (el precio de una cochera), para que se vea que se descarta.
  out.push({ sitio: "Mercado Libre", titulo: `${TIPO_TXT[b.tipo] ?? "Propiedad"} en ${b.barrio} (precio mal cargado)`, barrio: b.barrio, m2: m2Prop, ambientes: null, precio: moneda === "USD" ? 15000 : 90000, moneda, url: null });
  return out;
}

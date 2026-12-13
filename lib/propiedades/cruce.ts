// Cruce automático entre lo que busca un cliente y las propiedades de la cartera (idea tomada de otros CRM del rubro,
// 7/12/2026). Funciones puras: sin base ni pantalla, se usan en la ficha del lead y en la ficha de la propiedad.
// La búsqueda de cada lead vive en la tabla `busquedas_lead` (migraciones/sql_014_busquedas_lead.sql).
//
// Cómo puntúa (0 a 100):
// - Filtros que no se negocian: misma operación (venta o alquiler), la propiedad no está vendida/alquilada/pausada y,
//   si el cliente eligió tipos, es de uno de esos tipos. Si no pasa, no aparece.
// - Zona 35, precio 35, ambientes 20 y dormitorios 10. Lo que el cliente no completó cuenta como que coincide.
// - El precio puede pasarse hasta un 15 % del presupuesto, restando puntos. En otra moneda no se compara (se avisa).
// - Una propiedad reservada aparece igual, con 10 puntos menos y el aviso, porque la reserva se puede caer.
import { TIPO_LABEL, formatearPrecio, type Moneda, type Operacion, type Propiedad, type TipoPropiedad } from "./propiedades";

export interface BusquedaLead {
  operacion: Operacion;
  tipos: TipoPropiedad[] | null;
  zonas: string[] | null;
  presupuesto_max: number | null;
  moneda: Moneda;
  ambientes_min: number | null;
  dormitorios_min: number | null;
  notas?: string | null;
}

export interface Coincidencia<P extends PropiedadCruce = PropiedadCruce> {
  propiedad: P;
  puntaje: number;
  motivos: string[];
  avisos: string[];
}

export type PropiedadCruce = Pick<Propiedad, "id" | "tipo" | "operacion" | "estado" | "precio" | "moneda" | "barrio" | "ciudad" | "ambientes" | "dormitorios">;

/** Desde este puntaje se muestra como "le sirve". */
export const PUNTAJE_MINIMO = 55;
/** Cuánto puede pasarse del presupuesto y seguir apareciendo. */
export const TOLERANCIA_PRECIO = 0.15;

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
// "Departamento" -> "departamento", pero "PH" queda "PH".
const enMinuscula = (t: TipoPropiedad) => (TIPO_LABEL[t] === TIPO_LABEL[t].toUpperCase() ? TIPO_LABEL[t] : TIPO_LABEL[t].toLowerCase());

/** "Palermo, Belgrano ,  " -> ["Palermo", "Belgrano"], sin repetidos. */
export function partirZonas(texto: string): string[] {
  const vistas = new Set<string>();
  return texto.split(/[,;\n]/).map((z) => z.trim()).filter((z) => {
    const k = sinTildes(z);
    if (!k || vistas.has(k)) return false;
    vistas.add(k);
    return true;
  });
}

function zonaCoincide(zonas: string[], p: PropiedadCruce): string | null {
  const lugar = [p.barrio, p.ciudad].filter(Boolean).map((x) => sinTildes(String(x)));
  for (const z of zonas) {
    const k = sinTildes(z);
    if (k && lugar.some((l) => l === k || l.includes(k) || k.includes(l))) return z;
  }
  return null;
}

/** Puntaje de una propiedad para una búsqueda, o null si no pasa los filtros que no se negocian. */
export function puntuar<P extends PropiedadCruce>(b: BusquedaLead, p: P): Coincidencia<P> | null {
  if (p.operacion !== b.operacion) return null;
  if (p.estado !== "disponible" && p.estado !== "reservada") return null;
  const tipos = b.tipos?.filter(Boolean) ?? [];
  if (tipos.length && !tipos.includes(p.tipo)) return null;

  const motivos: string[] = [];
  const avisos: string[] = [];
  let puntos = 0;

  if (tipos.length) motivos.push(`Es ${enMinuscula(p.tipo)}, como busca`);

  // Zona (35)
  const zonas = b.zonas?.filter((z) => z.trim()) ?? [];
  if (!zonas.length) puntos += 35;
  else {
    const z = zonaCoincide(zonas, p);
    if (z) { puntos += 35; motivos.push(`Está en ${p.barrio || p.ciudad}`); }
    else avisos.push(`Está en ${p.barrio || p.ciudad || "otra zona"}, fuera de las zonas que pidió`);
  }

  // Precio (35)
  const precio = p.precio === null || p.precio === undefined ? null : Number(p.precio);
  const tope = b.presupuesto_max ? Number(b.presupuesto_max) : null;
  if (!tope) puntos += 35;
  else if (!precio || precio <= 0) { puntos += 20; avisos.push("Sin precio cargado"); }
  else if (p.moneda !== b.moneda) { puntos += 15; avisos.push(`El precio está en ${p.moneda === "USD" ? "dólares" : "pesos"} y el presupuesto en ${b.moneda === "USD" ? "dólares" : "pesos"}`); }
  else if (precio <= tope) {
    puntos += 35;
    const { monto, sufijo } = formatearPrecio(p);
    motivos.push(`${monto}${sufijo}, dentro del presupuesto`);
  } else {
    const exceso = (precio - tope) / tope;
    if (exceso > TOLERANCIA_PRECIO) return null;
    puntos += Math.round(35 * (1 - exceso / TOLERANCIA_PRECIO) * 0.6);
    avisos.push(`Se pasa ${Math.max(1, Math.round(exceso * 100))} % del presupuesto (${b.moneda === "USD" ? "USD" : "$"} ${miles.format(tope)})`);
  }

  // Ambientes (20) y dormitorios (10)
  const minimo = (pedido: number | null, tiene: number | null, peso: number, palabra: [string, string]) => {
    if (!pedido) { puntos += peso; return; }
    if (tiene === null || tiene === undefined) { puntos += Math.round(peso / 2); return; }
    if (tiene >= pedido) { puntos += peso; motivos.push(`${tiene} ${tiene === 1 ? palabra[0] : palabra[1]} (pidió ${pedido} o más)`); return; }
    if (tiene === pedido - 1) { puntos += Math.round(peso / 3); avisos.push(`Tiene ${tiene} ${tiene === 1 ? palabra[0] : palabra[1]}, uno menos de lo que pidió`); return; }
    avisos.push(`Tiene ${tiene} ${tiene === 1 ? palabra[0] : palabra[1]}, pidió ${pedido}`);
  };
  minimo(b.ambientes_min, p.ambientes, 20, ["ambiente", "ambientes"]);
  minimo(b.dormitorios_min, p.dormitorios, 10, ["dormitorio", "dormitorios"]);

  if (p.estado === "reservada") { puntos -= 10; avisos.push("Está reservada: puede caerse"); }

  return { propiedad: p, puntaje: Math.max(0, Math.min(100, puntos)), motivos, avisos };
}

/** Las propiedades que le sirven a una búsqueda, de mejor a peor. Empate: primero las disponibles y las más baratas. */
export function propiedadesParaBusqueda<P extends PropiedadCruce>(b: BusquedaLead, lista: P[], minimo = PUNTAJE_MINIMO): Coincidencia<P>[] {
  return lista
    .map((p) => puntuar(b, p))
    .filter((c): c is Coincidencia<P> => !!c && c.puntaje >= minimo)
    .sort((a, b2) => b2.puntaje - a.puntaje
      || (a.propiedad.estado === "disponible" ? 0 : 1) - (b2.propiedad.estado === "disponible" ? 0 : 1)
      || Number(a.propiedad.precio || 0) - Number(b2.propiedad.precio || 0));
}

/** Los clientes a los que les sirve una propiedad (para la ficha de la propiedad y el aviso al asesor). */
export function interesadosEnPropiedad<B extends BusquedaLead, P extends PropiedadCruce>(p: P, busquedas: B[], minimo = PUNTAJE_MINIMO): { busqueda: B; coincidencia: Coincidencia<P> }[] {
  return busquedas
    .map((busqueda) => ({ busqueda, coincidencia: puntuar(busqueda, p) }))
    .filter((x): x is { busqueda: B; coincidencia: Coincidencia<P> } => !!x.coincidencia && x.coincidencia.puntaje >= minimo)
    .sort((a, b) => b.coincidencia.puntaje - a.coincidencia.puntaje);
}

/** Resumen corto de la búsqueda: "Compra · Departamento o PH · Belgrano, Núñez · hasta USD 120.000 · 2+ amb." */
export function resumenBusqueda(b: BusquedaLead): string[] {
  const out: string[] = [b.operacion === "venta" ? "Compra" : "Alquiler"];
  const tipos = b.tipos?.filter(Boolean) ?? [];
  if (tipos.length) out.push(tipos.map((t, i) => (i === 0 ? TIPO_LABEL[t] : enMinuscula(t))).join(" o "));
  const zonas = b.zonas?.filter((z) => z.trim()) ?? [];
  if (zonas.length) out.push(zonas.join(", "));
  if (b.presupuesto_max) out.push(`hasta ${b.moneda === "USD" ? "USD" : "$"} ${miles.format(Number(b.presupuesto_max))}${b.operacion === "alquiler" ? "/mes" : ""}`);
  if (b.ambientes_min) out.push(`${b.ambientes_min}+ amb.`);
  if (b.dormitorios_min) out.push(`${b.dormitorios_min}+ dorm.`);
  return out;
}

/** Color del puntaje: verde 80+, azul 65+, ámbar el resto. */
export function tonoPuntaje(puntaje: number): "alto" | "medio" | "bajo" {
  return puntaje >= 80 ? "alto" : puntaje >= 65 ? "medio" : "bajo";
}

/** Mensaje listo para mandar por WhatsApp con las opciones elegidas. */
export function mensajeOpciones(nombre: string | null, opciones: (PropiedadCruce & { titulo?: string; codigo?: string | null })[]): string {
  const saludo = nombre ? `¡Hola ${nombre.split(" ")[0]}!` : "¡Hola!";
  const lineas = opciones.map((p) => {
    const { monto, sufijo } = formatearPrecio(p);
    return `• ${p.titulo || TIPO_LABEL[p.tipo]}${p.barrio ? ` en ${p.barrio}` : ""}: ${monto}${sufijo}${p.codigo ? ` (${p.codigo})` : ""}`;
  });
  return `${saludo} Te paso opciones que coinciden con lo que buscás:\n${lineas.join("\n")}\n¿Querés que coordinemos una visita?`;
}

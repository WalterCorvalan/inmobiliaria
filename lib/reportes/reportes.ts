// Reportes (28/12/2026, traído de Pfaffen y adaptado): cómo viene el período contra el anterior, de qué canal llegan los
// leads, el ranking del equipo y la evolución de los últimos meses. Funciones puras: la pantalla solo dibuja.
import { sumarDiasISO } from "../panel/inicio";

export type Periodo = "mes" | "mes_pasado" | "trimestre" | "anio";
export const PERIODOS: { id: Periodo; texto: string }[] = [
  { id: "mes", texto: "Este mes" }, { id: "mes_pasado", texto: "Mes pasado" }, { id: "trimestre", texto: "Últimos 3 meses" }, { id: "anio", texto: "Este año" },
];

export interface Rango { desde: string; hasta: string }

const primeroDelMes = (f: string) => `${f.slice(0, 7)}-01`;
function sumarMeses(f: string, n: number): string {
  const [a, m] = f.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return d.toISOString().slice(0, 10);
}
const ultimoDelMes = (f: string) => sumarDiasISO(sumarMeses(primeroDelMes(f), 1), -1);

/** El período elegido y el anterior de igual largo (para comparar). */
export function rangoPeriodo(p: Periodo, hoy: string): { actual: Rango; anterior: Rango } {
  if (p === "mes") {
    const desde = primeroDelMes(hoy);
    const dias = Math.round((Date.parse(hoy) - Date.parse(desde)) / 86_400_000);
    const antDesde = sumarMeses(desde, -1);
    return { actual: { desde, hasta: hoy }, anterior: { desde: antDesde, hasta: [sumarDiasISO(antDesde, dias), ultimoDelMes(antDesde)].sort()[0] } };
  }
  if (p === "mes_pasado") {
    const desde = sumarMeses(primeroDelMes(hoy), -1);
    const ant = sumarMeses(desde, -1);
    return { actual: { desde, hasta: ultimoDelMes(desde) }, anterior: { desde: ant, hasta: ultimoDelMes(ant) } };
  }
  if (p === "trimestre") {
    const desde = sumarDiasISO(hoy, -89);
    return { actual: { desde, hasta: hoy }, anterior: { desde: sumarDiasISO(desde, -90), hasta: sumarDiasISO(desde, -1) } };
  }
  const desde = `${hoy.slice(0, 4)}-01-01`;
  const antDesde = `${Number(hoy.slice(0, 4)) - 1}-01-01`;
  return { actual: { desde, hasta: hoy }, anterior: { desde: antDesde, hasta: `${Number(hoy.slice(0, 4)) - 1}${hoy.slice(4)}` } };
}

export const enRango = (fecha: string | null | undefined, r: Rango) => !!fecha && fecha.slice(0, 10) >= r.desde && fecha.slice(0, 10) <= r.hasta;
export const contarEnRango = (fechas: (string | null | undefined)[], r: Rango) => fechas.filter((f) => enRango(f, r)).length;

/** Diferencia en % contra el período anterior (null si antes era 0). */
export function variacion(actual: number, anterior: number): number | null {
  if (!anterior) return null;
  return Math.round(((actual - anterior) / anterior) * 100);
}

/** Cuántos de cada grupo, de mayor a menor. */
export function contarPor<T>(items: T[], clave: (x: T) => string): { clave: string; n: number }[] {
  const m = new Map<string, number>();
  for (const x of items) m.set(clave(x), (m.get(clave(x)) ?? 0) + 1);
  return [...m.entries()].map(([k, n]) => ({ clave: k, n })).sort((a, b) => b.n - a.n);
}

export interface FilaEquipo { id: string; nombre: string; leads: number; visitas: number; operaciones: number; conversion: number | null }

/** Ranking del equipo en el rango: leads asignados, visitas hechas y operaciones cerradas. */
export function rankingEquipo(
  equipo: { id: string; nombre: string }[],
  d: { leads: { vendedor_id: string | null; created_at: string }[]; visitas: { vendedor_id: string | null; fecha_visita: string; estado: string }[]; operaciones: { asesor_id: string | null; fecha: string }[] },
  r: Rango,
): FilaEquipo[] {
  return equipo
    .map((p) => {
      const leads = d.leads.filter((l) => l.vendedor_id === p.id && enRango(l.created_at, r)).length;
      const visitas = d.visitas.filter((v) => v.vendedor_id === p.id && v.estado !== "Cancelada" && enRango(v.fecha_visita, r)).length;
      const operaciones = d.operaciones.filter((o) => o.asesor_id === p.id && enRango(o.fecha, r)).length;
      return { id: p.id, nombre: p.nombre, leads, visitas, operaciones, conversion: leads ? Math.round((operaciones / leads) * 100) : null };
    })
    .filter((f) => f.leads + f.visitas + f.operaciones > 0)
    .sort((a, b) => b.operaciones - a.operaciones || b.visitas - a.visitas || b.leads - a.leads);
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
/** Cantidad por mes en los últimos `meses` meses (el último es el actual). */
export function porMesContado(fechas: (string | null | undefined)[], hoy: string, meses = 6): { mes: string; etiqueta: string; n: number }[] {
  const base = primeroDelMes(hoy);
  return Array.from({ length: meses }, (_, i) => {
    const mes = sumarMeses(base, i - (meses - 1)).slice(0, 7);
    return { mes, etiqueta: MESES[Number(mes.slice(5, 7)) - 1], n: fechas.filter((f) => f?.slice(0, 7) === mes).length };
  });
}

/**
 * De qué canal vino cada operación: se busca el lead con el mismo teléfono (o el mismo nombre si no hay teléfono). Las que no
 * se encuentran cuentan como "Sin dato" (nunca se inventa el canal).
 */
export function canalesDeOperaciones<L extends { canal: string; telefono: string | null; nombre: string }>(
  ops: { cliente_nombre: string; cliente_telefono: string | null }[], leads: L[],
): { clave: string; n: number }[] {
  const tel = (t: string | null) => (t ?? "").replace(/\D/g, "").slice(-10);
  const nom = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  return contarPor(ops, (o) => {
    const t = tel(o.cliente_telefono);
    const l = (t.length >= 8 && leads.find((x) => tel(x.telefono) === t)) || leads.find((x) => nom(x.nombre) === nom(o.cliente_nombre));
    return l ? l.canal : "sin_dato";
  });
}

// Comisiones de los asesores (28/12/2026, traído de Pfaffen): cuánto le toca a cada asesor por las operaciones que cerró.
// Sale de las operaciones cerradas (honorarios y parte del asesor, `repartoHonorarios`); dólares y pesos nunca se suman.
import type { MonedaFin } from "./finanzas";
import { repartoHonorarios, type OperacionCerrada } from "./operaciones";

export interface ComisionAsesor {
  asesor_id: string | null;
  operaciones: OperacionCerrada[];
  ventas: number;
  alquileres: number;
  honorarios: Record<MonedaFin, number>;
  comision: Record<MonedaFin, number>;
}

const cero = (): Record<MonedaFin, number> => ({ USD: 0, ARS: 0 });

/** Comisión de cada asesor entre dos fechas incluidas, de mayor a menor cantidad de operaciones. */
export function comisionesPorAsesor(ops: OperacionCerrada[], desde: string, hasta: string): ComisionAsesor[] {
  const m = new Map<string | null, ComisionAsesor>();
  for (const o of ops) {
    if (o.fecha < desde || o.fecha > hasta) continue;
    const a = m.get(o.asesor_id) ?? { asesor_id: o.asesor_id, operaciones: [], ventas: 0, alquileres: 0, honorarios: cero(), comision: cero() };
    const r = repartoHonorarios(o);
    a.operaciones.push(o);
    if (o.tipo === "venta") a.ventas++; else a.alquileres++;
    a.honorarios[o.moneda] = Math.round((a.honorarios[o.moneda] + r.total) * 100) / 100;
    a.comision[o.moneda] = Math.round((a.comision[o.moneda] + r.asesor) * 100) / 100;
    m.set(o.asesor_id, a);
  }
  return [...m.values()].sort((x, y) => y.operaciones.length - x.operaciones.length || y.comision.USD - x.comision.USD || y.comision.ARS - x.comision.ARS);
}

/** Total a pagar en comisiones (por moneda). */
export function totalComisiones(lista: ComisionAsesor[]): Record<MonedaFin, number> {
  return lista.reduce((t, a) => ({ USD: Math.round((t.USD + a.comision.USD) * 100) / 100, ARS: Math.round((t.ARS + a.comision.ARS) * 100) / 100 }), cero());
}

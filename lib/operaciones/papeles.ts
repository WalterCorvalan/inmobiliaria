// Papeles de la operación (28/12/2026, los "expedientes" de Pfaffen adaptados a la inmobiliaria): qué falta para cerrar
// cada venta o alquiler (informes, certificados, boleto, escritura, contrato...), con fecha límite y costo. Tabla
// `operacion_papeles` (migraciones/sql_020_papeles_operacion.sql).
import type { MonedaFin } from "../finanzas/finanzas";

export const ESTADOS_PAPEL = ["pendiente", "en_curso", "listo"] as const;
export type EstadoPapel = (typeof ESTADOS_PAPEL)[number];
export const ESTADO_PAPEL_TEXTO: Record<EstadoPapel, string> = { pendiente: "Falta", en_curso: "En trámite", listo: "Listo" };

export interface Papel {
  id: string;
  operacion_id: string;
  nombre: string;
  estado: EstadoPapel;
  vence: string | null;
  costo: number | null;
  moneda: MonedaFin;
  nota: string | null;
  orden: number;
}

/** Lista sugerida al armar los papeles de una operación (se puede sacar o sumar lo que haga falta). */
export const PAPELES_SUGERIDOS: Record<"venta" | "alquiler", string[]> = {
  venta: [
    "Reserva firmada", "Título de propiedad", "Informe de dominio", "Informe de inhibición", "Certificado de deuda de ABL / impuesto inmobiliario",
    "Libre deuda de expensas", "Boleto de compraventa", "Escribano designado", "Escritura firmada", "Entrega de llaves",
  ],
  alquiler: [
    "Reserva firmada", "Documento del inquilino", "Recibos de sueldo o ingresos", "Garantía (título o seguro de caución)", "Informe de la garantía",
    "Contrato firmado", "Inventario y fotos del estado", "Depósito cobrado", "Entrega de llaves",
  ],
};

/** Cuántos están listos y el porcentaje de avance. */
export function avancePapeles(papeles: Pick<Papel, "estado">[]): { listos: number; total: number; pct: number } {
  const total = papeles.length;
  const listos = papeles.filter((p) => p.estado === "listo").length;
  return { listos, total, pct: total ? Math.round((listos / total) * 100) : 0 };
}

/** Los que no están listos y ya pasaron su fecha límite. */
export const papelesVencidos = <T extends Pick<Papel, "estado" | "vence">>(papeles: T[], hoy: string): T[] => papeles.filter((p) => p.estado !== "listo" && !!p.vence && p.vence < hoy);

/** Los que no están listos y vencen en los próximos `dias` días (incluye hoy). */
export function papelesPorVencer<T extends Pick<Papel, "estado" | "vence">>(papeles: T[], hoy: string, hasta: string): T[] {
  return papeles.filter((p) => p.estado !== "listo" && !!p.vence && p.vence >= hoy && p.vence <= hasta);
}

/** Gastos de los papeles por moneda (nunca se suman dólares con pesos). */
export function costoPapeles(papeles: Pick<Papel, "costo" | "moneda">[]): Record<MonedaFin, number> {
  const t: Record<MonedaFin, number> = { USD: 0, ARS: 0 };
  for (const p of papeles) if (p.costo && p.costo > 0) t[p.moneda] = Math.round((t[p.moneda] + p.costo) * 100) / 100;
  return t;
}

/** Siguiente estado al tocar la ficha del papel: Falta → En trámite → Listo → Falta. */
export const siguienteEstado = (e: EstadoPapel): EstadoPapel => (e === "pendiente" ? "en_curso" : e === "en_curso" ? "listo" : "pendiente");

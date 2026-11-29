// Bancos y supuestos de EJEMPLO para el simulador hipotecario (29/11/2026). Las tasas cambian seguido: son una referencia
// para la charla con el cliente, no una oferta. En la fase 2 cada inmobiliaria las edita desde el panel (tabla
// `credito_bancos`) y se pueden traer el dólar y la UVA del día de la API pública del BCRA.

export interface Banco {
  id: string;
  nombre: string;
  /** Tasa nominal anual sobre UVA, en %. */
  tna: number;
  /** Hasta qué parte del valor financia (0-1). */
  financiacionMax: number;
  plazoMaxAnios: number;
  /** Tope de la cuota sobre el ingreso del hogar (0-1). */
  relacionCuotaIngreso: number;
  /** Edad máxima al terminar de pagar. */
  edadMaxFin: number;
  nota?: string;
}

export const BANCOS_EJEMPLO: Banco[] = [
  { id: "nacion", nombre: "Banco Nación", tna: 4.5, financiacionMax: 0.75, plazoMaxAnios: 30, relacionCuotaIngreso: 0.25, edadMaxFin: 75, nota: "Tasa con sueldo en el banco" },
  { id: "ciudad", nombre: "Banco Ciudad", tna: 5.5, financiacionMax: 0.75, plazoMaxAnios: 30, relacionCuotaIngreso: 0.25, edadMaxFin: 75 },
  { id: "provincia", nombre: "Banco Provincia", tna: 6.5, financiacionMax: 0.75, plazoMaxAnios: 30, relacionCuotaIngreso: 0.3, edadMaxFin: 75 },
  { id: "hipotecario", nombre: "Banco Hipotecario", tna: 7.5, financiacionMax: 0.8, plazoMaxAnios: 20, relacionCuotaIngreso: 0.25, edadMaxFin: 75 },
  { id: "santander", nombre: "Santander", tna: 8.5, financiacionMax: 0.75, plazoMaxAnios: 20, relacionCuotaIngreso: 0.3, edadMaxFin: 80 },
  { id: "galicia", nombre: "Galicia", tna: 9, financiacionMax: 0.75, plazoMaxAnios: 20, relacionCuotaIngreso: 0.25, edadMaxFin: 75 },
];

export const SUPUESTOS_EJEMPLO = { dolar: 1450, valorUva: 1650, gastosPct: 7 };

export const PLAZOS = [10, 15, 20, 30] as const;

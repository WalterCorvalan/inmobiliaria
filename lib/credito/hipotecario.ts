// Simulador y precalificación de crédito hipotecario UVA (pedido de Walter, 29/11/2026). Funciones puras con test.
//
// Cómo funciona un hipotecario UVA en Argentina, en simple:
// - El banco presta en pesos un porcentaje del valor de la propiedad (por lo general hasta el 75 %), pasado a pesos con el
//   dólar del día. La deuda queda en UVA (una unidad que sube con la inflación) y se paga con sistema francés.
// - La primera cuota no puede pasar un porcentaje del ingreso del hogar (por lo general el 25 %; algunos bancos 30 %).
// - El resto del precio y los gastos de compra (escribano, sellos, comisión, gastos de la hipoteca) los pone el comprador.
// Las tasas de los bancos son de ejemplo (lib/credito/bancos.ts): cada inmobiliaria las actualiza.

import type { Banco } from "./bancos";
import type { ResumenInforme } from "./bcra";

export type Veredicto = "apto" | "revisar" | "no_apto";
export type Empleo = "dependencia" | "monotributo" | "autonomo";

/** Cuota fija del sistema francés. `tnaPct` = tasa nominal anual en %, `meses` = cantidad de cuotas. */
export function cuotaFrancesa(monto: number, tnaPct: number, meses: number): number {
  if (monto <= 0 || meses <= 0) return 0;
  const i = tnaPct / 100 / 12;
  if (i === 0) return monto / meses;
  return (monto * i) / (1 - Math.pow(1 + i, -meses));
}

/** Monto que se puede pedir si la cuota no puede pasar de `cuotaMax` (la cuenta al revés). */
export function montoPorCuota(cuotaMax: number, tnaPct: number, meses: number): number {
  if (cuotaMax <= 0 || meses <= 0) return 0;
  const i = tnaPct / 100 / 12;
  if (i === 0) return cuotaMax * meses;
  return (cuotaMax * (1 - Math.pow(1 + i, -meses))) / i;
}

export interface Supuestos {
  /** Pesos por dólar con el que el banco pasa el precio a pesos. */
  dolar: number;
  /** Valor de la UVA del día en pesos. */
  valorUva: number;
  /** Gastos de compra en % del precio (escribano, sellos, comisión, gastos de la hipoteca). */
  gastosPct: number;
}

export interface DatosComprador {
  ingresoHogar: number; // pesos por mes, neto, sumando a los dos si compran juntos
  precioUsd: number;
  ahorroUsd: number;
  plazoAnios: number;
  edad?: number | null;
  empleo?: Empleo | null;
  antiguedadMeses?: number | null;
}

export interface ResultadoBanco {
  banco: Banco;
  plazoAnios: number;
  /** Lo que le falta al comprador: precio + gastos - ahorro. */
  necesitaUsd: number;
  /** Tope por valor de la propiedad. */
  maxPorValorUsd: number;
  /** Tope por ingreso (que la cuota no pase el % del banco). */
  maxPorIngresoUsd: number;
  /** Lo que el banco le prestaría: el menor de los tres. */
  prestamoUsd: number;
  prestamoPesos: number;
  prestamoUva: number;
  cuotaPesos: number;
  cuotaUva: number;
  /** Cuota del préstamo que necesita (aunque no le alcance), para decirle cuánto tendría que ganar. */
  cuotaNecesariaPesos: number;
  ingresoNecesario: number;
  /** Lo que le falta para cerrar la compra (ahorro extra), en dólares. */
  faltanteUsd: number;
  /** Porción de la cuota sobre el ingreso (0-1). */
  relacionCuota: number;
  veredicto: Veredicto;
}

export function gastosUsd(precioUsd: number, gastosPct: number): number {
  return Math.round(precioUsd * Math.max(0, gastosPct) / 100);
}

export function simularBanco(d: DatosComprador, banco: Banco, s: Supuestos): ResultadoBanco {
  const plazo = Math.min(Math.max(1, Math.round(d.plazoAnios)), banco.plazoMaxAnios);
  const meses = plazo * 12;
  const precio = Math.max(0, d.precioUsd);
  const necesita = Math.max(0, precio + gastosUsd(precio, s.gastosPct) - Math.max(0, d.ahorroUsd));
  const maxValor = precio * banco.financiacionMax;
  const cuotaMax = Math.max(0, d.ingresoHogar) * banco.relacionCuotaIngreso;
  const maxIngreso = s.dolar > 0 ? montoPorCuota(cuotaMax, banco.tna, meses) / s.dolar : 0;
  const prestamo = Math.max(0, Math.min(necesita, maxValor, maxIngreso));
  const pesos = prestamo * s.dolar;
  const cuota = cuotaFrancesa(pesos, banco.tna, meses);
  const necesarioPedible = Math.min(necesita, maxValor);
  const cuotaNecesaria = cuotaFrancesa(necesarioPedible * s.dolar, banco.tna, meses);
  const ingresoNecesario = cuotaNecesaria / banco.relacionCuotaIngreso;
  const faltante = Math.max(0, necesita - prestamo);
  // Apto: le alcanza el ingreso y el ahorro. Revisar: le falta poco (ingreso hasta 20 % menos o ahorro hasta 5 % del precio).
  let veredicto: Veredicto = "no_apto";
  if (faltante < 1) veredicto = "apto";
  else {
    const faltaIngreso = d.ingresoHogar > 0 ? ingresoNecesario / d.ingresoHogar - 1 : Infinity;
    const faltaAhorro = Math.max(0, necesita - maxValor);
    if (faltaIngreso <= 0.2 && faltaAhorro <= precio * 0.05) veredicto = "revisar";
  }
  return {
    banco, plazoAnios: plazo, necesitaUsd: Math.round(necesita), maxPorValorUsd: Math.round(maxValor), maxPorIngresoUsd: Math.round(maxIngreso),
    prestamoUsd: Math.round(prestamo), prestamoPesos: Math.round(pesos), prestamoUva: s.valorUva > 0 ? Math.round(pesos / s.valorUva) : 0,
    cuotaPesos: Math.round(cuota), cuotaUva: s.valorUva > 0 ? Math.round((cuota / s.valorUva) * 100) / 100 : 0,
    cuotaNecesariaPesos: Math.round(cuotaNecesaria), ingresoNecesario: Math.round(ingresoNecesario), faltanteUsd: Math.round(faltante),
    relacionCuota: d.ingresoHogar > 0 ? cuota / d.ingresoHogar : 0, veredicto,
  };
}

const ORDEN: Record<Veredicto, number> = { apto: 0, revisar: 1, no_apto: 2 };
const peor = (a: Veredicto, b: Veredicto): Veredicto => (ORDEN[a] >= ORDEN[b] ? a : b);

/** Todos los bancos, del mejor al peor para este comprador (primero los aptos, después la cuota más baja). */
export function compararBancos(d: DatosComprador, bancos: Banco[], s: Supuestos): ResultadoBanco[] {
  return bancos.map((b) => simularBanco(d, b, s)).sort((a, b) =>
    ORDEN[a.veredicto] - ORDEN[b.veredicto] || b.prestamoUsd - a.prestamoUsd || a.cuotaNecesariaPesos - b.cuotaNecesariaPesos);
}

export interface Motivo { tema: "bcra" | "ingreso" | "ahorro" | "trabajo" | "edad"; estado: Veredicto; texto: string }

export interface Precalificacion { veredicto: Veredicto; motivos: Motivo[]; mejor: ResultadoBanco | null; bancos: ResultadoBanco[] }

const usd = (n: number) => `USD\u00a0${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(Math.round(n))}`;
const pesos = (n: number) => `$\u00a0${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(Math.round(n))}`;

/** Junta todo: situación en el BCRA, ingreso, ahorro, trabajo y edad. El veredicto es el peor de los motivos. */
export function precalificar(d: DatosComprador, bancos: Banco[], s: Supuestos, bcra: ResumenInforme | null, chequesSinPagar = 0): Precalificacion {
  const lista = compararBancos(d, bancos, s);
  const mejor = lista[0] ?? null;
  const motivos: Motivo[] = [];

  if (!bcra) motivos.push({ tema: "bcra", estado: "revisar", texto: "Falta consultar la situación en el BCRA (poné su CUIT o CUIL)." });
  else if (chequesSinPagar > 0) motivos.push({ tema: "bcra", estado: "no_apto", texto: `Tiene ${chequesSinPagar} ${chequesSinPagar === 1 ? "cheque rechazado" : "cheques rechazados"} sin pagar. Ningún banco aprueba así.` });
  else if (bcra.judicial || (bcra.peorActual ?? 1) >= 3) motivos.push({ tema: "bcra", estado: "no_apto", texto: "Hoy figura con deudas atrasadas más de 90 días. Primero tiene que regularizarlas." });
  else if ((bcra.peorActual ?? 1) === 2) motivos.push({ tema: "bcra", estado: "revisar", texto: "Hoy tiene un atraso corto (situación 2). Si lo paga este mes, en 1 o 2 meses vuelve a normal." });
  else if ((bcra.peor12 ?? 1) >= 3) motivos.push({ tema: "bcra", estado: "revisar", texto: "Hoy está al día, pero en el último año tuvo atrasos largos. Algunos bancos piden 12 meses limpios." });
  else if ((bcra.peor12 ?? 1) === 2) motivos.push({ tema: "bcra", estado: "apto", texto: `Al día. Tuvo ${bcra.mesesConAtraso} ${bcra.mesesConAtraso === 1 ? "mes" : "meses"} con atraso corto en el último año.` });
  else motivos.push({ tema: "bcra", estado: "apto", texto: bcra.bancos ? `Al día en los ${bcra.bancos} ${bcra.bancos === 1 ? "banco" : "bancos"} donde tiene deudas, sin atrasos en 12 meses.` : "No tiene deudas informadas en el BCRA." });

  if (mejor) {
    const ahorroMin = d.precioUsd * (1 - mejor.banco.financiacionMax) + gastosUsd(d.precioUsd, s.gastosPct);
    if (d.ahorroUsd >= ahorroMin - 1) motivos.push({ tema: "ahorro", estado: "apto", texto: `El ahorro alcanza: necesita al menos ${usd(ahorroMin)} entre la parte que no financia el banco y los gastos.` });
    else {
      const falta = ahorroMin - d.ahorroUsd;
      motivos.push({ tema: "ahorro", estado: falta <= d.precioUsd * 0.05 ? "revisar" : "no_apto", texto: `Le faltan ${usd(falta)} de ahorro (el banco financia hasta el ${Math.round(mejor.banco.financiacionMax * 100)} % y hay ${usd(gastosUsd(d.precioUsd, s.gastosPct))} de gastos).` });
    }
    const pct = Math.round(mejor.banco.relacionCuotaIngreso * 100);
    if (d.ingresoHogar >= mejor.ingresoNecesario) motivos.push({ tema: "ingreso", estado: "apto", texto: `Con ${pesos(d.ingresoHogar)} de ingreso la cuota queda en el ${Math.round(mejor.relacionCuota * 100)} % (tope del banco: ${pct} %).` });
    else {
      const ratio = d.ingresoHogar > 0 ? mejor.ingresoNecesario / d.ingresoHogar - 1 : Infinity;
      motivos.push({ tema: "ingreso", estado: ratio <= 0.2 ? "revisar" : "no_apto", texto: `Para esa cuota el hogar tiene que ganar ${pesos(mejor.ingresoNecesario)} por mes. Puede sumar el ingreso de otra persona o pedir menos.` });
    }
  }

  if (d.empleo && d.antiguedadMeses != null) {
    const meses = Math.max(0, d.antiguedadMeses ?? 0);
    const pide = d.empleo === "dependencia" ? 12 : 24;
    const quien = d.empleo === "dependencia" ? "en relación de dependencia" : d.empleo === "monotributo" ? "monotributista" : "autónomo";
    motivos.push(meses >= pide
      ? { tema: "trabajo", estado: "apto", texto: `${meses >= 24 ? `${Math.floor(meses / 12)} años` : `${meses} meses`} de antigüedad como ${quien} (piden ${pide} meses).` }
      : { tema: "trabajo", estado: "revisar", texto: `Como ${quien} los bancos piden ${pide} meses de antigüedad y tiene ${meses}.` });
  }

  if (d.edad && mejor) {
    const alTerminar = d.edad + mejor.plazoAnios;
    const tope = mejor.banco.edadMaxFin;
    motivos.push(alTerminar <= tope
      ? { tema: "edad", estado: "apto", texto: `Termina de pagar a los ${alTerminar} años (el banco acepta hasta ${tope}).` }
      : { tema: "edad", estado: "revisar", texto: `Terminaría de pagar a los ${alTerminar} años y el banco acepta hasta ${tope}: conviene un plazo de ${Math.max(1, tope - d.edad)} años.` });
  }

  const veredicto = motivos.reduce<Veredicto>((v, m) => peor(v, m.estado), "apto");
  return { veredicto, motivos, mejor, bancos: lista };
}

export const VEREDICTOS: Record<Veredicto, { titulo: string; texto: string; color: "verde" | "ambar" | "rojo" }> = {
  apto: { titulo: "Puede sacar el crédito", texto: "Con estos datos tiene buenas chances de que el banco lo apruebe.", color: "verde" },
  revisar: { titulo: "Con ajustes, puede", texto: "Le falta poco: mirá los puntos en amarillo antes de mandarlo al banco.", color: "ambar" },
  no_apto: { titulo: "Hoy no califica", texto: "Hay algo que resolver primero. Ofrecele otra propiedad o volvé a consultar en unos meses.", color: "rojo" },
};

/**
 * Precio más alto que le entra con su ahorro y su ingreso en ese banco. Sale de dos topes:
 * - ahorro: precio·(1 + gastos - financiación) <= ahorro
 * - ingreso: precio·(1 + gastos) - ahorro <= lo que le prestan por ingreso
 */
export function precioMaximoUsd(d: Pick<DatosComprador, "ingresoHogar" | "ahorroUsd" | "plazoAnios">, banco: Banco, s: Supuestos): number {
  const g = Math.max(0, s.gastosPct) / 100;
  const meses = Math.min(Math.max(1, Math.round(d.plazoAnios)), banco.plazoMaxAnios) * 12;
  const porIngreso = s.dolar > 0 ? montoPorCuota(Math.max(0, d.ingresoHogar) * banco.relacionCuotaIngreso, banco.tna, meses) / s.dolar : 0;
  const ahorro = Math.max(0, d.ahorroUsd);
  const porAhorro = ahorro / Math.max(0.01, 1 + g - banco.financiacionMax);
  const porAmbos = (porIngreso + ahorro) / (1 + g);
  return Math.max(0, Math.floor(Math.min(porAhorro, porAmbos) / 500) * 500);
}

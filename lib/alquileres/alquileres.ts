// Contratos de alquiler y sus ajustes (Pro, pedido de Nico el 7/12/2026: "alquileres con ajuste automático por IPC").
//
// Reglas (DNU 70/2023): el índice y cada cuánto se ajusta los pactan las partes. Lo de todos los días es un contrato en pesos
// por 2 años que se ajusta cada 3 o 4 meses por IPC. Cómo se calcula el ajuste por IPC (lo que usan las calculadoras de
// alquiler y las inmobiliarias): el alquiler se multiplica por la inflación acumulada de los últimos N meses publicados.
// Como el INDEC publica cada mes a mediados del siguiente, para un ajuste del 1 de junio el último dato que hay es el de
// abril: se usan las variaciones de febrero, marzo y abril (N = 3). Es lo mismo que índice(abril) / índice(enero).
// Todo acá es puro y tiene test (alquileres.test.ts); la pantalla está en app/panel/alquileres.

import { mesTexto, sumarMes, variacionMensual, type Indices } from "./ipc";

export type IndiceAjuste = "ipc" | "fijo" | "ninguno";
export type EstadoContrato = "vigente" | "finalizado" | "rescindido";
export type MonedaAlquiler = "ARS" | "USD";

export interface Contrato {
  id: string;
  propiedad_id: string | null;
  propiedad_descripcion: string;
  inquilino_nombre: string;
  inquilino_telefono: string | null;
  propietario_nombre: string | null;
  propietario_telefono: string | null;
  /** "2026-03-01" */
  inicio: string;
  meses: number;
  monto_inicial: number;
  moneda: MonedaAlquiler;
  indice: IndiceAjuste;
  cada_meses: number;
  /** Solo para indice "fijo": cuánto sube en cada ajuste, en %. */
  porcentaje_fijo: number | null;
  dia_pago: number | null;
  deposito: number | null;
  /** Lo que cobra la inmobiliaria por administrar, en % del alquiler. */
  comision_admin_pct: number | null;
  notas: string | null;
  estado: EstadoContrato;
  asesor_id: string | null;
  created_at?: string;
}

export interface MesUsado { mes: string; variacion: number | null }

export interface DetalleAjuste {
  /** Primer y último mes de IPC que se usaron ("2026-02", "2026-04"). */
  desde?: string;
  hasta?: string;
  meses?: MesUsado[];
  /** El % se cargó o corrigió a mano. */
  manual?: boolean;
}

export interface Ajuste {
  id: string;
  contrato_id: string;
  /** Desde cuándo rige el monto nuevo ("2026-06-01"). */
  fecha: string;
  monto_anterior: number;
  monto_nuevo: number;
  porcentaje: number;
  indice: IndiceAjuste;
  detalle: DetalleAjuste | null;
  avisado_at: string | null;
  created_at?: string;
}

export interface Calculo {
  porcentaje: number;
  montoNuevo: number;
  /** Están todos los meses de IPC que hacen falta. Si no, el % es una estimación con lo que hay. */
  completo: boolean;
  faltan: string[];
  detalle: DetalleAjuste;
}

export const INDICES: Record<IndiceAjuste, { nombre: string; corto: string }> = {
  ipc: { nombre: "IPC del INDEC (inflación)", corto: "IPC" },
  fijo: { nombre: "Porcentaje fijo", corto: "Fijo" },
  ninguno: { nombre: "Sin ajuste", corto: "Sin ajuste" },
};

export const CADA_MESES = [1, 2, 3, 4, 6, 12] as const;
export const DURACIONES = [12, 24, 36] as const;

// ---------------------------------------------------------------- fechas (texto "AAAA-MM-DD", sin husos horarios)

const partes = (f: string) => f.slice(0, 10).split("-").map(Number) as [number, number, number];
const diasDelMes = (a: number, m: number) => new Date(Date.UTC(a, m, 0)).getUTCDate();
const dosDig = (n: number) => String(n).padStart(2, "0");

/** "2026-01-31" + 1 mes -> "2026-02-28" (si el día no existe, el último del mes). */
export function sumarMeses(fecha: string, n: number): string {
  const [a, m, d] = partes(fecha);
  const [na, nm] = sumarMes(`${a}-${dosDig(m)}`, n).split("-").map(Number);
  return `${na}-${dosDig(nm)}-${dosDig(Math.min(d, diasDelMes(na, nm)))}`;
}

/** Días de a hasta b (negativo si b ya pasó). */
export function diasEntre(a: string, b: string): number {
  const [a1, m1, d1] = partes(a), [a2, m2, d2] = partes(b);
  return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86_400_000);
}

/** "2026-06-01" -> "1 de junio de 2026"; corto: "1 jun". */
export function fechaTexto(fecha: string, corto = false): string {
  const [a, m, d] = partes(fecha);
  const mes = mesTexto(`${a}-${dosDig(m)}`).split(" ")[0];
  return corto ? `${d} ${mes.slice(0, 3)}` : `${d} de ${mes} de ${a}`;
}

/** Hoy como "AAAA-MM-DD" en Argentina (UTC-3). */
export function hoyAR(ahora = new Date()): string {
  return new Date(ahora.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);
}

// ---------------------------------------------------------------- contrato

/** Día en que termina (el día que se cumplen los meses). */
export function finContrato(c: Pick<Contrato, "inicio" | "meses">): string {
  return sumarMeses(c.inicio, c.meses);
}

/** Todas las fechas en que el contrato se ajusta (sin contar el inicio ni el fin). */
export function fechasDeAjuste(c: Pick<Contrato, "inicio" | "meses" | "cada_meses" | "indice">): string[] {
  if (c.indice === "ninguno" || !(c.cada_meses > 0)) return [];
  const r: string[] = [];
  for (let k = 1; k * c.cada_meses < c.meses; k++) r.push(sumarMeses(c.inicio, k * c.cada_meses));
  return r;
}

const ordenar = (aj: Ajuste[]) => [...aj].sort((a, b) => a.fecha.localeCompare(b.fecha));

/** El alquiler que corre en la fecha dada. */
export function montoVigente(c: Contrato, ajustes: Ajuste[], hoy: string): number {
  const ya = ordenar(ajustes.filter((a) => a.contrato_id === c.id && a.fecha <= hoy));
  return ya.length ? Number(ya.at(-1)!.monto_nuevo) : Number(c.monto_inicial);
}

/** El último monto cargado (sobre este se calcula el próximo ajuste, aunque el último todavía no haya empezado). */
export function ultimoMonto(c: Contrato, ajustes: Ajuste[]): number {
  const todos = ordenar(ajustes.filter((a) => a.contrato_id === c.id));
  return todos.length ? Number(todos.at(-1)!.monto_nuevo) : Number(c.monto_inicial);
}

/** Fechas de ajuste que todavía no se aplicaron, en orden. */
export function ajustesPendientes(c: Contrato, ajustes: Ajuste[]): string[] {
  const hechos = new Set(ajustes.filter((a) => a.contrato_id === c.id).map((a) => a.fecha.slice(0, 10)));
  return fechasDeAjuste(c).filter((f) => !hechos.has(f));
}

/** El próximo ajuste sin aplicar (puede estar atrasado). null si no quedan o el contrato no está vigente. */
export function proximoAjuste(c: Contrato, ajustes: Ajuste[]): string | null {
  if (c.estado !== "vigente") return null;
  return ajustesPendientes(c, ajustes)[0] ?? null;
}

export type Urgencia = "atrasado" | "pronto" | "mas_adelante";

/** atrasado: ya debía aplicarse; pronto: en los próximos 30 días. */
export function urgenciaAjuste(fecha: string, hoy: string): Urgencia {
  const d = diasEntre(hoy, fecha);
  if (d < 0) return "atrasado";
  return d <= 30 ? "pronto" : "mas_adelante";
}

/** Días hasta el fin del contrato. */
export function diasParaVencer(c: Contrato, hoy: string): number {
  return diasEntre(hoy, finContrato(c));
}

/** Avance del contrato de 0 a 1 (para la barrita). */
export function avanceContrato(c: Contrato, hoy: string): number {
  const total = diasEntre(c.inicio, finContrato(c));
  return total > 0 ? Math.min(1, Math.max(0, diasEntre(c.inicio, hoy) / total)) : 0;
}

// ---------------------------------------------------------------- cálculo del ajuste

const redondear = (n: number) => Math.round(n);
const pctRedondo = (n: number) => Math.round(n * 100) / 100;

/**
 * Ajuste por IPC para un alquiler que cambia en `fecha` cada `cadaMeses` meses: inflación acumulada de los meses
 * fecha-cadaMeses-1 a fecha-2 (los últimos publicados). Si falta algún mes, calcula con los que hay y avisa cuáles faltan.
 */
export function calcularIpc(monto: number, fecha: string, cadaMeses: number, indices: Indices): Calculo {
  const mesAjuste = fecha.slice(0, 7);
  const hasta = sumarMes(mesAjuste, -2);
  const desde = sumarMes(hasta, -(cadaMeses - 1));
  const meses: MesUsado[] = [];
  for (let i = 0; i < cadaMeses; i++) {
    const mes = sumarMes(desde, i);
    meses.push({ mes, variacion: variacionMensual(indices, mes) });
  }
  // Con los índices enteros (más exacto que multiplicar las variaciones ya redondeadas).
  const ultimoConDato = [...meses].reverse().find((m) => m.variacion !== null);
  const base = indices[sumarMes(desde, -1)];
  const fin = ultimoConDato ? indices[ultimoConDato.mes] : undefined;
  const factor = base && fin ? fin / base : 1;
  const faltan = meses.filter((m) => m.variacion === null).map((m) => m.mes);
  const porcentaje = pctRedondo((factor - 1) * 100);
  return { porcentaje, montoNuevo: redondear(monto * factor), completo: faltan.length === 0, faltan, detalle: { desde, hasta, meses } };
}

/** El ajuste que toca en `fecha`, según el índice del contrato. */
export function calcularAjuste(c: Contrato, monto: number, fecha: string, indices: Indices): Calculo {
  if (c.indice === "ipc") return calcularIpc(monto, fecha, c.cada_meses, indices);
  const pct = c.indice === "fijo" ? Number(c.porcentaje_fijo) || 0 : 0;
  return { porcentaje: pctRedondo(pct), montoNuevo: redondear(monto * (1 + pct / 100)), completo: true, faltan: [], detalle: {} };
}

/** Recalcula con un % cargado a mano (por ejemplo si el contrato usa otro índice o falta un dato). */
export function conPorcentaje(monto: number, porcentaje: number): number {
  return redondear(monto * (1 + porcentaje / 100));
}

// ---------------------------------------------------------------- tablero

export interface ProximoAjuste { contrato: Contrato; fecha: string; urgencia: Urgencia; montoActual: number; calculo: Calculo }

/** Próximos ajustes de todos los contratos vigentes, primero los atrasados. */
export function agendaDeAjustes(contratos: Contrato[], ajustes: Ajuste[], indices: Indices, hoy: string): ProximoAjuste[] {
  const r: ProximoAjuste[] = [];
  for (const c of contratos) {
    const fecha = proximoAjuste(c, ajustes);
    if (!fecha) continue;
    const montoActual = ultimoMonto(c, ajustes);
    r.push({ contrato: c, fecha, urgencia: urgenciaAjuste(fecha, hoy), montoActual, calculo: calcularAjuste(c, montoActual, fecha, indices) });
  }
  return r.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

export interface Resumen {
  vigentes: number;
  /** Suma de los alquileres en pesos que corren hoy. */
  alquileresMes: number;
  /** Lo que deja la administración por mes, en pesos. */
  comisionMes: number;
  ajustesEsteMes: number;
  atrasados: number;
  porVencer: number;
}

export function resumenCartera(contratos: Contrato[], ajustes: Ajuste[], hoy: string): Resumen {
  const vig = contratos.filter((c) => c.estado === "vigente");
  let alquileresMes = 0, comisionMes = 0, ajustesEsteMes = 0, atrasados = 0, porVencer = 0;
  for (const c of vig) {
    const monto = montoVigente(c, ajustes, hoy);
    if (c.moneda === "ARS") {
      alquileresMes += monto;
      comisionMes += monto * (Number(c.comision_admin_pct) || 0) / 100;
    }
    const prox = proximoAjuste(c, ajustes);
    if (prox) {
      const u = urgenciaAjuste(prox, hoy);
      if (u === "atrasado") atrasados++;
      else if (u === "pronto") ajustesEsteMes++;
    }
    const d = diasParaVencer(c, hoy);
    if (d >= 0 && d <= 90) porVencer++;
  }
  return { vigentes: vig.length, alquileresMes: redondear(alquileresMes), comisionMes: redondear(comisionMes), ajustesEsteMes, atrasados, porVencer };
}

// ---------------------------------------------------------------- avisos

const plata = (n: number, moneda: MonedaAlquiler) => `${moneda === "USD" ? "US$" : "$"} ${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(Math.round(n))}`;
const pctTexto = (n: number) => `${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(n)} %`;
const primerNombre = (t: string | null) => (t ?? "").trim().split(/\s+/)[0] ?? "";

/** De qué meses sale el ajuste, en palabras: "IPC de febrero a abril de 2026". */
export function origenAjuste(indice: IndiceAjuste, detalle: DetalleAjuste | null): string {
  if (indice === "fijo") return "el porcentaje fijo del contrato";
  if (indice !== "ipc" || !detalle?.desde || !detalle.hasta) return "lo pactado en el contrato";
  if (detalle.desde === detalle.hasta) return `la inflación (IPC del INDEC) de ${mesTexto(detalle.hasta)}`;
  const [d, h] = [mesTexto(detalle.desde), mesTexto(detalle.hasta)];
  const mismoAnio = detalle.desde.slice(0, 4) === detalle.hasta.slice(0, 4);
  return `la inflación (IPC del INDEC) de ${mismoAnio ? d.split(" ")[0] : d} a ${h}`;
}

export interface DatosAviso {
  nombre: string | null;
  propiedad: string;
  fecha: string;
  montoAnterior: number;
  montoNuevo: number;
  porcentaje: number;
  indice: IndiceAjuste;
  detalle: DetalleAjuste | null;
  moneda: MonedaAlquiler;
  diaPago?: number | null;
  inmobiliaria?: string | null;
}

/** Mensaje de WhatsApp para el inquilino. */
export function avisoInquilino(d: DatosAviso): string {
  const hola = primerNombre(d.nombre) ? `Hola ${primerNombre(d.nombre)}!` : "Hola!";
  return [
    `${hola} Te escribimos${d.inmobiliaria ? ` de ${d.inmobiliaria}` : ""} por el alquiler de ${d.propiedad}.`,
    `Como dice el contrato, desde el ${fechaTexto(d.fecha)} el alquiler se ajusta según ${origenAjuste(d.indice, d.detalle)}: sube ${pctTexto(d.porcentaje)}.`,
    `• Hasta ahora: ${plata(d.montoAnterior, d.moneda)}`,
    `• Desde ${fechaTexto(d.fecha, true)}: ${plata(d.montoNuevo, d.moneda)} por mes`,
    d.diaPago ? `Se sigue pagando hasta el día ${d.diaPago} de cada mes.` : "",
    `Cualquier duda, escribinos. ¡Gracias!`,
  ].filter(Boolean).join("\n");
}

/** Mensaje de WhatsApp para el dueño. */
export function avisoPropietario(d: DatosAviso): string {
  const hola = primerNombre(d.nombre) ? `Hola ${primerNombre(d.nombre)}!` : "Hola!";
  return [
    `${hola} Te avisamos que el alquiler de ${d.propiedad} se ajusta desde el ${fechaTexto(d.fecha)} según ${origenAjuste(d.indice, d.detalle)}.`,
    `Pasa de ${plata(d.montoAnterior, d.moneda)} a ${plata(d.montoNuevo, d.moneda)} por mes (${pctTexto(d.porcentaje)}). Ya le avisamos al inquilino.`,
  ].join("\n");
}

/** "5491155550000" a partir de lo que haya cargado. Si no tiene característica de país, se asume Argentina. */
export function telefonoWhatsApp(t: string | null): string | null {
  const n = (t ?? "").replace(/\D/g, "");
  if (n.length < 8) return null;
  return n.startsWith("54") ? n : `549${n.replace(/^0/, "")}`;
}

// Situación crediticia de una persona en la Central de Deudores del BCRA (pedido de Walter, 29/11/2026: "algo parecido al
// historial crediticio, para el crédito hipotecario").
//
// El BCRA publica gratis y sin clave la Central de Deudores (https://api.bcra.gob.ar, "Central de Deudores v1.0"):
//   GET /centraldedeudores/v1.0/Deudas/{cuit}                 -> deudas del último mes informado, por banco
//   GET /centraldedeudores/v1.0/Deudas/Historicas/{cuit}      -> los últimos 24 meses
//   GET /centraldedeudores/v1.0/Deudas/ChequesRechazados/{cuit} -> cheques rechazados
// Un 404 quiere decir "no figura": no tiene deudas informadas (o cheques). Los montos vienen en MILES de pesos.
// En la fase 1 (demo) no se llama al BCRA: se usan informes de ejemplo (lib/credito/demo.ts). Todo lo de acá es puro y
// tiene test; la llamada de verdad está en consultarBcra(), que recibe el fetch para poder probarla.

export type Situacion = 1 | 2 | 3 | 4 | 5 | 6;

export interface DeudaEntidad {
  entidad: string;
  situacion: Situacion;
  /** Pesos (ya multiplicado por mil). */
  monto: number;
  diasAtraso: number;
  enRevision: boolean;
  procesoJudicial: boolean;
  refinanciada: boolean;
}

export interface MesHistorial { periodo: string; peorSituacion: Situacion | null; monto: number }

export interface InformeCrediticio {
  cuit: string;
  nombre: string | null;
  /** "2026-10": último mes que informó el BCRA. */
  periodo: string | null;
  deudas: DeudaEntidad[];
  historial: MesHistorial[];
  chequesSinPagar: number;
  chequesPagados: number;
  montoChequesSinPagar: number;
  /** De dónde salió: el BCRA de verdad o un ejemplo de la demo. */
  fuente: "bcra" | "demo";
  consultadoEl: string;
}

export const SITUACIONES: Record<Situacion, { corto: string; texto: string; color: "verde" | "ambar" | "rojo" }> = {
  1: { corto: "Normal", texto: "Paga al día (hasta 31 días de atraso)", color: "verde" },
  2: { corto: "Riesgo bajo", texto: "Atrasos de 31 a 90 días", color: "ambar" },
  3: { corto: "Con problemas", texto: "Atrasos de 90 a 180 días", color: "rojo" },
  4: { corto: "Alto riesgo", texto: "Atrasos de 180 días a un año", color: "rojo" },
  5: { corto: "Irrecuperable", texto: "Más de un año de atraso", color: "rojo" },
  6: { corto: "Irrecuperable técnica", texto: "Deuda con un banco liquidado", color: "rojo" },
};

/** Deja solo los números. "20-30123456-7" -> "20301234567". */
export function limpiarCuit(texto: string): string {
  return String(texto ?? "").replace(/\D/g, "").slice(0, 11);
}

/** CUIT/CUIL válido: 11 números, prefijo conocido y dígito verificador correcto. */
export function cuitValido(texto: string): boolean {
  const c = limpiarCuit(texto);
  if (c.length !== 11) return false;
  if (!["20", "23", "24", "25", "26", "27", "30", "33", "34"].includes(c.slice(0, 2))) return false;
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce((s, p, i) => s + p * Number(c[i]), 0);
  const resto = 11 - (suma % 11);
  const dv = resto === 11 ? 0 : resto === 10 ? 9 : resto;
  return dv === Number(c[10]);
}

/** "20301234567" -> "20-30123456-7" */
export function cuitTexto(texto: string): string {
  const c = limpiarCuit(texto);
  return c.length === 11 ? `${c.slice(0, 2)}-${c.slice(2, 10)}-${c.slice(10)}` : c;
}

/** "202610" -> "2026-10" */
function periodoISO(p: unknown): string | null {
  const s = String(p ?? "").replace(/\D/g, "");
  return s.length === 6 ? `${s.slice(0, 4)}-${s.slice(4)}` : null;
}

function situacion(n: unknown): Situacion {
  const v = Math.round(Number(n));
  return (v >= 1 && v <= 6 ? v : 1) as Situacion;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- respuestas del BCRA: forma libre que se valida acá */
function leerEntidades(lista: any): DeudaEntidad[] {
  if (!Array.isArray(lista)) return [];
  return lista.map((e: any) => ({
    entidad: String(e?.entidad ?? "Entidad sin nombre").trim().slice(0, 120),
    situacion: situacion(e?.situacion),
    monto: Math.max(0, Math.round(Number(e?.monto) * 1000) || 0),
    diasAtraso: Math.max(0, Number(e?.diasAtrasoPago) || 0),
    enRevision: e?.enRevision === true,
    procesoJudicial: e?.procesoJud === true || e?.situacionJuridica === true,
    refinanciada: e?.refinanciaciones === true || e?.recategorizacionOblig === true,
  }));
}

/** Arma el informe a partir de las tres respuestas del BCRA (null = 404, no figura). */
export function leerRespuestaBcra(cuit: string, deudas: any | null, historicas: any | null, cheques: any | null, ahora = new Date()): InformeCrediticio {
  const rD = deudas?.results ?? null;
  const ultimo = Array.isArray(rD?.periodos) ? rD.periodos[0] : null;
  const rH = historicas?.results ?? null;
  const historial: MesHistorial[] = (Array.isArray(rH?.periodos) ? rH.periodos : [])
    .map((p: any) => {
      const ent = leerEntidades(p?.entidades);
      return {
        periodo: periodoISO(p?.periodo) ?? "",
        peorSituacion: ent.length ? (Math.max(...ent.map((e) => e.situacion)) as Situacion) : null,
        monto: ent.reduce((s, e) => s + e.monto, 0),
      };
    })
    .filter((m: MesHistorial) => m.periodo)
    .sort((a: MesHistorial, b: MesHistorial) => a.periodo.localeCompare(b.periodo))
    .slice(-24);

  let sinPagar = 0, pagados = 0, montoSinPagar = 0;
  for (const causal of Array.isArray(cheques?.results?.causales) ? cheques.results.causales : []) {
    for (const ent of Array.isArray(causal?.entidades) ? causal.entidades : []) {
      for (const d of Array.isArray(ent?.detalle) ? ent.detalle : []) {
        if (d?.fechaPago) pagados++;
        else { sinPagar++; montoSinPagar += Math.max(0, Number(d?.monto) || 0); }
      }
    }
  }
  const nombre = rD?.denominacion ?? rH?.denominacion ?? cheques?.results?.denominacion ?? null;
  return {
    cuit: limpiarCuit(cuit),
    nombre: nombre ? String(nombre).trim().slice(0, 120) : null,
    periodo: periodoISO(ultimo?.periodo) ?? historial.at(-1)?.periodo ?? null,
    deudas: leerEntidades(ultimo?.entidades),
    historial,
    chequesSinPagar: sinPagar,
    chequesPagados: pagados,
    montoChequesSinPagar: Math.round(montoSinPagar),
    fuente: "bcra",
    consultadoEl: ahora.toISOString(),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export const BCRA_BASE = "https://api.bcra.gob.ar/centraldedeudores/v1.0/Deudas";

/** Consulta las tres partes al BCRA. `pedir` es fetch (se pasa para poder probarlo). Tira error si el BCRA no contesta. */
export async function consultarBcra(cuit: string, pedir: typeof fetch = fetch, msTope = 8000): Promise<InformeCrediticio> {
  const c = limpiarCuit(cuit);
  if (!cuitValido(c)) throw new Error("CUIT o CUIL inválido");
  const traer = async (ruta: string) => {
    const r = await pedir(`${BCRA_BASE}${ruta}/${c}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(msTope) });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`El BCRA respondió ${r.status}`);
    return r.json();
  };
  const [d, h, ch] = await Promise.all([traer(""), traer("/Historicas"), traer("/ChequesRechazados")]);
  return leerRespuestaBcra(c, d, h, ch);
}

// ---------- lectura del informe ----------

export interface ResumenInforme {
  deudaTotal: number;
  peorActual: Situacion | null;
  /** Peor situación de los últimos 12 meses. */
  peor12: Situacion | null;
  mesesConAtraso: number;
  bancos: number;
  judicial: boolean;
}

export function resumirInforme(inf: InformeCrediticio): ResumenInforme {
  const ult12 = inf.historial.slice(-12);
  const peores = ult12.map((m) => m.peorSituacion).filter((s): s is Situacion => s !== null);
  return {
    deudaTotal: inf.deudas.reduce((s, d) => s + d.monto, 0),
    peorActual: inf.deudas.length ? (Math.max(...inf.deudas.map((d) => d.situacion)) as Situacion) : null,
    peor12: peores.length ? (Math.max(...peores) as Situacion) : null,
    mesesConAtraso: ult12.filter((m) => (m.peorSituacion ?? 1) >= 2).length,
    bancos: new Set(inf.deudas.map((d) => d.entidad)).size,
    judicial: inf.deudas.some((d) => d.procesoJudicial),
  };
}

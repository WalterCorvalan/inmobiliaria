// Índice de precios al consumidor (IPC) del INDEC, nivel general nacional, base diciembre 2016 = 100.
//
// Es el índice que usan casi todos los contratos de alquiler desde el DNU 70/2023 (índice y frecuencia los pactan las
// partes). El INDEC lo publica gratis una vez por mes, a mediados del mes siguiente (el de octubre sale en noviembre).
// La serie oficial está en datos.gob.ar (serie 148.3_INIVELNAL_DICI_M_26): el servidor la pide al cargar la pantalla de
// alquileres (lib/alquileres/ipcServidor.ts). Si esa página no contesta (pasa seguido), se usa esta tabla, que se carga a
// mano. Valores revisados el 7/12/2026 contra la serie del INDEC (último dato: octubre 2026).

/** "2026-10" -> valor del índice de ese mes. */
export type Indices = Record<string, number>;

export const INDICES_IPC: Indices = {
  "2023-12": 3533.19,
  "2024-01": 4261.53, "2024-02": 4825.79, "2024-03": 5357.09, "2024-04": 5830.23, "2024-05": 6073.72, "2024-06": 6351.71,
  "2024-07": 6607.75, "2024-08": 6883.44, "2024-09": 7122.24, "2024-10": 7313.95, "2024-11": 7491.43, "2024-12": 7694.01,
  "2025-01": 7864.1, "2025-02": 8053.0, "2025-03": 8353.3, "2025-04": 8585.6, "2025-05": 8714.5, "2025-06": 8855.6,
  "2025-07": 9024.0, "2025-08": 9193.2, "2025-09": 9384.1, "2025-10": 9603.9, "2025-11": 9841.4, "2025-12": 10121.4,
  "2026-01": 10413.0, "2026-02": 10714.6, "2026-03": 11077.1, "2026-04": 11363.1, "2026-05": 11607.4, "2026-06": 11826.4,
  "2026-07": 12076.4, "2026-08": 12276.8, "2026-09": 12514.2, "2026-10": 12785.9,
};

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** "2026-10" + 3 -> "2027-01". */
export function sumarMes(mes: string, n: number): string {
  const [a, m] = mes.split("-").map(Number);
  const t = a * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}

/** "2026-10" -> "octubre 2026"; con corto: "oct 26". */
export function mesTexto(mes: string, corto = false): string {
  const [a, m] = mes.split("-");
  const nombre = MESES[Number(m) - 1] ?? m;
  return corto ? `${nombre.slice(0, 3)} ${a.slice(2)}` : `${nombre} ${a}`;
}

/** Variación del mes en %, con un decimal como la publica el INDEC. null si falta el mes o el anterior. */
export function variacionMensual(indices: Indices, mes: string): number | null {
  const hoy = indices[mes], antes = indices[sumarMes(mes, -1)];
  if (!hoy || !antes) return null;
  return Math.round((hoy / antes - 1) * 1000) / 10;
}

/** Último mes con dato. */
export function ultimoMes(indices: Indices): string | null {
  const meses = Object.keys(indices).filter((k) => indices[k] > 0).sort();
  return meses.at(-1) ?? null;
}

/** La tabla fija completada (o corregida) con lo que vino del INDEC. */
export function mezclarIndices(base: Indices, nuevos: Indices): Indices {
  const r: Indices = { ...base };
  for (const [k, v] of Object.entries(nuevos)) if (/^\d{4}-\d{2}$/.test(k) && Number.isFinite(v) && v > 0) r[k] = v;
  return r;
}

/**
 * Lee la respuesta de la API de series de datos.gob.ar:
 * { data: [["2026-10-01", 12785.9], ...] }. Ignora filas raras.
 */
export function leerSerieDatosGob(json: unknown): Indices {
  const data = (json as { data?: unknown })?.data;
  const r: Indices = {};
  if (!Array.isArray(data)) return r;
  for (const fila of data) {
    if (!Array.isArray(fila)) continue;
    const [fecha, valor] = fila;
    const mes = typeof fecha === "string" ? fecha.slice(0, 7) : "";
    const n = Number(valor);
    if (/^\d{4}-\d{2}$/.test(mes) && Number.isFinite(n) && n > 0) r[mes] = n;
  }
  return r;
}

/**
 * El INDEC publica el IPC de un mes a mediados del mes siguiente. Devuelve el mes del que todavía falta el dato y cuándo
 * sale, más o menos (el día exacto está en el calendario del INDEC).
 */
export function proximoDato(indices: Indices): { mes: string; saleEn: string } | null {
  const u = ultimoMes(indices);
  if (!u) return null;
  const mes = sumarMes(u, 1);
  return { mes, saleEn: `mediados de ${mesTexto(sumarMes(mes, 1))}` };
}

// Pide el IPC al INDEC (API de series de datos.gob.ar, gratis y sin clave) desde el servidor y lo suma a la tabla fija.
// Si la página no contesta en pocos segundos, se usa la tabla de lib/alquileres/ipc.ts: la pantalla nunca queda trabada.
import { INDICES_IPC, leerSerieDatosGob, mezclarIndices, ultimoMes, type Indices } from "./ipc";

export const SERIE_IPC = "148.3_INIVELNAL_DICI_M_26";
const URL_SERIE = `https://apis.datos.gob.ar/series/api/series/?ids=${SERIE_IPC}&limit=24&sort=desc&format=json`;

export interface IpcCargado { indices: Indices; fuente: "indec" | "tabla"; ultimo: string | null }

export async function obtenerIndicesIpc(opciones: { pedir?: typeof fetch; msTope?: number; sinRed?: boolean } = {}): Promise<IpcCargado> {
  const { pedir = fetch, msTope = 3500, sinRed = false } = opciones;
  if (!sinRed) {
    try {
      const r = await pedir(URL_SERIE, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(msTope) });
      if (r.ok) {
        const nuevos = leerSerieDatosGob(await r.json());
        if (Object.keys(nuevos).length) {
          const indices = mezclarIndices(INDICES_IPC, nuevos);
          return { indices, fuente: "indec", ultimo: ultimoMes(indices) };
        }
      }
    } catch {
      // Sin respuesta: sigue con la tabla.
    }
  }
  return { indices: INDICES_IPC, fuente: "tabla", ultimo: ultimoMes(INDICES_IPC) };
}

import { NextResponse, type NextRequest } from "next/server";
import { conEmpresaDeSesion } from "@/lib/empresa/sesion";
import { buscarComparablesML, ErrorPortal } from "@/lib/mercado/mercadoLibre";
import { resumirMercado, type BusquedaMercado } from "@/lib/mercado/precioMercado";
import { OPERACIONES, TIPOS } from "@/lib/propiedades/propiedades";
import { ipDesdeRequest, rateLimit } from "@/lib/rateLimit";

// Valor de mercado de una propiedad (13/12/2026): publicaciones parecidas de Mercado Libre y su resumen por m².
// En el MODO DEMO contesta lib/demo/apiDemo.ts con publicaciones de ejemplo.
const limpio = (v: string | null, max = 60) => (v ?? "").replace(/[^\p{L}\p{N} .\-]/gu, "").trim().slice(0, max);

function leerBusqueda(p: URLSearchParams): BusquedaMercado | null {
  const tipo = p.get("tipo") ?? "", operacion = p.get("operacion") ?? "", barrio = limpio(p.get("barrio"));
  if (!(TIPOS as readonly string[]).includes(tipo) || !(OPERACIONES as readonly string[]).includes(operacion) || !barrio) return null;
  const m2 = Number(p.get("m2")), amb = Number(p.get("ambientes"));
  return { tipo, operacion: operacion as BusquedaMercado["operacion"], barrio, ciudad: limpio(p.get("ciudad")) || null, m2: m2 > 0 && m2 < 100_000 ? m2 : null, ambientes: amb > 0 && amb < 30 ? amb : null };
}

async function GET_(req: NextRequest) {
  const limite = await rateLimit(ipDesdeRequest(req), { limite: 60, ventanaMs: 10 * 60_000, proyecto: "v2" });
  if (!limite.ok) return NextResponse.json({ error: "Hiciste muchas consultas seguidas. Probá en unos minutos." }, { status: 429 });
  const b = leerBusqueda(req.nextUrl.searchParams);
  if (!b) return NextResponse.json({ error: "Falta el tipo, la operación o el barrio." }, { status: 400 });
  try {
    const comparables = await buscarComparablesML(b);
    return NextResponse.json({ comparables: comparables.slice(0, 40), resumen: resumirMercado(comparables, b), demo: false });
  } catch (e) {
    return NextResponse.json({ error: e instanceof ErrorPortal ? e.message : "No se pudo consultar el valor de mercado." }, { status: 502 });
  }
}

export const GET = conEmpresaDeSesion(GET_);

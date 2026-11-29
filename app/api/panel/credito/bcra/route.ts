import { NextResponse } from "next/server";
import { conEmpresaDeSesion } from "@/lib/empresa/sesion";
import { consultarBcra, cuitValido, limpiarCuit } from "@/lib/credito/bcra";
import { ipDesdeRequest, rateLimit } from "@/lib/rateLimit";
import { registrarError } from "@/lib/panel/logger";

// Situación crediticia de un CUIT/CUIL en la Central de Deudores del BCRA (gratis y sin clave). Solo con sesión del panel.
// En la demo esta ruta no se llama: la contesta lib/demo/apiDemo.ts con un informe de ejemplo.
export const GET = conEmpresaDeSesion(async (req: Request) => {
  const limite = await rateLimit(ipDesdeRequest(req), { limite: 30, ventanaMs: 10 * 60_000 });
  if (!limite.ok) return NextResponse.json({ error: "Hiciste muchas consultas seguidas. Probá en unos minutos." }, { status: 429 });
  const cuit = limpiarCuit(new URL(req.url).searchParams.get("cuit") ?? "");
  if (!cuitValido(cuit)) return NextResponse.json({ error: "Ese CUIT o CUIL no es válido. Revisá los 11 números." }, { status: 400 });
  try {
    return NextResponse.json({ informe: await consultarBcra(cuit) });
  } catch (e) {
    registrarError("api/panel/credito/bcra", e, {});
    return NextResponse.json({ error: "El BCRA no respondió. Probá de nuevo en un rato." }, { status: 502 });
  }
});

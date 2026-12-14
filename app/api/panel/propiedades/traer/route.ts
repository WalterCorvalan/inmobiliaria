import { NextResponse, type NextRequest } from "next/server";
import { conEmpresaDeSesion } from "@/lib/empresa/sesion";
import { camposCompletados } from "@/lib/propiedades/traerDeLink";
import { ErrorTraer, traerDeLink } from "@/lib/propiedades/traerDeLinkServidor";
import { ipDesdeRequest, rateLimit } from "@/lib/rateLimit";

// Traer los datos y las fotos de un aviso al formulario de la propiedad (13/12/2026). No guarda nada: el asesor revisa
// antes de guardar. En el MODO DEMO contesta lib/demo/apiDemo.ts.
async function POST_(req: NextRequest) {
  const limite = await rateLimit(ipDesdeRequest(req), { limite: 30, ventanaMs: 10 * 60_000, proyecto: "v2" });
  if (!limite.ok) return NextResponse.json({ error: "Muchos pedidos seguidos. Probá en unos minutos." }, { status: 429 });
  const cuerpo = await req.json().catch(() => ({}));
  const link = String(cuerpo?.link ?? "").slice(0, 600).trim();
  if (!link) return NextResponse.json({ error: "Pegá el link del aviso." }, { status: 400 });
  try {
    const datos = await traerDeLink(link);
    return NextResponse.json({ datos, completados: camposCompletados(datos) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof ErrorTraer ? e.message : "No se pudo traer el aviso." }, { status: 502 });
  }
}

export const POST = conEmpresaDeSesion(POST_);

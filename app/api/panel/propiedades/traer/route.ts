import { NextResponse, type NextRequest } from "next/server";
import { conEmpresaDeSesion } from "@/lib/empresa/sesion";
import { ErrorPortal, traerAviso } from "@/lib/mercado/mercadoLibre";
import { camposCompletados, sitioDelLink } from "@/lib/propiedades/traerDeLink";
import { ipDesdeRequest, rateLimit } from "@/lib/rateLimit";

// Traer los datos y las fotos de un aviso (Mercado Libre, Zonaprop, Argenprop o Properati) al formulario de la propiedad
// (13/12/2026). No guarda nada: devuelve los datos y el asesor revisa antes de guardar. En el MODO DEMO contesta lib/demo/apiDemo.ts.
async function POST_(req: NextRequest) {
  const limite = await rateLimit(ipDesdeRequest(req), { limite: 30, ventanaMs: 10 * 60_000, proyecto: "v2" });
  if (!limite.ok) return NextResponse.json({ error: "Trajiste muchos avisos seguidos. Probá en unos minutos." }, { status: 429 });
  const cuerpo = await req.json().catch(() => ({}));
  const link = String(cuerpo?.link ?? "").trim().slice(0, 500);
  if (!sitioDelLink(link)) return NextResponse.json({ error: "Pegá el link de un aviso de Mercado Libre, Zonaprop, Argenprop o Properati." }, { status: 400 });
  try {
    const datos = await traerAviso(link);
    return NextResponse.json({ datos, completados: camposCompletados(datos) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof ErrorPortal ? e.message : "No se pudo traer el aviso." }, { status: 502 });
  }
}

export const POST = conEmpresaDeSesion(POST_);

import { NextResponse } from "next/server";
import { conEmpresaDeSesion } from "@/lib/empresa/sesion";
import { empresaActual } from "@/lib/empresa/db";
import { firmarSubidaR2, r2Configurado, urlPublicaR2 } from "@/lib/storage/r2";
import { TIPOS_FOTO } from "@/lib/propiedades/propiedades";
import { ipDesdeRequest, rateLimit } from "@/lib/rateLimit";

// Da una dirección firmada para que el navegador suba UNA foto de una propiedad derecho a R2 (no pasa por el servidor).
// Queda en la carpeta de la empresa de quien la sube (propiedades/<empresa>/...), con un nombre que no se repite.
// Solo JPG, PNG o WebP. En la demo no se llama: la contesta lib/demo/apiDemo.ts y la foto queda solo en la pantalla.
export const POST = conEmpresaDeSesion(async (req: Request) => {
  const limite = await rateLimit(ipDesdeRequest(req), { limite: 120, ventanaMs: 10 * 60_000 });
  if (!limite.ok) return NextResponse.json({ error: "Subiste muchas fotos seguidas. Probá en unos minutos." }, { status: 429 });
  if (!r2Configurado()) {
    return NextResponse.json({ error: "La subida de fotos todavía no está configurada (faltan las variables R2_*). Mientras tanto podés pegar la dirección de la foto." }, { status: 503 });
  }
  const body = await req.json().catch(() => ({}));
  const contentType = String(body?.contentType ?? "");
  const extension = TIPOS_FOTO[contentType];
  if (!extension) return NextResponse.json({ error: "Solo se aceptan fotos JPG, PNG o WebP." }, { status: 400 });

  const key = `propiedades/${empresaActual()}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${extension}`;
  const uploadUrl = await firmarSubidaR2(key, contentType);
  return NextResponse.json({ uploadUrl, publicUrl: urlPublicaR2(key) });
});

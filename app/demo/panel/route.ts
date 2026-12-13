import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_DEMO, esModoDemo } from "@/lib/demo/modo";

// Panel de ejemplo para los visitantes de la demo (fase 2, 13/12/2026). Con la base real conectada, deja la cookie que
// hace que ESTE navegador vea el panel con datos de ejemplo (nunca datos reales) y lo lleva al panel. Dura 1 día; al ir al
// login o a /registro se borra.
export function GET(request: NextRequest) {
  // ?a=/panel/visitas abre directo ese módulo (los enlaces de la demo). Solo rutas del panel.
  const a = request.nextUrl.searchParams.get("a") ?? "";
  const ruta = /^\/panel(\/[a-z0-9\-\/]*)?$/.test(a) ? a : "/panel";
  const destino = new URL(ruta, request.url);
  const respuesta = NextResponse.redirect(destino, 303);
  if (!esModoDemo()) respuesta.cookies.set(COOKIE_DEMO, "1", { path: "/", maxAge: 60 * 60 * 24, sameSite: "lax", httpOnly: false, secure: destino.protocol === "https:" });
  return respuesta;
}

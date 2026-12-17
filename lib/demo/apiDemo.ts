/* eslint-disable @typescript-eslint/no-explicit-any -- base de mentira del modo demo: imita la forma libre de las respuestas de Supabase */
// Respuestas de las rutas /api del panel en el MODO DEMO: no se conecta a Meta ni a ninguna base. Lo que el panel pide
// para mostrar (configuración de canales, plantillas) sale de los datos de ejemplo; lo que "manda" o "guarda" responde
// que salió bien, sin hacer nada de verdad.
import { NextResponse, type NextRequest } from "next/server";
import { crearDatosDemo } from "./datos";
import { informeDemo } from "@/lib/credito/demo";
import { cuitValido } from "@/lib/credito/bcra";
import { comparablesDemo } from "@/lib/mercado/demo";
import { resumirMercado, type BusquedaMercado } from "@/lib/mercado/precioMercado";
import { camposCompletados, sitioDelLink, type DatosTraidos } from "@/lib/propiedades/traerDeLink";

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

const NO_CONECTA = "En la demo no se conecta con Meta. Cuando tengas tu cuenta, este botón queda andando.";

export async function respuestaApiDemo(req: NextRequest): Promise<NextResponse> {
  const ruta = req.nextUrl.pathname;
  const metodo = req.method;
  if (ruta.startsWith("/api/cron/") || ruta.includes("/webhooks/")) return NextResponse.json({ ok: true, demo: true });
  const t = crearDatosDemo();

  if (metodo === "GET") {
    if (ruta.endsWith("/branding")) {
      const c = t.configuracion_empresa[0];
      return NextResponse.json({ nombre: c.branding_nombre, logoUrl: null, color: c.branding_color_primario });
    }
    const canal = ruta.match(/^\/api\/panel\/(whatsapp|instagram|messenger)\/configuracion$/)?.[1];
    if (canal) return NextResponse.json({ config: t[`${canal}_configuracion`][0], tokenCargado: true, secretos: { appSecret: true, metaAppSecret: true } });
    if (ruta.endsWith("/whatsapp/templates")) return NextResponse.json({ templates: t.whatsapp_templates });
    if (ruta.endsWith("/credito/bcra")) {
      const cuit = req.nextUrl.searchParams.get("cuit") ?? "";
      if (!cuitValido(cuit)) return NextResponse.json({ error: "Ese CUIT o CUIL no es válido. Revisá los 11 números." }, { status: 400 });
      return NextResponse.json({ informe: informeDemo(cuit) });
    }
    // Valor de mercado (13/12/2026): publicaciones de ejemplo, siempre iguales para la misma propiedad.
    if (ruta === "/api/panel/mercado") {
      const p = req.nextUrl.searchParams;
      const barrio = (p.get("barrio") ?? "").slice(0, 60).trim();
      if (!barrio) return NextResponse.json({ error: "Falta el barrio." }, { status: 400 });
      const b: BusquedaMercado = { tipo: (p.get("tipo") ?? "departamento").slice(0, 20), operacion: (["venta", "alquiler", "temporario"].includes(p.get("operacion") ?? "") ? p.get("operacion") : "venta") as BusquedaMercado["operacion"], barrio, m2: Number(p.get("m2")) || null, ambientes: Number(p.get("ambientes")) || null };
      await espera(450);
      const comparables = comparablesDemo(b);
      return NextResponse.json({ comparables, resumen: resumirMercado(comparables, b), demo: true });
    }
    if (ruta.endsWith("/whatsapp/estado")) return NextResponse.json({ error: NO_CONECTA }, { status: 400 });
    return NextResponse.json({ ok: true, demo: true });
  }

  let cuerpo: any = {};
  try { cuerpo = await req.json(); } catch { /* sin cuerpo */ }
  if (/\/(registrar|verificar-numero|sync|oauth-callback|importar|backfill-usernames)$/.test(ruta)) return NextResponse.json({ error: NO_CONECTA }, { status: 400 });
  if (ruta.endsWith("/equipo")) {
    return NextResponse.json({ ok: true, perfil: { id: crypto.randomUUID(), nombre: String(cuerpo?.nombre || "Nuevo asesor").slice(0, 80), roles: cuerpo?.roles || ["ventas"], activo: true, sucursal_id: cuerpo?.sucursal_id || null, usuario: cuerpo?.usuario || null, whatsapp: cuerpo?.whatsapp || null } });
  }
  // Fotos de propiedades: en la demo no se sube nada; el navegador muestra la foto elegida mientras la pantalla está abierta.
  if (ruta.endsWith("/propiedades/foto")) return NextResponse.json({ demo: true });
  // Traer un aviso de un portal al formulario (13/12/2026). En la demo: un aviso de ejemplo con fotos de la carpeta de la demo.
  if (ruta === "/api/panel/propiedades/traer") {
    const link = String(cuerpo?.link ?? "").slice(0, 500);
    const sitio = sitioDelLink(link);
    if (!sitio) return NextResponse.json({ error: "Pegá el link de un aviso de Mercado Libre, Zonaprop, Argenprop o Properati." }, { status: 400 });
    await espera(800);
    const fotos = ["flat_luxury_living_area", "kitchen_modern", "flat_balcony", "apartment_luxury"].map((f) => `${req.nextUrl.origin}/demo/propiedades/${f}.jpg`);
    const datos: DatosTraidos = {
      titulo: "3 ambientes con balcón y cochera", tipo: "departamento", operacion: "venta", precio: 189000, moneda: "USD", expensas: 140000,
      direccion: "Av. del Libertador 5800", barrio: "Belgrano", ciudad: "CABA", ambientes: 3, dormitorios: 2, banos: 2, cocheras: 1, superficie_total: 82, superficie_cubierta: 74,
      descripcion: "Luminoso, al frente, con balcón corrido y cochera fija. Cocina integrada, lavadero independiente. Apto crédito.", fotos, sitio, publicacion: link,
    };
    return NextResponse.json({ datos, completados: camposCompletados(datos), demo: true });
  }
  if (ruta.endsWith("/login-usuario")) return NextResponse.json({ email: "demo@demo.com" });
  if (ruta.endsWith("/whatsapp/templates")) return NextResponse.json({ ok: true, template: { id: crypto.randomUUID(), estado: "pending", ...cuerpo } });
  if (ruta.endsWith("/rodi/mensaje")) return NextResponse.json({ ok: true, demo: true });
  return NextResponse.json({ ok: true, demo: true });
}

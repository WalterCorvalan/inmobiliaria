import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { encrypt, decrypt } from "@/lib/crypto";
import { registrarError } from "@/lib/panel/logger";
import { supabaseEmpresa as supabase } from "@/lib/empresa/db";
import { conEmpresaDeSesion } from "@/lib/empresa/sesion";
import { esAdminDeLaSesion } from "@/lib/meta/adminDeMeta";
import { esIdDeMeta } from "@/lib/meta/altaMeta";
import { canjearCodigo, datosPublicosDeLaPlataforma, paginasDelCliente, suscribirPagina, tokenLargo, type Pagina } from "@/lib/meta/plataforma";

// Alta de Messenger con un botón: el cliente inicia sesión con Facebook (app de la plataforma) y elige su página.
// Si eligió una sola, se conecta directo; si eligió varias, se le pregunta cuál (el permiso viaja cifrado, nunca en claro).

function empaquetar(token: string): string {
  const { cipher, iv, tag } = encrypt(token);
  return [cipher, iv, tag].join(".");
}
function desempaquetar(paquete: string): string | null {
  const [cipher, iv, tag] = paquete.split(".");
  if (!cipher || !iv || !tag) return null;
  try { return decrypt(cipher, iv, tag); } catch { return null; }
}

async function conectar(pagina: Pagina) {
  await suscribirPagina(pagina.id, pagina.access_token);
  const { data: actual } = await supabase.from("messenger_configuracion").select("verify_token").maybeSingle();
  const { cipher, iv, tag } = encrypt(pagina.access_token);
  const fila = {
    page_id: pagina.id,
    token_cifrado: cipher,
    token_iv: iv,
    token_tag: tag,
    verify_token: actual?.verify_token || randomBytes(24).toString("hex"),
    listo: true,
    updated_at: new Date().toISOString(),
  };
  const { data: guardada, error } = await supabase.from("messenger_configuracion").update(fila).select("empresa_id");
  if (error) throw error;
  if (!guardada?.length) {
    const { error: errorAlta } = await supabase.from("messenger_configuracion").insert(fila);
    if (errorAlta) throw errorAlta;
  }
}

async function POST_(request: Request) {
  try {
    if (!(await esAdminDeLaSesion())) return NextResponse.json({ error: "Solo Admin puede conectar Messenger." }, { status: 403 });
    if (!datosPublicosDeLaPlataforma().paginas) return NextResponse.json({ error: "La conexión con un botón todavía no está habilitada. Usá la carga manual de abajo." }, { status: 400 });

    const body = await request.json().catch(() => ({}));
    let userToken: string | null = null;
    if (typeof body.eleccion === "string" && body.eleccion.length < 4000) userToken = desempaquetar(body.eleccion);
    else if (typeof body.code === "string" && body.code && body.code.length < 2000) userToken = await tokenLargo(await canjearCodigo(body.code));
    if (!userToken) return NextResponse.json({ error: "Meta no devolvió el permiso. Probá de nuevo." }, { status: 400 });

    const paginas = await paginasDelCliente(userToken);
    if (paginas.length === 0) return NextResponse.json({ error: "No elegiste ninguna página de Facebook en la ventana de Meta. Probá de nuevo y marcá tu página." }, { status: 400 });

    const elegida = esIdDeMeta(body.pageId) ? paginas.find((p) => p.id === body.pageId) : paginas.length === 1 ? paginas[0] : undefined;
    if (!elegida) {
      return NextResponse.json({ elegir: paginas.map((p) => ({ id: p.id, nombre: p.name })), eleccion: empaquetar(userToken) });
    }
    await conectar(elegida);
    return NextResponse.json({ ok: true, pagina: elegida.name });
  } catch (error) {
    registrarError("api/panel/messenger/alta", error);
    return NextResponse.json({ error: error instanceof Error ? `Meta: ${error.message}` : "No se pudo conectar Messenger." }, { status: 500 });
  }
}

async function GET_() {
  if (!(await esAdminDeLaSesion())) return NextResponse.json({ error: "Solo Admin puede ver esto." }, { status: 403 });
  return NextResponse.json(datosPublicosDeLaPlataforma());
}

export const GET = conEmpresaDeSesion(GET_);
export const POST = conEmpresaDeSesion(POST_);

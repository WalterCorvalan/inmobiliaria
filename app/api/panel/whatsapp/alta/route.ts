import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { encrypt } from "@/lib/crypto";
import { registrarError } from "@/lib/panel/logger";
import { supabaseEmpresa as supabase } from "@/lib/empresa/db";
import { conEmpresaDeSesion } from "@/lib/empresa/sesion";
import { esAdminDeLaSesion } from "@/lib/meta/adminDeMeta";
import { esIdDeMeta } from "@/lib/meta/altaMeta";
import { canjearCodigo, datosDelNumero, datosPublicosDeLaPlataforma, suscribirWhatsapp } from "@/lib/meta/plataforma";

// Alta de WhatsApp con un botón ("Embedded Signup" de Meta, por la app de la plataforma).
// El navegador abre la ventana de Meta, el cliente elige o crea su cuenta y su número, y nos manda
// el código + los identificadores. Acá: código → permiso, suscripción de la cuenta con la dirección
// propia de la empresa, y se guarda todo cifrado. Queda igual que si lo hubiera pegado a mano.

async function GET_() {
  if (!(await esAdminDeLaSesion())) return NextResponse.json({ error: "Solo Admin puede ver esto." }, { status: 403 });
  return NextResponse.json(datosPublicosDeLaPlataforma());
}

async function POST_(request: Request) {
  try {
    if (!(await esAdminDeLaSesion())) return NextResponse.json({ error: "Solo Admin puede conectar WhatsApp." }, { status: 403 });
    if (!datosPublicosDeLaPlataforma().whatsapp) return NextResponse.json({ error: "La conexión con un botón todavía no está habilitada. Usá la carga manual de abajo." }, { status: 400 });

    const body = await request.json().catch(() => ({}));
    const code = String(body.code || "").trim();
    const { phoneNumberId, wabaId } = body;
    if (!code || code.length > 2000 || !esIdDeMeta(phoneNumberId) || !esIdDeMeta(wabaId)) {
      return NextResponse.json({ error: "Meta no devolvió los datos del número. Probá de nuevo." }, { status: 400 });
    }

    const token = await canjearCodigo(code);

    // Token de la dirección propia de la empresa (el mismo que usa la carga manual).
    const { data: actual } = await supabase.from("whatsapp_configuracion").select("webhook_verify_token").maybeSingle();
    const verifyToken = actual?.webhook_verify_token || randomBytes(24).toString("hex");
    const direccion = `${new URL(request.url).origin}/api/panel/webhooks/whatsapp/${verifyToken}`;
    await suscribirWhatsapp(wabaId, token, direccion, verifyToken);

    const { cipher, iv, tag } = encrypt(token);
    const fila = {
      phone_number_id: phoneNumberId,
      waba_id: wabaId,
      token_cifrado: cipher,
      token_iv: iv,
      token_tag: tag,
      webhook_verify_token: verifyToken,
      listo: true,
      updated_at: new Date().toISOString(),
    };
    // La consulta ya queda atada a la empresa de la sesión (supabaseEmpresa). Si todavía no tenía fila, se crea.
    const { data: guardada, error } = await supabase.from("whatsapp_configuracion").update(fila).select("empresa_id");
    if (error) throw error;
    if (!guardada?.length) {
      const { error: errorAlta } = await supabase.from("whatsapp_configuracion").insert(fila);
      if (errorAlta) throw errorAlta;
    }

    const numero = await datosDelNumero(phoneNumberId, token).catch(() => ({ numero: "", nombre: "" }));
    return NextResponse.json({ ok: true, numero: numero.numero, nombre: numero.nombre, coexistencia: !!body.coexistencia });
  } catch (error) {
    registrarError("api/panel/whatsapp/alta", error);
    return NextResponse.json({ error: error instanceof Error ? `Meta: ${error.message}` : "No se pudo conectar WhatsApp." }, { status: 500 });
  }
}

export const GET = conEmpresaDeSesion(GET_);
export const POST = conEmpresaDeSesion(POST_);

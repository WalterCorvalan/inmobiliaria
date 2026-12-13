"use server";

import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { clienteServicio } from "@/lib/empresa/db";
import { COOKIE_DEMO, esModoDemo } from "@/lib/demo/modo";
import { memoriaInicial } from "@/lib/panel/memoriaInicial";
import { rateLimit } from "@/lib/rateLimit";
import { diasDePrueba, finDePrueba, slugParaRegistro, validarRegistro } from "@/lib/registro/alta";
import { DB } from "@/lib/supabase/esquema";

export type ResultadoRegistro = { error: string; campos?: Record<string, string> } | null;

// Alta sola de una inmobiliaria (fase 2, 13/12/2026): crea la empresa (separada de todas las demás), el usuario del dueño
// con la contraseña que eligió, su perfil, la configuración y la memoria inicial del bot. Después entra solo al panel.
// Si algo falla a mitad de camino, se deshace todo para que no quede una empresa a medias.
export async function registrarInmobiliaria(_previo: ResultadoRegistro, form: FormData): Promise<ResultadoRegistro> {
  const campos = Object.fromEntries(["inmobiliaria", "nombre", "email", "telefono", "plan"].map((k) => [k, String(form.get(k) ?? "")]));
  if (esModoDemo()) return { error: "El alta todavía no está abierta. Escribinos y te damos una cuenta de prueba.", campos };

  const encabezados = await headers();
  const ip = encabezados.get("cf-connecting-ip") || encabezados.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
  const limite = await rateLimit(ip ? `registro:${ip}` : null, { limite: 5, ventanaMs: 60 * 60 * 1000, proyecto: "v2" });
  if (!limite.ok) return { error: "Hiciste muchos intentos. Probá de nuevo en un rato.", campos };

  const v = validarRegistro(Object.fromEntries(form.entries()));
  if (!v.ok) return { error: v.error, campos };
  const { inmobiliaria, nombre, email, telefono, clave, plan } = v.datos;
  const db = clienteServicio();

  // 1. La empresa, con su plan y la prueba gratis. Si el identificador ya existe, se prueba con un número.
  let empresaId: string | null = null;
  let slug = "";
  for (let intento = 0; intento < 4 && !empresaId; intento++) {
    slug = slugParaRegistro(inmobiliaria, intento);
    const { data, error } = await db.from("empresas")
      .insert({ nombre: inmobiliaria, slug, plan, prueba_hasta: finDePrueba(new Date(), diasDePrueba()).toISOString(), pago_estado: "prueba", telefono, origen: "registro" })
      .select("id").single();
    if (data) empresaId = data.id as string;
    else if (!/duplicate|unique/i.test(error?.message ?? "")) {
      console.error("[registro] empresa", error?.message);
      return { error: "No pudimos crear tu cuenta. Probá de nuevo en unos minutos.", campos };
    }
  }
  if (!empresaId) return { error: "No pudimos crear tu cuenta. Probá con otro nombre.", campos };

  const deshacer = async (userId?: string) => {
    if (userId) await db.auth.admin.deleteUser(userId).catch(() => {});
    await db.from("empresas").delete().eq("id", empresaId);
  };

  // 2. El usuario del dueño (un email = una inmobiliaria).
  const { data: creado, error: errUsuario } = await db.auth.admin.createUser({ email, password: clave, email_confirm: true, user_metadata: { nombre } });
  if (errUsuario || !creado.user) {
    await deshacer();
    if (/already|registered|exists/i.test(errUsuario?.message ?? "")) return { error: "Ese email ya tiene una cuenta. Entrá con tu contraseña.", campos };
    console.error("[registro] usuario", errUsuario?.message);
    return { error: "No pudimos crear tu usuario. Probá de nuevo en unos minutos.", campos };
  }

  // 3. Perfil de dueño, configuración (la base ya la crea al dar de alta la empresa) y respuestas de ejemplo del bot.
  const pasos = await Promise.all([
    db.from("perfiles").insert({ id: creado.user.id, empresa_id: empresaId, nombre, roles: ["admin"], activo: true }),
    db.from("configuracion_empresa").upsert({ empresa_id: empresaId, branding_nombre: inmobiliaria }, { onConflict: "empresa_id" }),
    db.from("whatsapp_memoria").insert(memoriaInicial(inmobiliaria).map((f, i) => ({ ...f, orden: i, empresa_id: empresaId }))),
  ]);
  const fallo = pasos.find((p) => p.error);
  if (fallo?.error) {
    console.error("[registro] pasos", fallo.error.message);
    await deshacer(creado.user.id);
    return { error: "No pudimos terminar de armar tu cuenta. Probá de nuevo en unos minutos.", campos };
  }

  // 4. Entra solo: sesión en las cookies de este navegador (y sale de la demo, si la estaba mirando).
  const almacen = await cookies();
  almacen.delete(COOKIE_DEMO);
  const sesion = createServerClient(process.env.NEXT_PUBLIC_SUPABASE2_URL!, process.env.NEXT_PUBLIC_SUPABASE2_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => almacen.getAll(),
      setAll: (lista) => lista.forEach(({ name, value, options }) => almacen.set(name, value, options)),
    },
    db: DB,
  });
  const { error: errEntrar } = await sesion.auth.signInWithPassword({ email, password: clave });
  if (errEntrar) redirect("/panel/login?nuevo=1");
  redirect("/panel?bienvenida=1");
}

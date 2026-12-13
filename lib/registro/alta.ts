// Alta sola de una inmobiliaria desde /registro (fase 2, 13/12/2026). Validación y cuentas puras, con test.
import { slugDeNombre } from "@/lib/panel/oficinas";
import type { Plan } from "@/lib/planes";

/** Días de prueba gratis desde el alta (lo dice la pantalla Planes). Se cambia con la variable DIAS_PRUEBA. */
export const DIAS_PRUEBA_POR_DEFECTO = 14;

export function diasDePrueba(valor: string | undefined = process.env.DIAS_PRUEBA): number {
  const n = Number(valor);
  return Number.isInteger(n) && n >= 1 && n <= 60 ? n : DIAS_PRUEBA_POR_DEFECTO;
}

export type DatosRegistro = { inmobiliaria: string; nombre: string; email: string; telefono: string; clave: string; plan: Plan };

export function validarRegistro(f: Record<string, unknown>): { ok: true; datos: DatosRegistro } | { ok: false; error: string } {
  const texto = (k: string) => String(f[k] ?? "").trim();
  const inmobiliaria = texto("inmobiliaria").replace(/\s+/g, " ");
  const nombre = texto("nombre").replace(/\s+/g, " ");
  const email = texto("email").toLowerCase();
  const telefono = texto("telefono").replace(/[^\d+]/g, "");
  const clave = String(f.clave ?? "");
  const plan: Plan = f.plan === "pro" ? "pro" : "basico";
  if (inmobiliaria.length < 2 || inmobiliaria.length > 80) return { ok: false, error: "Escribí el nombre de tu inmobiliaria." };
  if (!slugDeNombre(inmobiliaria)) return { ok: false, error: "El nombre de la inmobiliaria tiene que tener letras o números." };
  if (nombre.length < 2 || nombre.length > 80) return { ok: false, error: "Escribí tu nombre." };
  if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Revisá el email." };
  if (telefono.replace(/\D/g, "").length < 8 || telefono.length > 20) return { ok: false, error: "Escribí tu WhatsApp con código de área." };
  if (clave.length < 8 || clave.length > 72) return { ok: false, error: "La contraseña tiene que tener entre 8 y 72 caracteres." };
  if (f.acepto !== "si" && f.acepto !== "on") return { ok: false, error: "Tenés que aceptar las condiciones para seguir." };
  return { ok: true, datos: { inmobiliaria, nombre, email, telefono, clave, plan } };
}

/** Identificador público (el del chat de la web). Si ya existe, se le suma un número corto. */
export function slugParaRegistro(inmobiliaria: string, intento: number, azar: () => number = Math.random): string {
  const base = slugDeNombre(inmobiliaria).slice(0, 50).replace(/-+$/g, "") || "inmobiliaria";
  return intento === 0 ? base : `${base}-${Math.floor(1000 + azar() * 9000)}`;
}

export function finDePrueba(desde: Date, dias: number): Date {
  return new Date(desde.getTime() + dias * 24 * 60 * 60 * 1000);
}

export type EstadoPlan = { plan: Plan; estado: "prueba" | "activo" | "vencido"; diasRestantes: number };

/** Cómo está el plan de una inmobiliaria hoy. Las cargadas a mano (sin fecha de prueba) cuentan como activas. */
export function estadoDelPlan(e: { plan?: string | null; prueba_hasta?: string | null; pago_estado?: string | null }, ahora = new Date()): EstadoPlan {
  const plan: Plan = e.plan === "pro" ? "pro" : "basico";
  if (e.pago_estado === "activo" || !e.prueba_hasta) return { plan, estado: "activo", diasRestantes: 0 };
  const ms = new Date(e.prueba_hasta).getTime() - ahora.getTime();
  const dias = Math.ceil(ms / (24 * 60 * 60 * 1000));
  return dias > 0 ? { plan, estado: "prueba", diasRestantes: dias } : { plan, estado: "vencido", diasRestantes: 0 };
}

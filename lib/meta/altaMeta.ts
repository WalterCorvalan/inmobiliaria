// Alta con un botón (cuentas de Meta de cada cliente, a través de la app de Meta de AppsYa).
// Funciones puras, sin red ni base (sirven en el navegador y en el servidor): se prueban en altaMeta.test.ts.

export type AltaWhatsapp = { phoneNumberId: string; wabaId: string; coexistencia: boolean };

/**
 * Lee el aviso que manda la ventana de Meta al terminar el alta de WhatsApp ("WA_EMBEDDED_SIGNUP").
 * Devuelve los identificadores si terminó bien, "cancelado" si la persona cerró la ventana, o null si el aviso no es de Meta.
 */
export function leerAvisoAltaWhatsapp(origen: string, dato: unknown): AltaWhatsapp | "cancelado" | null {
  if (!/^https:\/\/([a-z0-9-]+\.)*facebook\.com$/.test(origen)) return null;
  let aviso: unknown = dato;
  if (typeof dato === "string") {
    try { aviso = JSON.parse(dato); } catch { return null; }
  }
  const a = aviso as { type?: string; event?: string; data?: Record<string, unknown> } | null;
  if (!a || a.type !== "WA_EMBEDDED_SIGNUP") return null;
  if (a.event === "CANCEL") return "cancelado";
  const phoneNumberId = String(a.data?.phone_number_id ?? "");
  const wabaId = String(a.data?.waba_id ?? "");
  if (!/^\d+$/.test(phoneNumberId) || !/^\d+$/.test(wabaId)) return null;
  return { phoneNumberId, wabaId, coexistencia: a.event === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING" };
}

/** Los identificadores de Meta son solo números: se valida todo lo que llega del navegador. */
export function esIdDeMeta(valor: unknown): valor is string {
  return typeof valor === "string" && /^\d{5,30}$/.test(valor);
}

export type Parte = { cuenta: string; cuerpo: string };

/**
 * Meta manda en un mismo aviso mensajes de varias cuentas (una página o un Instagram por "entry").
 * Se separan por cuenta para que cada empresa reciba solo lo suyo.
 */
export function repartirPorCuenta(payload: unknown): Parte[] {
  const p = payload as { object?: string; entry?: { id?: unknown }[] } | null;
  if (!p || !Array.isArray(p.entry)) return [];
  const porCuenta = new Map<string, unknown[]>();
  for (const entry of p.entry) {
    const cuenta = String(entry?.id ?? "");
    if (!/^\d+$/.test(cuenta)) continue;
    porCuenta.set(cuenta, [...(porCuenta.get(cuenta) ?? []), entry]);
  }
  return [...porCuenta].map(([cuenta, entry]) => ({ cuenta, cuerpo: JSON.stringify({ object: p.object, entry }) }));
}

/** Qué canal es un aviso de Meta según su "object". */
export function canalDelAviso(payload: unknown): "messenger" | "instagram" | null {
  const objeto = (payload as { object?: string } | null)?.object;
  if (objeto === "page") return "messenger";
  if (objeto === "instagram") return "instagram";
  return null;
}

/**
 * ¿Hay que renovar el permiso de Instagram? Dura 60 días desde la última renovación y Meta pide que tenga al menos 24 horas.
 * Como la fecha que tenemos es la del último cambio de la configuración, se renueva cada 2 días: así nunca llega a vencer.
 */
export function tocaRenovarInstagram(ultimaRenovacion: string | null | undefined, ahora = Date.now()): boolean {
  if (!ultimaRenovacion) return false;
  const t = Date.parse(ultimaRenovacion);
  if (Number.isNaN(t)) return false;
  const dias = (ahora - t) / 864e5;
  return dias >= 2 && dias < 60;
}

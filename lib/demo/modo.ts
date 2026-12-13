// MODO DEMO: el panel se abre sin usuario ni base, con datos de ejemplo (lib/demo/). Dos formas de prenderlo:
//  - Todo el sitio: cuando se publica sin base conectada (sin NEXT_PUBLIC_SUPABASE2_URL), o a mano con NEXT_PUBLIC_MODO_DEMO=1.
//  - Solo un visitante (fase 2, 13/12/2026): con la base real conectada, /demo/panel le deja la cookie COOKIE_DEMO y ese
//    navegador ve el panel de ejemplo. Las inmobiliarias registradas nunca la tienen: /registro y el login la borran.
export const COOKIE_DEMO = "inmo_demo";

/** Todo el sitio está en modo demo (no hay base conectada). */
export function esModoDemo(): boolean {
  return process.env.NEXT_PUBLIC_MODO_DEMO === "1" || !process.env.NEXT_PUBLIC_SUPABASE2_URL;
}

/** El valor de la cookie del pedido o del navegador prende la demo de un visitante. */
export function cookieDemoPrendida(valor: string | undefined | null): boolean {
  return valor === "1";
}

/** En el navegador: modo demo del sitio o de este visitante. */
export function esDemoEnNavegador(): boolean {
  if (esModoDemo()) return true;
  if (typeof document === "undefined") return false;
  return document.cookie.split(";").some((c) => c.trim() === `${COOKIE_DEMO}=1`);
}

/** Borra la cookie de la demo en el navegador (al entrar con una cuenta real). */
export function salirDeLaDemoEnNavegador(): void {
  if (typeof document !== "undefined") document.cookie = `${COOKIE_DEMO}=; Path=/; Max-Age=0; SameSite=Lax`;
}

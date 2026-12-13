// Modo demo del pedido en curso (servidor): el del sitio entero o el de la cookie del visitante (ver lib/demo/modo.ts).
import { cookies } from "next/headers";
import { COOKIE_DEMO, cookieDemoPrendida, esModoDemo } from "./modo";

export async function esDemoDelPedido(): Promise<boolean> {
  if (esModoDemo()) return true;
  try {
    return cookieDemoPrendida((await cookies()).get(COOKIE_DEMO)?.value);
  } catch {
    return false; // fuera de un pedido (tareas, armado del sitio)
  }
}

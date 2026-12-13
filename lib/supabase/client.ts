import { createBrowserClient } from "@supabase/ssr";
import { esDemoEnNavegador } from "@/lib/demo/modo";
import { crearClienteDemo } from "@/lib/demo/cliente";
import { DB } from "@/lib/supabase/esquema";

// Cliente de la base de datos de panel-v2 — proyecto Supabase aparte del de
// panel-v1 (lib/supabase/client.ts). No comparten datos ni sesión: el nombre
// de cookie de auth lo deriva @supabase/ssr de la URL del proyecto, así que
// al ser distintas, no chocan entre sí sin necesidad de configurar nada extra.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE2_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE2_PUBLISHABLE_KEY!;

const crearReal = () => createBrowserClient(supabaseUrl, supabaseAnonKey, { db: DB });
type Cliente = ReturnType<typeof crearReal>;

// En el MODO DEMO (sin base conectada, o un visitante que entró por /demo/panel) el panel usa la base de mentira con datos
// de ejemplo (lib/demo/). Se decide en cada uso y no al cargar: el mismo navegador puede salir de la demo y entrar con su
// cuenta real sin recargar la página.
let real: Cliente | null = null;
let demo: Cliente | null = null;
function elegir(): Cliente {
  if (esDemoEnNavegador()) return (demo ??= crearClienteDemo() as Cliente);
  return (real ??= crearReal());
}

export const supabase2: Cliente = new Proxy({} as Cliente, {
  get(_destino, prop) {
    const cliente = elegir();
    const valor = Reflect.get(cliente, prop, cliente);
    return typeof valor === "function" ? valor.bind(cliente) : valor;
  },
});

export function createClient(): Cliente {
  return elegir();
}

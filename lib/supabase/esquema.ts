// Esquema de la base donde viven las tablas de Inmobiliaria. En el proyecto compartido de Supabase (appsya) cada app tiene su
// propio esquema; el de esta es "inmobiliaria" (variable NEXT_PUBLIC_SUPABASE2_SCHEMA). Sin la variable, "public", como antes.
// Todo cliente de Supabase del panel se crea con { db: DB } y los avisos en vivo (realtime) escuchan en ESQUEMA.
export const ESQUEMA = process.env.NEXT_PUBLIC_SUPABASE2_SCHEMA || "public";

/** Opción `db` para createClient / createServerClient / createBrowserClient. (El tipo queda como "public" para no perder el tipado.) */
export const DB = { schema: ESQUEMA as "public" };

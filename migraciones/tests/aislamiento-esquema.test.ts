// La misma prueba de aislamiento, pero con TODAS las migraciones pasadas a un esquema propio (scripts/migraciones-esquema.mjs),
// como van en el proyecto compartido de Supabase (appsya). Comprueba además que en "public" no queda nada de Inmobiliaria.
process.env.ESQUEMA_PRUEBA = "inmobiliaria";
await import("./aislamiento.test");
export {};

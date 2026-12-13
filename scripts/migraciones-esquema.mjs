// Arma UN solo SQL con todas las migraciones, para correrlas dentro de un esquema propio en el proyecto compartido de
// Supabase (appsya: cada app en su esquema; Inmobiliaria en "inmobiliaria"). Las migraciones de migraciones/ están
// escritas para "public"; acá se pasan al esquema: "public.x" -> "esquema.x", "search_path = public" -> "search_path =
// esquema, public", y todo lo que se crea sin esquema cae en el nuevo porque va primero en el search_path.
// Uso: node scripts/migraciones-esquema.mjs inmobiliaria > /tmp/inmobiliaria.sql   (todo, para una base nueva)
//      node scripts/migraciones-esquema.mjs inmobiliaria sql_017_algo.sql        (solo esa, para sumarla)
// (Lo prueba migraciones/tests/aislamiento-esquema.test.ts con la misma prueba de aislamiento de siempre.)
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "migraciones");

/** Pasa una migración escrita para "public" al esquema dado. */
export function aEsquema(sql, esquema) {
  if (!/^[a-z_][a-z0-9_]*$/.test(esquema) || esquema === "public") throw new Error(`Esquema no válido: ${esquema}`);
  return sql
    .replace(/\bsearch_path\s*=\s*public\b/g, `search_path = ${esquema}, public`)
    .replace(/(?<![\w.])public\.(?=[a-z_%"])/g, `${esquema}.`);
}

/** Migraciones en el orden en que se corren (la tabla de control primero). */
export function archivosMigraciones() {
  return readdirSync(DIR).filter((f) => /^sql_(schema_migraciones|\d{3}_.*)\.sql$/.test(f))
    .sort((a, b) => (a.startsWith("sql_schema") ? -1 : b.startsWith("sql_schema") ? 1 : a.localeCompare(b)));
}

/** El SQL completo: crea el esquema, corre todas las migraciones adentro y da los permisos que Supabase da en "public". */
export function armarScript(esquema, archivos = archivosMigraciones()) {
  const partes = archivos.map((f) => `-- ===== ${f}\n${aEsquema(readFileSync(join(DIR, f), "utf8"), esquema)}`);
  return [
    `-- Inmobiliaria en el esquema "${esquema}" (generado con scripts/migraciones-esquema.mjs; no editar a mano).`,
    `-- No toca "public" ni los esquemas de las otras apps. Para deshacer: drop schema ${esquema} cascade;`,
    `create schema if not exists ${esquema};`,
    `grant usage on schema ${esquema} to anon, authenticated, service_role;`,
    `set search_path = ${esquema}, public, extensions;`,
    ...partes,
    `-- ===== permisos (los filtra la seguridad por fila de cada tabla)`,
    `grant all on all tables in schema ${esquema} to authenticated, service_role;`,
    `grant all on all sequences in schema ${esquema} to authenticated, service_role;`,
    `revoke all on ${esquema}.schema_migraciones from authenticated;`,
    `alter table ${esquema}.schema_migraciones enable row level security;`,
    `alter default privileges in schema ${esquema} grant all on tables to authenticated, service_role;`,
    `alter default privileges in schema ${esquema} grant all on sequences to authenticated, service_role;`,
    `reset search_path;`,
    ``,
  ].join("\n");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [esquema = "inmobiliaria", ...solo] = process.argv.slice(2);
  // Con nombres de archivo, solo esas migraciones (para sumar una nueva a una base que ya existe).
  process.stdout.write(solo.length
    ? `set search_path = ${esquema}, public, extensions;\n${solo.map((f) => aEsquema(readFileSync(join(DIR, f.replace(/^.*\//, "")), "utf8"), esquema)).join("\n")}\nreset search_path;\n`
    : armarScript(esquema));
}

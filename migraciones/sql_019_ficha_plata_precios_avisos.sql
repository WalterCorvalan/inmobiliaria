-- sql_019_ficha_plata_precios_avisos.sql
-- Cuatro extras de la ficha de la propiedad (22/12/2026, Walter: sumar a lo publicado sin reemplazar nada):
-- 1) Honorarios esperados y gastos de la inmobiliaria en cada propiedad (portales, fotos, cartel...), con el dueño.
-- 2) Historial de precios: lo anota la base sola en cada cambio.
-- 3) Avisos de cada propiedad en cada portal, con vistas, consultas y costo (para Marketing).
-- 4) El informe al dueño sale de esto mismo (no necesita tabla).
-- Necesita sql_001 a sql_018. Se puede correr dos veces. No toca datos que ya existan.

-- 1) Honorarios, gastos y dueño
alter table propiedades add column if not exists honorarios_pct numeric(6, 2) check (honorarios_pct is null or honorarios_pct between 0 and 1000);
alter table propiedades add column if not exists honorarios_monto numeric(14, 2) check (honorarios_monto is null or honorarios_monto >= 0);
alter table propiedades add column if not exists propietario_nombre text;
alter table propiedades add column if not exists propietario_telefono text;
alter table propiedades add column if not exists fecha_captacion date;

create table if not exists propiedad_gastos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default mi_empresa_id() references empresas(id) on delete cascade,
  propiedad_id uuid not null references propiedades(id) on delete cascade,
  fecha date not null default current_date,
  categoria text not null default 'otro' check (categoria in ('portales', 'fotos', 'cartel', 'documentacion', 'mantenimiento', 'otro')),
  detalle text not null check (char_length(detalle) <= 200),
  monto numeric(14, 2) not null check (monto >= 0),
  moneda text not null default 'ARS' check (moneda in ('USD', 'ARS')),
  creado_por uuid references perfiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table propiedad_gastos enable row level security;
create index if not exists propiedad_gastos_prop_idx on propiedad_gastos (empresa_id, propiedad_id, fecha desc);
drop policy if exists "empresa_propiedad_gastos" on propiedad_gastos;
-- El gasto solo puede colgar de una propiedad de la misma empresa.
create policy "empresa_propiedad_gastos" on propiedad_gastos for all to authenticated
  using (empresa_id = mi_empresa_id())
  with check (empresa_id = mi_empresa_id() and exists (select 1 from propiedades p where p.id = propiedad_id and p.empresa_id = mi_empresa_id()));

-- Cada cambio de precio queda anotado solo (lo escribe la base, no el panel: así no se escapa ningún camino).
create table if not exists propiedad_precios (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  propiedad_id uuid not null references propiedades(id) on delete cascade,
  precio_anterior numeric(14, 2),
  precio_nuevo numeric(14, 2) not null,
  moneda text not null check (moneda in ('USD', 'ARS')),
  usuario_id uuid,
  created_at timestamptz not null default now()
);
alter table propiedad_precios enable row level security;
create index if not exists propiedad_precios_prop_idx on propiedad_precios (empresa_id, propiedad_id, created_at desc);
drop policy if exists "empresa_propiedad_precios_ver" on propiedad_precios;
create policy "empresa_propiedad_precios_ver" on propiedad_precios for select to authenticated using (empresa_id = mi_empresa_id());

create or replace function public.propiedades_anotar_precio() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.precio is not null and (tg_op = 'INSERT' or new.precio is distinct from old.precio or new.moneda is distinct from old.moneda) then
    insert into public.propiedad_precios (empresa_id, propiedad_id, precio_anterior, precio_nuevo, moneda, usuario_id)
    values (new.empresa_id, new.id, case when tg_op = 'UPDATE' and new.moneda = old.moneda then old.precio else null end, new.precio, new.moneda, auth.uid());
  end if;
  return new;
end $$;
drop trigger if exists propiedades_anotar_precio on propiedades;
create trigger propiedades_anotar_precio after insert or update of precio, moneda on propiedades
  for each row execute function public.propiedades_anotar_precio();

-- 3) Avisos de cada propiedad (los números los carga el asesor; en la fase 2 los trae la conexión con cada portal)
create table if not exists propiedad_avisos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default mi_empresa_id() references empresas(id) on delete cascade,
  propiedad_id uuid not null references propiedades(id) on delete cascade,
  portal text not null check (portal in ('zonaprop', 'argenprop', 'mercadolibre', 'properati', 'instagram', 'facebook', 'web', 'otro')),
  url text check (url is null or url ~* '^https://'),
  estado text not null default 'publicado' check (estado in ('publicado', 'pausado', 'finalizado')),
  costo_mensual numeric(14, 2) check (costo_mensual is null or costo_mensual >= 0),
  visitas integer not null default 0 check (visitas >= 0),
  consultas integer not null default 0 check (consultas >= 0),
  contactos integer not null default 0 check (contactos >= 0),
  publicado_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table propiedad_avisos enable row level security;
create unique index if not exists propiedad_avisos_unico on propiedad_avisos (empresa_id, propiedad_id, portal);
drop policy if exists "empresa_propiedad_avisos" on propiedad_avisos;
create policy "empresa_propiedad_avisos" on propiedad_avisos for all to authenticated
  using (empresa_id = mi_empresa_id())
  with check (empresa_id = mi_empresa_id() and exists (select 1 from propiedades p where p.id = propiedad_id and p.empresa_id = mi_empresa_id()));

insert into schema_migraciones (nombre) values ('sql_019_ficha_plata_precios_avisos.sql') on conflict do nothing;

-- ROLLBACK:
-- drop table if exists propiedad_avisos;
-- drop trigger if exists propiedades_anotar_precio on propiedades; drop function if exists public.propiedades_anotar_precio();
-- drop table if exists propiedad_precios;
-- drop table if exists propiedad_gastos;
-- alter table propiedades drop column if exists honorarios_pct, drop column if exists honorarios_monto, drop column if exists propietario_nombre,
--   drop column if exists propietario_telefono, drop column if exists fecha_captacion;
-- delete from schema_migraciones where nombre = 'sql_019_ficha_plata_precios_avisos.sql';

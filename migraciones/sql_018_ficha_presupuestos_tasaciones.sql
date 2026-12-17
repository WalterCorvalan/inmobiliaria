-- sql_018_ficha_presupuestos_tasaciones.sql
-- Funciones de Automotora (traídas del CRM de Pfaffen) llevadas a una inmobiliaria (13/12/2026, pedido de Walter):
-- 1) Ficha completa de la propiedad: honorarios esperados, gastos de la inmobiliaria en la propiedad (portales, fotos,
--    cartel...), dueño y el historial de precios (lo anota la base sola).
-- 2) Presupuestos para clientes (compra con escribanía y sellos, o lo que hay que tener para entrar a un alquiler).
-- 3) Tasaciones: dueños que quieren vender o alquilar (la cartera nueva), del bot, de la web o a mano.
-- 4) Lo que sale de los chats: las visitas guardan de qué charla vienen.
-- 5) Pedidos que llegan por los formularios de la web.
-- 6) Avisos de cada propiedad en los portales y redes, con sus números (para Marketing).
-- Necesita sql_001 a sql_017. Se puede correr dos veces. No toca datos que ya existan.

-- 1) Ficha de la propiedad
alter table propiedades add column if not exists honorarios_pct numeric(6, 2) check (honorarios_pct is null or honorarios_pct between 0 and 1000);
alter table propiedades add column if not exists honorarios_monto numeric(14, 2) check (honorarios_monto is null or honorarios_monto >= 0);
alter table propiedades add column if not exists propietario_nombre text;
alter table propiedades add column if not exists propietario_telefono text;
alter table propiedades add column if not exists fecha_captacion date;
alter table propiedades add column if not exists aviso_origen text;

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

-- 2) Presupuestos
create table if not exists presupuestos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default mi_empresa_id() references empresas(id) on delete cascade,
  tipo text not null default 'compra' check (tipo in ('compra', 'alquiler')),
  cliente_nombre text not null check (char_length(cliente_nombre) <= 120),
  cliente_telefono text,
  propiedad_id uuid references propiedades(id) on delete set null,
  propiedad_descripcion text not null,
  precio numeric(14, 2) not null check (precio >= 0),
  moneda text not null default 'USD' check (moneda in ('USD', 'ARS')),
  descuento numeric(14, 2) check (descuento is null or descuento >= 0),
  honorarios_pct numeric(6, 2) check (honorarios_pct is null or honorarios_pct between 0 and 1000),
  escribania_pct numeric(5, 2) check (escribania_pct is null or escribania_pct between 0 and 20),
  sellos_pct numeric(5, 2) check (sellos_pct is null or sellos_pct between 0 and 20),
  otros_gastos numeric(14, 2) check (otros_gastos is null or otros_gastos >= 0),
  credito_monto numeric(14, 2) check (credito_monto is null or credito_monto >= 0),
  deposito_meses numeric(4, 1) check (deposito_meses is null or deposito_meses between 0 and 12),
  contrato_meses smallint check (contrato_meses is null or contrato_meses between 1 and 120),
  expensas numeric(14, 2) check (expensas is null or expensas >= 0),
  seguro_caucion numeric(14, 2) check (seguro_caucion is null or seguro_caucion >= 0),
  valido_hasta date,
  estado text not null default 'borrador' check (estado in ('borrador', 'enviado', 'aceptado', 'perdido', 'vencido')),
  canal_origen text,
  conversacion_id uuid,
  asesor_id uuid references perfiles(id) on delete set null,
  notas text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table presupuestos enable row level security;
create index if not exists presupuestos_empresa_idx on presupuestos (empresa_id, created_at desc);
create index if not exists presupuestos_conversacion_idx on presupuestos (empresa_id, conversacion_id);
drop policy if exists "empresa_presupuestos" on presupuestos;
create policy "empresa_presupuestos" on presupuestos for all to authenticated
  using (empresa_id = mi_empresa_id())
  with check (empresa_id = mi_empresa_id() and (propiedad_id is null or exists (select 1 from propiedades p where p.id = propiedad_id and p.empresa_id = mi_empresa_id())));

-- 3) Tasaciones (captación de propiedades)
create table if not exists tasaciones (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default mi_empresa_id() references empresas(id) on delete cascade,
  propietario_nombre text not null check (char_length(propietario_nombre) <= 120),
  propietario_telefono text,
  tipo text not null default 'departamento' check (tipo in ('departamento', 'casa', 'ph', 'local', 'oficina', 'terreno', 'cochera', 'otro')),
  operacion text not null default 'venta' check (operacion in ('venta', 'alquiler', 'temporario')),
  direccion text,
  barrio text,
  ciudad text,
  ambientes smallint check (ambientes is null or ambientes between 0 and 30),
  superficie numeric(10, 2) check (superficie is null or superficie >= 0),
  detalle text,
  valor_desde numeric(14, 2) check (valor_desde is null or valor_desde >= 0),
  valor_hasta numeric(14, 2) check (valor_hasta is null or valor_hasta >= 0),
  valor_sugerido numeric(14, 2) check (valor_sugerido is null or valor_sugerido >= 0),
  moneda text not null default 'USD' check (moneda in ('USD', 'ARS')),
  estado text not null default 'nueva' check (estado in ('nueva', 'visita', 'tasada', 'captada', 'perdida')),
  fecha_visita date,
  canal_origen text,
  conversacion_id uuid,
  propiedad_id uuid references propiedades(id) on delete set null,
  asesor_id uuid references perfiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table tasaciones enable row level security;
create index if not exists tasaciones_empresa_idx on tasaciones (empresa_id, estado, created_at desc);
create index if not exists tasaciones_conversacion_idx on tasaciones (empresa_id, conversacion_id);
drop policy if exists "empresa_tasaciones" on tasaciones;
create policy "empresa_tasaciones" on tasaciones for all to authenticated
  using (empresa_id = mi_empresa_id()) with check (empresa_id = mi_empresa_id());

-- 4) De qué charla sale cada visita
alter table visitas add column if not exists conversacion_id uuid;

-- 5) Pedidos de la web. Los escribe el servidor (formularios públicos, con límite por IP); el equipo los ve y los atiende.
create table if not exists solicitudes_web (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id) on delete cascade,
  tipo text not null check (tipo in ('tasacion', 'visita', 'consulta', 'credito')),
  nombre text not null check (char_length(nombre) <= 120),
  telefono text,
  email text,
  mensaje text check (mensaje is null or char_length(mensaje) <= 2000),
  propiedad_id uuid references propiedades(id) on delete set null,
  datos jsonb not null default '{}'::jsonb,
  estado text not null default 'nueva' check (estado in ('nueva', 'contactada', 'convertida', 'descartada')),
  asesor_id uuid references perfiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table solicitudes_web enable row level security;
create index if not exists solicitudes_web_empresa_idx on solicitudes_web (empresa_id, created_at desc);
drop policy if exists "empresa_solicitudes_web" on solicitudes_web;
create policy "empresa_solicitudes_web" on solicitudes_web for all to authenticated
  using (empresa_id = mi_empresa_id()) with check (empresa_id = mi_empresa_id());

-- 6) Avisos de cada propiedad (los números los carga el asesor; en la fase 2 los trae la conexión con cada portal)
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

insert into schema_migraciones (nombre) values ('sql_018_ficha_presupuestos_tasaciones.sql') on conflict do nothing;

-- ROLLBACK:
-- drop table if exists propiedad_avisos;
-- drop table if exists solicitudes_web;
-- alter table visitas drop column if exists conversacion_id;
-- drop table if exists tasaciones;
-- drop table if exists presupuestos;
-- drop trigger if exists propiedades_anotar_precio on propiedades; drop function if exists public.propiedades_anotar_precio();
-- drop table if exists propiedad_precios;
-- drop table if exists propiedad_gastos;
-- alter table propiedades drop column if exists honorarios_pct, drop column if exists honorarios_monto, drop column if exists propietario_nombre,
--   drop column if exists propietario_telefono, drop column if exists fecha_captacion, drop column if exists aviso_origen;
-- delete from schema_migraciones where nombre = 'sql_018_ficha_presupuestos_tasaciones.sql';

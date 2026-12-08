-- sql_016_alquileres.sql
-- Alquileres con ajuste por IPC (7/12/2026, extra del plan Pro): los contratos que administra la inmobiliaria y cada
-- ajuste que se aplicó (con el % y los meses de IPC que se usaron, para poder mostrárselo al inquilino).
-- Las cuentas están en lib/alquileres/alquileres.ts. (La 013 es la de Propiedades, del PR de Propiedades.)

create table if not exists contratos_alquiler (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default mi_empresa_id() references empresas(id) on delete cascade,
  propiedad_id uuid references propiedades(id) on delete set null,
  propiedad_descripcion text not null check (length(propiedad_descripcion) between 1 and 200),
  inquilino_nombre text not null check (length(inquilino_nombre) between 1 and 120),
  inquilino_telefono text,
  propietario_nombre text,
  propietario_telefono text,
  inicio date not null,
  meses smallint not null default 24 check (meses between 1 and 120),
  monto_inicial numeric(14, 2) not null check (monto_inicial > 0),
  moneda text not null default 'ARS' check (moneda in ('ARS', 'USD')),
  indice text not null default 'ipc' check (indice in ('ipc', 'fijo', 'ninguno')),
  cada_meses smallint not null default 3 check (cada_meses between 1 and 12),
  porcentaje_fijo numeric(6, 2) check (porcentaje_fijo is null or porcentaje_fijo between 0 and 100),
  dia_pago smallint check (dia_pago is null or dia_pago between 1 and 31),
  deposito numeric(14, 2) check (deposito is null or deposito >= 0),
  comision_admin_pct numeric(5, 2) check (comision_admin_pct is null or comision_admin_pct between 0 and 100),
  notas text,
  estado text not null default 'vigente' check (estado in ('vigente', 'finalizado', 'rescindido')),
  asesor_id uuid references perfiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table contratos_alquiler enable row level security;
create index if not exists contratos_alquiler_estado_idx on contratos_alquiler (empresa_id, estado, inicio);
drop policy if exists "empresa_contratos_alquiler" on contratos_alquiler;
create policy "empresa_contratos_alquiler" on contratos_alquiler for all to authenticated using (empresa_id = mi_empresa_id()) with check (empresa_id = mi_empresa_id());

create table if not exists ajustes_alquiler (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default mi_empresa_id() references empresas(id) on delete cascade,
  contrato_id uuid not null references contratos_alquiler(id) on delete cascade,
  fecha date not null,
  monto_anterior numeric(14, 2) not null check (monto_anterior > 0),
  monto_nuevo numeric(14, 2) not null check (monto_nuevo > 0),
  porcentaje numeric(7, 2) not null,
  indice text not null check (indice in ('ipc', 'fijo', 'ninguno')),
  detalle jsonb,
  avisado_at timestamptz,
  creado_por uuid references perfiles(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table ajustes_alquiler enable row level security;
create unique index if not exists ajustes_alquiler_unico on ajustes_alquiler (contrato_id, fecha);
create index if not exists ajustes_alquiler_empresa_idx on ajustes_alquiler (empresa_id, fecha);
drop policy if exists "empresa_ajustes_alquiler" on ajustes_alquiler;
-- El ajuste solo puede colgar de un contrato de la misma empresa.
create policy "empresa_ajustes_alquiler" on ajustes_alquiler for all to authenticated
  using (empresa_id = mi_empresa_id())
  with check (empresa_id = mi_empresa_id() and exists (select 1 from contratos_alquiler c where c.id = contrato_id and c.empresa_id = mi_empresa_id()));

insert into schema_migraciones (nombre) values ('sql_016_alquileres.sql') on conflict do nothing;

-- ROLLBACK:
-- drop table if exists ajustes_alquiler;
-- drop table if exists contratos_alquiler;
-- delete from schema_migraciones where nombre = 'sql_016_alquileres.sql';

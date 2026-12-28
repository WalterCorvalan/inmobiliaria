-- sql_020_papeles_operacion.sql
-- Papeles de la operación (28/12/2026, Walter: "sumar las funciones de Pfaffen": son los expedientes de Pfaffen adaptados).
-- Qué falta para cerrar cada venta o alquiler (informes, certificados, boleto, escritura, contrato, llaves), con estado,
-- fecha límite, costo y nota. Cuelga de `operaciones` y queda en la empresa, como el resto.
-- No toca nada que ya exista: solo suma esta tabla.

create table if not exists operacion_papeles (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default mi_empresa_id() references empresas(id) on delete cascade,
  operacion_id uuid not null references operaciones(id) on delete cascade,
  nombre text not null check (length(nombre) between 1 and 120),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'en_curso', 'listo')),
  vence date,
  costo numeric(14, 2) check (costo is null or costo >= 0),
  moneda text not null default 'ARS' check (moneda in ('ARS', 'USD')),
  nota text check (nota is null or length(nota) <= 500),
  orden smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table operacion_papeles enable row level security;
create index if not exists operacion_papeles_operacion_idx on operacion_papeles (operacion_id, orden);
create index if not exists operacion_papeles_empresa_idx on operacion_papeles (empresa_id, estado, vence);
drop policy if exists "empresa_operacion_papeles" on operacion_papeles;
-- El papel solo puede colgar de una operación de la misma empresa.
create policy "empresa_operacion_papeles" on operacion_papeles for all to authenticated
  using (empresa_id = mi_empresa_id())
  with check (empresa_id = mi_empresa_id() and exists (select 1 from operaciones o where o.id = operacion_id and o.empresa_id = mi_empresa_id()));

insert into schema_migraciones (nombre) values ('sql_020_papeles_operacion.sql') on conflict do nothing;

-- ROLLBACK:
-- drop table if exists operacion_papeles;
-- delete from schema_migraciones where nombre = 'sql_020_papeles_operacion.sql';

-- sql_012_consultas_credito.sql
-- Crédito hipotecario (pedido de Walter, 29/11/2026): cada consulta de situación crediticia (Central de Deudores del BCRA)
-- y precalificación de un cliente para un hipotecario UVA. Queda guardada para verla después desde la ficha del lead.
-- Una tabla nueva con su empresa y seguridad por fila.

create table if not exists consultas_credito (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default mi_empresa_id() references empresas(id) on delete cascade,
  cliente_nombre text not null,
  cliente_telefono text,
  cuit text not null check (cuit ~ '^[0-9]{11}$'),
  lead_origen text,
  lead_id uuid,
  propiedad_id uuid references propiedades(id) on delete set null,
  precio_usd numeric(14, 2) check (precio_usd >= 0),
  ahorro_usd numeric(14, 2) check (ahorro_usd >= 0),
  ingreso_hogar numeric(14, 2) check (ingreso_hogar >= 0), -- pesos por mes
  plazo_anios int check (plazo_anios between 1 and 40),
  edad int check (edad between 18 and 99),
  empleo text check (empleo in ('dependencia', 'monotributo', 'autonomo')),
  antiguedad_meses int check (antiguedad_meses >= 0),
  veredicto text not null check (veredicto in ('apto', 'revisar', 'no_apto')),
  peor_situacion int check (peor_situacion between 1 and 6),
  deuda_total numeric(16, 2),
  banco_sugerido text,
  cuota_pesos numeric(14, 2),
  informe jsonb, -- lo que devolvió el BCRA (es información pública), para no volver a consultar
  asesor_id uuid references perfiles(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table consultas_credito enable row level security;
create index if not exists consultas_credito_empresa_idx on consultas_credito (empresa_id, created_at desc);
create index if not exists consultas_credito_lead_idx on consultas_credito (empresa_id, lead_id);
drop policy if exists "empresa_consultas_credito" on consultas_credito;
create policy "empresa_consultas_credito" on consultas_credito for all to authenticated using (empresa_id = mi_empresa_id()) with check (empresa_id = mi_empresa_id());

insert into schema_migraciones (nombre) values ('sql_012_consultas_credito.sql') on conflict do nothing;

-- ROLLBACK:
-- drop table if exists consultas_credito;
-- delete from schema_migraciones where nombre = 'sql_012_consultas_credito.sql';

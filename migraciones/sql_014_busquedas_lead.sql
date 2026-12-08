-- sql_014_busquedas_lead.sql
-- Cruce automático cliente-propiedad (7/12/2026): qué busca cada lead (operación, tipos, zonas, presupuesto, ambientes).
-- Con esto el panel cruza solo cada búsqueda con la cartera (lib/propiedades/cruce.ts).
-- Un lead puede venir de 5 tablas (WhatsApp, Instagram, Messenger, chat web o cargado a mano): se guarda el origen y el id,
-- igual que en consultas_credito. Una búsqueda por lead.
-- (La 013 es la de Propiedades temporario y fotos, del PR de Propiedades.)

create table if not exists busquedas_lead (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default mi_empresa_id() references empresas(id) on delete cascade,
  lead_origen text not null check (lead_origen in ('whatsapp', 'instagram', 'messenger', 'rodi', 'manual')),
  lead_id uuid not null,
  lead_nombre text,
  lead_telefono text,
  operacion text not null default 'venta' check (operacion in ('venta', 'alquiler')),
  tipos text[] not null default '{}',
  zonas text[] not null default '{}',
  presupuesto_max numeric(14, 2) check (presupuesto_max is null or presupuesto_max >= 0),
  moneda text not null default 'USD' check (moneda in ('USD', 'ARS')),
  ambientes_min smallint check (ambientes_min is null or ambientes_min between 0 and 20),
  dormitorios_min smallint check (dormitorios_min is null or dormitorios_min between 0 and 20),
  notas text,
  activa boolean not null default true,
  asesor_id uuid references perfiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table busquedas_lead enable row level security;
create unique index if not exists busquedas_lead_unica on busquedas_lead (empresa_id, lead_origen, lead_id);
create index if not exists busquedas_lead_activas_idx on busquedas_lead (empresa_id, activa, operacion);
drop policy if exists "empresa_busquedas_lead" on busquedas_lead;
create policy "empresa_busquedas_lead" on busquedas_lead for all to authenticated using (empresa_id = mi_empresa_id()) with check (empresa_id = mi_empresa_id());

insert into schema_migraciones (nombre) values ('sql_014_busquedas_lead.sql') on conflict do nothing;

-- ROLLBACK:
-- drop table if exists busquedas_lead;
-- delete from schema_migraciones where nombre = 'sql_014_busquedas_lead.sql';

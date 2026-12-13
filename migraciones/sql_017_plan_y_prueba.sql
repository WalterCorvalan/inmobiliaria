-- sql_017_plan_y_prueba.sql (fase 2, 13/12/2026)
-- Alta sola desde /registro: cada inmobiliaria guarda su plan (Básico o Pro), hasta cuándo dura la prueba gratis y el
-- estado del pago. Solo el servidor (clave de servicio) los cambia: la inmobiliaria los puede leer (política
-- "ver_mi_empresa") pero no tiene permiso para modificar su fila de empresas.

alter table empresas add column if not exists plan text not null default 'basico';
alter table empresas add column if not exists prueba_hasta timestamptz;
alter table empresas add column if not exists pago_estado text not null default 'prueba';
alter table empresas add column if not exists mp_suscripcion_id text;
alter table empresas add column if not exists telefono text;
alter table empresas add column if not exists origen text not null default 'superadmin';

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'empresas_plan_valido' and conrelid = 'empresas'::regclass) then
    alter table empresas add constraint empresas_plan_valido check (plan in ('basico', 'pro'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'empresas_pago_estado_valido' and conrelid = 'empresas'::regclass) then
    alter table empresas add constraint empresas_pago_estado_valido check (pago_estado in ('prueba', 'activo', 'pausado', 'cancelado'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'empresas_origen_valido' and conrelid = 'empresas'::regclass) then
    alter table empresas add constraint empresas_origen_valido check (origen in ('superadmin', 'registro'));
  end if;
end $$;

insert into schema_migraciones (nombre) values ('sql_017_plan_y_prueba.sql') on conflict do nothing;

-- ROLLBACK:
-- alter table empresas drop constraint if exists empresas_origen_valido;
-- alter table empresas drop constraint if exists empresas_pago_estado_valido;
-- alter table empresas drop constraint if exists empresas_plan_valido;
-- alter table empresas drop column if exists origen;
-- alter table empresas drop column if exists telefono;
-- alter table empresas drop column if exists mp_suscripcion_id;
-- alter table empresas drop column if exists pago_estado;
-- alter table empresas drop column if exists prueba_hasta;
-- alter table empresas drop column if exists plan;
-- delete from schema_migraciones where nombre = 'sql_017_plan_y_prueba.sql';

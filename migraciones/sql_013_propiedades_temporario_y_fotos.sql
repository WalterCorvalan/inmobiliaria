-- sql_013_propiedades_temporario_y_fotos.sql
-- Propiedades, segunda parte:
--   1. Operación nueva "temporario" (alquiler temporario), con el período del precio: noche, semana o mes.
--   2. Hasta 20 fotos por propiedad, y cada foto tiene que ser de una propiedad de la MISMA empresa
--      (la seguridad por fila mira el empresa_id de la foto; esto impide colgar una foto en la propiedad de otra).
-- No borra ni cambia datos: amplía una regla y suma una columna opcional.

alter table propiedades drop constraint if exists propiedades_operacion_check;
alter table propiedades add constraint propiedades_operacion_check check (operacion in ('venta', 'alquiler', 'temporario'));

alter table propiedades add column if not exists precio_periodo text;
alter table propiedades drop constraint if exists propiedades_precio_periodo_check;
alter table propiedades add constraint propiedades_precio_periodo_check check (precio_periodo is null or precio_periodo in ('noche', 'semana', 'mes'));

create or replace function propiedad_fotos_control() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  empresa_de_la_propiedad uuid;
  cantidad integer;
begin
  select empresa_id into empresa_de_la_propiedad from propiedades where id = new.propiedad_id;
  if empresa_de_la_propiedad is null or empresa_de_la_propiedad <> new.empresa_id then
    raise exception 'La foto tiene que ser de una propiedad de la misma empresa.';
  end if;
  if tg_op = 'INSERT' then
    select count(*) into cantidad from propiedad_fotos where propiedad_id = new.propiedad_id;
    if cantidad >= 20 then
      raise exception 'Cada propiedad puede tener hasta 20 fotos.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists propiedad_fotos_control on propiedad_fotos;
create trigger propiedad_fotos_control before insert or update of propiedad_id, empresa_id on propiedad_fotos
  for each row execute function propiedad_fotos_control();

insert into schema_migraciones (nombre) values ('sql_013_propiedades_temporario_y_fotos.sql') on conflict do nothing;

-- ROLLBACK:
-- drop trigger if exists propiedad_fotos_control on propiedad_fotos;
-- drop function if exists propiedad_fotos_control();
-- update propiedades set operacion = 'alquiler' where operacion = 'temporario';
-- alter table propiedades drop constraint if exists propiedades_operacion_check;
-- alter table propiedades add constraint propiedades_operacion_check check (operacion in ('venta', 'alquiler'));
-- alter table propiedades drop constraint if exists propiedades_precio_periodo_check;
-- alter table propiedades drop column if exists precio_periodo;
-- delete from schema_migraciones where nombre = 'sql_013_propiedades_temporario_y_fotos.sql';

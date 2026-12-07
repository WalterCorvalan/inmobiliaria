-- sql_015_etapas_venta.sql
-- Etapas de venta del rubro (7/12/2026): Nuevo, Contactado, Visita, Negociación, Reservado, Cerrado y Descartado.
-- Se suman tres valores a `estado_lead` en las 5 tablas de leads: 'visita', 'negociacion' y 'reservado'.
-- Los de antes no cambian: 'asignado' y 'calificando' se muestran como Contactado, 'convertido' es Cerrado y 'perdido' es
-- Descartado (lib/panel/etapasLead.ts). Ninguna fila se modifica: solo se amplía lo que la columna acepta.

alter table whatsapp_conversaciones drop constraint if exists whatsapp_conversaciones_estado_lead_check;
alter table whatsapp_conversaciones add constraint whatsapp_conversaciones_estado_lead_check
  check (estado_lead in ('nuevo', 'asignado', 'calificando', 'visita', 'negociacion', 'reservado', 'convertido', 'perdido'));

alter table instagram_conversaciones drop constraint if exists instagram_conversaciones_estado_lead_check;
alter table instagram_conversaciones add constraint instagram_conversaciones_estado_lead_check
  check (estado_lead in ('nuevo', 'asignado', 'calificando', 'visita', 'negociacion', 'reservado', 'convertido', 'perdido'));

alter table messenger_conversaciones drop constraint if exists messenger_conversaciones_estado_lead_check;
alter table messenger_conversaciones add constraint messenger_conversaciones_estado_lead_check
  check (estado_lead in ('nuevo', 'asignado', 'calificando', 'visita', 'negociacion', 'reservado', 'convertido', 'perdido'));

alter table rodi_conversaciones drop constraint if exists rodi_conversaciones_estado_lead_check;
alter table rodi_conversaciones add constraint rodi_conversaciones_estado_lead_check
  check (estado_lead in ('nuevo', 'asignado', 'calificando', 'visita', 'negociacion', 'reservado', 'convertido', 'perdido'));

alter table leads_manuales drop constraint if exists leads_manuales_estado_lead_check;
alter table leads_manuales add constraint leads_manuales_estado_lead_check
  check (estado_lead in ('nuevo', 'asignado', 'calificando', 'visita', 'negociacion', 'reservado', 'convertido', 'perdido'));

insert into schema_migraciones (nombre) values ('sql_015_etapas_venta.sql') on conflict do nothing;

-- ROLLBACK:
-- (antes, pasar a "calificando" los leads que estén en las etapas nuevas)
-- update whatsapp_conversaciones set estado_lead = 'calificando' where estado_lead in ('visita', 'negociacion', 'reservado');
-- (lo mismo en instagram_conversaciones, messenger_conversaciones, rodi_conversaciones y leads_manuales)
-- alter table whatsapp_conversaciones drop constraint if exists whatsapp_conversaciones_estado_lead_check;
-- alter table whatsapp_conversaciones add constraint whatsapp_conversaciones_estado_lead_check check (estado_lead in ('nuevo', 'asignado', 'calificando', 'convertido', 'perdido'));
-- (lo mismo en las otras 4 tablas)
-- delete from schema_migraciones where nombre = 'sql_015_etapas_venta.sql';

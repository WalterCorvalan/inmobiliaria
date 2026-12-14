-- sql_018_ficha_tasaciones_presupuestos.sql
-- Funciones traídas de Automotora (13/12/2026, Walter: "sumar a Inmobiliaria lo de Automotora"):
--  - Ficha de la propiedad más completa: antigüedad, m² descubiertos, piso, orientación, comodidades y aptos, y el link del aviso.
--  - Tasaciones: el dueño que quiere vender o alquilar, la visita y el valor que se le da.
--  - Presupuestos: cuánto necesita el cliente en total (precio + honorarios + escribano + sellos, o mes + depósito + honorarios).
--  - Campañas de marketing: inversión y leads de cada campaña.
--  - "Desde los chats": la visita guarda la charla de donde salió, y la búsqueda marca si la armó el bot.
-- Todo con empresa_id y seguridad por fila, como el resto.

alter table propiedades add column if not exists antiguedad smallint check (antiguedad is null or antiguedad between 0 and 300);
alter table propiedades add column if not exists superficie_descubierta numeric(10, 2) check (superficie_descubierta is null or superficie_descubierta >= 0);
alter table propiedades add column if not exists piso text;
alter table propiedades add column if not exists orientacion text;
alter table propiedades add column if not exists comodidades text[] not null default '{}';
alter table propiedades add column if not exists apto_credito boolean not null default false;
alter table propiedades add column if not exists apto_profesional boolean not null default false;
alter table propiedades add column if not exists acepta_mascotas boolean;
alter table propiedades add column if not exists link_aviso text;

alter table visitas add column if not exists conversacion_id uuid;
alter table busquedas_lead add column if not exists creada_por_bot boolean not null default false;

create table if not exists tasaciones (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default mi_empresa_id() references empresas(id) on delete cascade,
  propietario_nombre text not null,
  propietario_telefono text,
  operacion text not null default 'venta' check (operacion in ('venta', 'alquiler')),
  tipo text not null default 'departamento' check (tipo in ('departamento', 'casa', 'ph', 'local', 'oficina', 'terreno', 'cochera', 'otro')),
  direccion text,
  barrio text,
  ciudad text,
  ambientes smallint check (ambientes is null or ambientes >= 0),
  dormitorios smallint check (dormitorios is null or dormitorios >= 0),
  banos smallint check (banos is null or banos >= 0),
  cocheras smallint check (cocheras is null or cocheras >= 0),
  superficie_cubierta numeric(10, 2) check (superficie_cubierta is null or superficie_cubierta >= 0),
  superficie_semicubierta numeric(10, 2) check (superficie_semicubierta is null or superficie_semicubierta >= 0),
  superficie_descubierta numeric(10, 2) check (superficie_descubierta is null or superficie_descubierta >= 0),
  antiguedad smallint check (antiguedad is null or antiguedad between 0 and 300),
  conservacion text check (conservacion is null or conservacion in ('a_estrenar', 'muy_bueno', 'bueno', 'regular', 'a_reciclar')),
  moneda text not null default 'USD' check (moneda in ('USD', 'ARS')),
  precio_m2_referencia numeric(14, 2) check (precio_m2_referencia is null or precio_m2_referencia >= 0),
  valor_sugerido numeric(14, 2) check (valor_sugerido is null or valor_sugerido >= 0),
  valor_minimo numeric(14, 2) check (valor_minimo is null or valor_minimo >= 0),
  valor_maximo numeric(14, 2) check (valor_maximo is null or valor_maximo >= 0),
  comparables smallint,
  fecha_visita date,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'visitada', 'entregada', 'captada', 'perdida')),
  propiedad_id uuid references propiedades(id) on delete set null, -- la que se cargó si se tomó
  canal_origen text,
  conversacion_id uuid,
  asesor_id uuid references perfiles(id) on delete set null,
  notas text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table tasaciones enable row level security;
create index if not exists tasaciones_empresa_idx on tasaciones (empresa_id, created_at desc);
create index if not exists tasaciones_conversacion_idx on tasaciones (empresa_id, conversacion_id) where conversacion_id is not null;
drop policy if exists "empresa_tasaciones" on tasaciones;
create policy "empresa_tasaciones" on tasaciones for all to authenticated using (empresa_id = mi_empresa_id()) with check (empresa_id = mi_empresa_id());

create table if not exists presupuestos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default mi_empresa_id() references empresas(id) on delete cascade,
  cliente_nombre text not null,
  cliente_telefono text,
  propiedad_id uuid references propiedades(id) on delete set null,
  propiedad_descripcion text, -- queda aunque se borre la propiedad
  operacion text not null default 'venta' check (operacion in ('venta', 'alquiler')),
  precio numeric(14, 2) not null check (precio >= 0), -- precio de venta o alquiler del primer mes
  moneda text not null default 'USD' check (moneda in ('USD', 'ARS')),
  honorarios_pct numeric(6, 2) check (honorarios_pct is null or honorarios_pct >= 0),
  escritura_pct numeric(6, 2) check (escritura_pct is null or escritura_pct >= 0),
  sellos_pct numeric(6, 2) check (sellos_pct is null or sellos_pct >= 0),
  deposito_meses numeric(4, 1) check (deposito_meses is null or deposito_meses >= 0),
  meses_contrato smallint check (meses_contrato is null or meses_contrato between 1 and 120),
  otros_gastos numeric(14, 2) check (otros_gastos is null or otros_gastos >= 0),
  otros_detalle text,
  total numeric(14, 2),
  valido_hasta date,
  estado text not null default 'borrador' check (estado in ('borrador', 'enviado', 'aceptado', 'rechazado')),
  canal_origen text,
  conversacion_id uuid,
  asesor_id uuid references perfiles(id) on delete set null,
  notas text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table presupuestos enable row level security;
create index if not exists presupuestos_empresa_idx on presupuestos (empresa_id, created_at desc);
create index if not exists presupuestos_conversacion_idx on presupuestos (empresa_id, conversacion_id) where conversacion_id is not null;
drop policy if exists "empresa_presupuestos" on presupuestos;
create policy "empresa_presupuestos" on presupuestos for all to authenticated using (empresa_id = mi_empresa_id()) with check (empresa_id = mi_empresa_id());

create table if not exists campanas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default mi_empresa_id() references empresas(id) on delete cascade,
  nombre text not null,
  canal text not null default 'instagram' check (canal in ('instagram', 'facebook', 'google', 'portales', 'mercadolibre', 'whatsapp', 'otro')),
  inversion numeric(14, 2) not null default 0 check (inversion >= 0),
  desde date not null default current_date,
  hasta date,
  leads integer not null default 0 check (leads >= 0),
  operaciones integer not null default 0 check (operaciones >= 0),
  estado text not null default 'activa' check (estado in ('planificada', 'activa', 'pausada', 'terminada')),
  notas text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table campanas enable row level security;
create index if not exists campanas_empresa_idx on campanas (empresa_id, desde desc);
drop policy if exists "empresa_campanas" on campanas;
create policy "empresa_campanas" on campanas for all to authenticated using (empresa_id = mi_empresa_id()) with check (empresa_id = mi_empresa_id());

insert into schema_migraciones (nombre) values ('sql_018_ficha_tasaciones_presupuestos.sql') on conflict do nothing;

-- ROLLBACK:
-- drop table if exists campanas;
-- drop table if exists presupuestos;
-- drop table if exists tasaciones;
-- alter table busquedas_lead drop column if exists creada_por_bot;
-- alter table visitas drop column if exists conversacion_id;
-- alter table propiedades drop column if exists link_aviso;
-- alter table propiedades drop column if exists acepta_mascotas;
-- alter table propiedades drop column if exists apto_profesional;
-- alter table propiedades drop column if exists apto_credito;
-- alter table propiedades drop column if exists comodidades;
-- alter table propiedades drop column if exists orientacion;
-- alter table propiedades drop column if exists piso;
-- alter table propiedades drop column if exists superficie_descubierta;
-- alter table propiedades drop column if exists antiguedad;
-- delete from schema_migraciones where nombre = 'sql_018_ficha_tasaciones_presupuestos.sql';

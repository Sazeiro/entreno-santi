-- Una fila = una serie de un ejercicio en una sesión.
-- Modelo listo para agrupar por ejercicio y métricas (último, mejor marca, progresión).

create table set_logs (
  id              bigserial primary key,
  owner_sub       text not null,
  stage           text not null default 'production',
  device_id       text,
  fecha           date not null,
  posicion        text,
  fase_id         text,
  sesion_id       text,
  bloque_titulo   text,
  ejercicio       text not null,
  serie_n         smallint not null check (serie_n >= 1),
  kg              numeric(6,2) not null check (kg >= 0),
  reps            smallint,
  rpe             numeric(3,1),
  nota            text,
  client_id       uuid not null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (owner_sub, stage, client_id)
);

create index set_logs_owner_ejercicio_fecha
  on set_logs (owner_sub, stage, ejercicio, fecha desc);

create index set_logs_owner_fecha
  on set_logs (owner_sub, stage, fecha desc);

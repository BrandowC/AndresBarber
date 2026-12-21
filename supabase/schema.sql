-- Andrés Barber Shop · esquema de Supabase
-- Pegar completo en Supabase → SQL Editor → Run.
-- Después: Authentication → crear el usuario del barbero (correo + contraseña),
-- desactivar "Allow new users to sign up", y ejecutar la última línea con ese correo.

create extension if not exists pgcrypto;

create table if not exists config (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb
);

create table if not exists admins (email text primary key);

create table if not exists appointments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  service_id text not null,
  date date not null,
  hour int,                       -- null = corte sin cita (sello puesto por el barbero)
  status text not null default 'pending' check (status in ('pending','done','cancelled')),
  created_at timestamptz not null default now()
);

-- Un turno por hora: nadie puede reservar una hora ya ocupada (aunque lo intenten dos a la vez).
create unique index if not exists appt_one_per_slot
  on appointments (date, hour) where status <> 'cancelled' and hour is not null;
create index if not exists appt_phone on appointments (phone);

alter table config enable row level security;
alter table admins enable row level security;
alter table appointments enable row level security;

create or replace function am_i_admin() returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from admins where email = auth.jwt() ->> 'email');
$$;

-- Config: la lee todo el mundo (nombre, precios, promos), solo el barbero la edita.
drop policy if exists config_read on config;
create policy config_read on config for select to anon, authenticated using (true);
drop policy if exists config_write on config;
create policy config_write on config for all to authenticated using (am_i_admin()) with check (am_i_admin());

-- Citas: solo el barbero accede directo. Los clientes usan las funciones de abajo.
drop policy if exists appt_admin on appointments;
create policy appt_admin on appointments for all to authenticated using (am_i_admin()) with check (am_i_admin());

-- Horas ocupadas de un día (sin datos personales).
create or replace function taken_hours(d date) returns setof int
language sql security definer stable set search_path = public as $$
  select hour from appointments where date = d and status <> 'cancelled' and hour is not null;
$$;

-- Reservar (valida horario 2 p. m. – 9 p. m. y que no sea pasado, en hora de Colombia).
create or replace function book_appointment(p_name text, p_phone text, p_service text, p_date date, p_hour int)
returns appointments
language plpgsql security definer set search_path = public as $$
declare
  now_co timestamp := now() at time zone 'America/Bogota';
  r appointments;
begin
  if p_hour < 14 or p_hour > 21 then raise exception 'Hora fuera de horario'; end if;
  if p_date < now_co::date or (p_date = now_co::date and p_hour <= extract(hour from now_co)) then
    raise exception 'Ese turno ya pasó';
  end if;
  if length(trim(p_name)) < 2 or length(p_phone) < 10 then raise exception 'Datos incompletos'; end if;
  insert into appointments (name, phone, service_id, date, hour)
  values (trim(p_name), p_phone, p_service, p_date, p_hour) returning * into r;
  return r;
end $$;

-- Mis citas: cualquiera puede consultar las citas de SU número (sin cuenta).
create or replace function my_appointments(p_phone text) returns setof appointments
language sql security definer stable set search_path = public as $$
  select * from appointments where phone = p_phone order by date, hour;
$$;

create or replace function cancel_my_appointment(p_id uuid, p_phone text) returns void
language sql security definer set search_path = public as $$
  update appointments set status = 'cancelled' where id = p_id and phone = p_phone and status = 'pending';
$$;

-- Sellos: cortes atendidos de un número.
create or replace function visits_of(p_phone text) returns int
language sql security definer stable set search_path = public as $$
  select count(*)::int from appointments where phone = p_phone and status = 'done';
$$;

grant execute on function taken_hours(date), book_appointment(text,text,text,date,int),
  my_appointments(text), cancel_my_appointment(uuid,text), visits_of(text), am_i_admin()
  to anon, authenticated;

-- ⬇ Cambia el correo por el del barbero y ejecuta esta línea al final:
-- insert into admins (email) values ('correo-del-barbero@gmail.com');

-- ───── Disponibilidad (días cerrados y horas bloqueadas) ─────
-- Disponibilidad: el barbero puede cerrar un día completo o bloquear horas sueltas.
-- Ejecutar UNA vez en SQL Editor (si ya corriste schema.sql antes).

create table if not exists blocked_slots (
  date date not null,
  hour int  not null check (hour between 14 and 21),
  primary key (date, hour)
);
alter table blocked_slots enable row level security;
drop policy if exists blocked_admin on blocked_slots;
create policy blocked_admin on blocked_slots for all to authenticated
  using (am_i_admin()) with check (am_i_admin());

-- Los clientes solo ven qué horas están bloqueadas (sin datos personales).
create or replace function blocked_from(d date) returns table (date date, hour int)
language sql security definer stable set search_path = public as $$
  select b.date, b.hour from blocked_slots b where b.date >= d;
$$;

-- Reservar: ahora también rechaza horas bloqueadas por el barbero.
create or replace function book_appointment(p_name text, p_phone text, p_service text, p_date date, p_hour int)
returns appointments
language plpgsql security definer set search_path = public as $$
declare
  now_co timestamp := now() at time zone 'America/Bogota';
  r appointments;
begin
  if p_hour < 14 or p_hour > 21 then raise exception 'Hora fuera de horario'; end if;
  if p_date < now_co::date or (p_date = now_co::date and p_hour <= extract(hour from now_co)) then
    raise exception 'Ese turno ya pasó';
  end if;
  if length(trim(p_name)) < 2 or length(p_phone) < 10 then raise exception 'Datos incompletos'; end if;
  if exists (select 1 from blocked_slots where date = p_date and hour = p_hour) then
    raise exception 'No disponible';
  end if;
  insert into appointments (name, phone, service_id, date, hour)
  values (trim(p_name), p_phone, p_service, p_date, p_hour) returning * into r;
  return r;
end $$;

grant execute on function blocked_from(date), book_appointment(text,text,text,date,int) to anon, authenticated;

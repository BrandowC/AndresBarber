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

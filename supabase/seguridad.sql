-- Andrés Barber Shop · protección contra reservas falsas en masa
-- Pegar en Supabase → SQL Editor → Run. Ejecutar DESPUÉS de schema.sql (se puede repetir).

create or replace function book_appointment(p_name text, p_phone text, p_service text, p_date date, p_hour int)
returns appointments
language plpgsql security definer set search_path = public as $$
declare
  now_co timestamp := now() at time zone 'America/Bogota';
  r appointments;
begin
  if p_hour is null or p_date is null or p_hour < 14 or p_hour > 21 then raise exception 'Hora fuera de horario'; end if;
  if p_date < now_co::date or (p_date = now_co::date and p_hour <= extract(hour from now_co)) then
    raise exception 'Ese turno ya pasó';
  end if;
  if p_date > now_co::date + 20 then raise exception 'Fecha demasiado lejana'; end if;
  if p_name is null or p_phone is null or p_service is null
     or length(trim(p_name)) not between 2 and 80
     or p_phone !~ '^[0-9]{10,13}$'
     or length(p_service) > 40 then
    raise exception 'Datos incompletos';
  end if;
  if exists (select 1 from blocked_slots where date = p_date and hour = p_hour) then
    raise exception 'No disponible';
  end if;
  -- Máximo 3 citas pendientes por número, para que nadie llene la agenda.
  if (select count(*) from appointments where phone = p_phone and status = 'pending' and date >= now_co::date) >= 3 then
    raise exception 'Ya tienes 3 citas pendientes. Cancela una o escríbenos por WhatsApp.';
  end if;
  insert into appointments (name, phone, service_id, date, hour)
  values (trim(p_name), p_phone, p_service, p_date, p_hour) returning * into r;
  return r;
end $$;

grant execute on function book_appointment(text,text,text,date,int) to anon, authenticated;

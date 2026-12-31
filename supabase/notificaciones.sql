-- Andrés Barber Shop · avisos al celular del barbero cuando un cliente agenda
-- Ejecutar DESPUÉS de schema.sql. Necesita la función "notify" (supabase/functions/notify).
-- Las claves privadas van en la tabla app_secrets (vapid_public, vapid_private, notify_secret),
-- se insertan a mano y NUNCA se guardan en el repositorio.

create extension if not exists pg_net;

create table if not exists push_subs (
  endpoint text primary key,
  subscription jsonb not null,
  created_at timestamptz not null default now()
);
alter table push_subs enable row level security;
drop policy if exists push_admin on push_subs;
create policy push_admin on push_subs for all to authenticated using (am_i_admin()) with check (am_i_admin());

-- Sin políticas: solo el servidor puede leerla.
create table if not exists app_secrets (key text primary key, value text not null);
alter table app_secrets enable row level security;

create or replace function notify_new_appointment() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.hour is not null and new.status = 'pending' then
    perform net.http_post(
      url := 'https://tnyjuumywjrcmhkonfwd.supabase.co/functions/v1/notify',
      body := jsonb_build_object('id', new.id),
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-notify-secret', (select value from app_secrets where key = 'notify_secret'))
    );
  end if;
  return new;
exception when others then
  return new; -- un fallo del aviso nunca impide agendar
end $$;
revoke execute on function notify_new_appointment() from public, anon, authenticated;

drop trigger if exists appointments_notify on appointments;
create trigger appointments_notify after insert on appointments for each row execute function notify_new_appointment();

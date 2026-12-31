// Envía el aviso "nueva cita" a los celulares del barbero. La llama la base de datos.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

Deno.serve(async (req: Request) => {
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: rows } = await db.from('app_secrets').select('key, value');
  const secret = Object.fromEntries((rows ?? []).map((r) => [r.key, r.value]));
  if (!secret.notify_secret || req.headers.get('x-notify-secret') !== secret.notify_secret) {
    return new Response('no', { status: 401 });
  }

  const { id } = await req.json();
  const { data: a } = await db.from('appointments').select('name, date, hour').eq('id', id).maybeSingle();
  if (!a) return new Response('sin cita', { status: 404 });

  const [y, m, d] = a.date.split('-').map(Number);
  const day = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(Date.UTC(y, m - 1, d));
  const hour = `${a.hour > 12 ? a.hour - 12 : a.hour}:00 p. m.`;
  const payload = JSON.stringify({ title: '💈 Nueva cita', body: `${a.name} · ${day} a las ${hour}` });

  webpush.setVapidDetails('https://andres-barber-shop.onrender.com', secret.vapid_public, secret.vapid_private);
  const { data: subs } = await db.from('push_subs').select('endpoint, subscription');
  await Promise.all(
    (subs ?? []).map((s) =>
      webpush.sendNotification(s.subscription, payload, { urgency: 'high' }).catch(async (e: { statusCode?: number }) => {
        if (e.statusCode === 404 || e.statusCode === 410) await db.from('push_subs').delete().eq('endpoint', s.endpoint);
      })
    )
  );
  return new Response('ok');
});

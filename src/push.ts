import { Platform } from 'react-native';
import { backend } from './api';

/** Notificaciones al celular del barbero (web / PWA). La clave pública puede ir en el código. */
const PUBLIC_KEY = 'BKkVhmAEAsKqm4-9wbVhJWQ74tnsl_8_DjvzsN8sxKvqPAD3-3XlBs9xOE40FzM1YfR9tiy3M4Gvav-S2nW1tvc';

export const pushSupported = () =>
  Platform.OS === 'web' && backend.mode === 'supabase' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function keyBytes(key: string) {
  const raw = atob((key + '='.repeat((4 - (key.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

const current = async () => (await navigator.serviceWorker.ready).pushManager.getSubscription();

export async function hasPush() {
  return pushSupported() && Notification.permission === 'granted' && !!(await current());
}

export async function enablePush(): Promise<'ok' | 'denied'> {
  if ((await Notification.requestPermission()) !== 'granted') return 'denied';
  const reg = await navigator.serviceWorker.ready;
  const sub = (await current()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(PUBLIC_KEY) }));
  await backend.savePush(sub.toJSON() as { endpoint: string });
  return 'ok';
}

/** Al cerrar sesión, este celular deja de recibir avisos. */
export async function disablePush() {
  if (!pushSupported()) return;
  const sub = await current();
  if (!sub) return;
  await backend.removePush(sub.endpoint);
  await sub.unsubscribe();
}

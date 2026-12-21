import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { Appointment, formatHour } from './data';

/** Recordatorio local en el celular del cliente, 1 hora antes de la cita. */
export async function scheduleReminder(a: Appointment, shop: string) {
  try {
    if (a.hour === null || Platform.OS === 'web') return;
    const perm = await Notifications.requestPermissionsAsync();
    if (!perm.granted) return;
    const [y, m, d] = a.date.split('-').map(Number);
    const when = new Date(y, m - 1, d, a.hour - 1, 0, 0);
    if (when.getTime() <= Date.now()) return;
    await Notifications.scheduleNotificationAsync({
      content: { title: `Tu cita en ${shop}`, body: `Hoy a las ${formatHour(a.hour)}. ¡Te esperamos!` },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
    });
  } catch {
    // opcional: no rompe la reserva
  }
}

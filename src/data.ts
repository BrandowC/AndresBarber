import type { ImageSourcePropType } from 'react-native';

export const OPEN_HOUR = 14; // 2:00 p. m.
export const LAST_HOUR = 21; // último turno: 9:00 p. m. (dura 1 hora)

/** WhatsApp del negocio (fijo). */
export const BUSINESS_WHATSAPP = '573123032143';

export type Service = { id: string; name: string; price: number; image?: string };
export type Promo = { id: string; tag: string; title: string; desc: string };
export type Config = {
  shopName: string;
  services: Service[];
  promos: Promo[];
  stampsNeeded: number; // cortes pagados para que el siguiente sea gratis
};
export type Appointment = {
  id: string;
  name: string;
  phone: string;
  serviceId: string;
  date: string; // YYYY-MM-DD
  hour: number | null; // null = corte sin cita (sello puesto por el barbero)
  status: 'pending' | 'done' | 'cancelled';
};
export type NewAppt = { name: string; phone: string; serviceId: string; date: string; hour: number };

// Fotos y video incluidos dentro de la app (cargan al instante y sin internet).
// Fotos libres de Unsplash y video libre de Pexels. Cuando Andrés envíe las suyas, se cambian en assets/media.
export const WELCOME_VIDEO: number = require('../assets/media/welcome.mp4');
export const HERO_PHOTO: ImageSourcePropType = require('../assets/media/hero.jpg');
// 10 cortes terminados para la galería "Nuestro trabajo" (miniatura + versión grande al tocar).
export const GALLERY: { thumb: ImageSourcePropType; full: ImageSourcePropType }[] = [
  { thumb: require('../assets/media/g1_t.jpg'), full: require('../assets/media/g1_f.jpg') },
  { thumb: require('../assets/media/g2_t.jpg'), full: require('../assets/media/g2_f.jpg') },
  { thumb: require('../assets/media/g3_t.jpg'), full: require('../assets/media/g3_f.jpg') },
  { thumb: require('../assets/media/g4_t.jpg'), full: require('../assets/media/g4_f.jpg') },
  { thumb: require('../assets/media/g5_t.jpg'), full: require('../assets/media/g5_f.jpg') },
  { thumb: require('../assets/media/g6_t.jpg'), full: require('../assets/media/g6_f.jpg') },
  { thumb: require('../assets/media/g7_t.jpg'), full: require('../assets/media/g7_f.jpg') },
  { thumb: require('../assets/media/g8_t.jpg'), full: require('../assets/media/g8_f.jpg') },
  { thumb: require('../assets/media/g9_t.jpg'), full: require('../assets/media/g9_f.jpg') },
  { thumb: require('../assets/media/g10_t.jpg'), full: require('../assets/media/g10_f.jpg') },
];
// Foto de cada servicio (por id). Si el servicio es nuevo y no tiene foto, se muestra un cuadro de color.
export const SERVICE_IMAGES: Record<string, ImageSourcePropType> = {
  s1: require('../assets/media/g4_t.jpg'),
  s2: require('../assets/media/g6_t.jpg'),
  s3: require('../assets/media/g7_t.jpg'),
  s4: require('../assets/media/g2_t.jpg'),
};
export const serviceImage = (sv: Service): ImageSourcePropType | undefined =>
  SERVICE_IMAGES[sv.id] ?? (sv.image ? { uri: sv.image } : undefined);

export const defaultConfig: Config = {
  shopName: 'Andrés Barber Shop',
  services: [
    { id: 's1', name: 'Corte clásico', price: 18000 },
    { id: 's2', name: 'Corte + barba', price: 28000 },
    { id: 's3', name: 'Barba y perfilado', price: 12000 },
    { id: 's4', name: 'Corte niño', price: 15000 },
  ],
  promos: [
    { id: 'p1', tag: 'MARTES', title: 'Martes de barba', desc: 'Corte + barba a $25.000 todos los martes.' },
    { id: 'p2', tag: 'AMIGOS', title: 'Vienen dos, ahorran', desc: 'Agenden turnos seguidos y cada uno se lleva $3.000 de descuento.' },
  ],
  stampsNeeded: 5,
};

export const allHours = Array.from({ length: LAST_HOUR - OPEN_HOUR + 1 }, (_, i) => OPEN_HOUR + i);

export function formatHour(h: number) {
  const h12 = h > 12 ? h - 12 : h;
  return `${h12}:00 ${h >= 12 ? 'p. m.' : 'a. m.'}`;
}

export function money(n: number) {
  return '$' + n.toLocaleString('es-CO');
}

export function toDateStr(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function nextDays(n = 14) {
  const out: Date[] = [];
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  for (let i = 0; i < n; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    out.push(d);
  }
  return out;
}

export const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const monthNames = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function prettyDate(dateStr: string) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return `${dayNames[dt.getDay()]} ${d} ${monthNames[m - 1]}`;
}

/**
 * Cada turno dura 1 hora: si una hora está ocupada, el siguiente turno libre es la hora siguiente.
 * `taken` son las horas ya reservadas ese día.
 */
export function slotState(dateStr: string, hour: number, taken: number[]) {
  if (taken.includes(hour)) return 'taken' as const;
  const now = new Date();
  if (dateStr === toDateStr(now) && hour * 60 <= now.getHours() * 60 + now.getMinutes()) return 'past' as const;
  return 'free' as const;
}

export function cleanPhone(p: string) {
  const digits = p.replace(/\D/g, '');
  return digits.length === 10 ? '57' + digits : digits;
}

export function waLink(phone: string, text: string) {
  // api.whatsapp.com conserva los emojis (wa.me a veces los daña).
  return `https://api.whatsapp.com/send?phone=${cleanPhone(phone)}&text=${encodeURIComponent(text)}`;
}

/** El número como se lee en Colombia, sin el 57. */
export const showPhone = (p: string) => (p.length === 12 && p.startsWith('57') ? p.slice(2) : p);

/** Fidelidad sin registro: n cortes pagados y el siguiente (n+1) es gratis. */
export function stampInfo(visits: number, n: number) {
  const inCycle = visits % (n + 1);
  return { inCycle, free: inCycle === n, missing: n - inCycle };
}

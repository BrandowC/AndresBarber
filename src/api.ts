import AsyncStorage from '@react-native-async-storage/async-storage';
import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import { Appointment, Config, defaultConfig, NewAppt, slotState, toDateStr } from './data';

/**
 * Capa de datos. Si existen EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY (archivo .env)
 * todo se guarda en Supabase y el barbero ve las citas de todos los clientes.
 * Si no, funciona en "modo local": los datos viven solo en este teléfono (demostración).
 */
export type Block = { date: string; hour: number };

export interface Backend {
  mode: 'local' | 'supabase';
  getConfig(): Promise<Config>;
  saveConfig(c: Config): Promise<void>;
  takenHours(date: string): Promise<number[]>;
  /** Horas que el barbero marcó como no disponibles, desde `from` en adelante. */
  blockedFrom(from: string): Promise<Block[]>;
  book(a: NewAppt): Promise<Appointment | 'taken'>;
  mine(phone: string): Promise<Appointment[]>;
  cancelMine(id: string, phone: string): Promise<void>;
  visits(phone: string): Promise<number>;
  // —— solo barbero ——
  login(user: string, pass: string): Promise<boolean>;
  logout(): Promise<void>;
  isAdmin(): Promise<boolean>;
  adminAll(): Promise<Appointment[]>;
  setStatus(id: string, status: Appointment['status']): Promise<void>;
  addStamp(name: string, phone: string): Promise<void>;
  /** Marca u quita la disponibilidad de varias horas de un día. */
  setBlocked(date: string, hours: number[], blocked: boolean): Promise<void>;
  /** Borra un cliente: todas sus citas y sellos. */
  deleteClient(phone: string): Promise<void>;
  /** Celular del barbero que recibe avisos. */
  savePush(sub: { endpoint: string }): Promise<void>;
  removePush(endpoint: string): Promise<void>;
}

const withDefaults = (c: Partial<Config> | null | undefined): Config => ({ ...defaultConfig, ...(c || {}) });

/* ───────────────────────── Modo local ───────────────────────── */

const LKEY = 'andres-barber-local-v3';
const LOCAL_ADMIN = { user: 'andres', pass: 'barber2026' }; // solo demostración local
let localSession = false;

type LocalDB = { config: Config; appts: Appointment[]; blocks: Block[] };
async function readLocal(): Promise<LocalDB> {
  try {
    const raw = await AsyncStorage.getItem(LKEY);
    if (raw) {
      const d = JSON.parse(raw) as Partial<LocalDB>;
      return { config: withDefaults(d.config), appts: d.appts || [], blocks: d.blocks || [] };
    }
  } catch {}
  return { config: defaultConfig, appts: [], blocks: [] };
}
const writeLocal = (d: LocalDB) => AsyncStorage.setItem(LKEY, JSON.stringify(d)).catch(() => {});

const localBackend: Backend = {
  mode: 'local',
  getConfig: async () => (await readLocal()).config,
  saveConfig: async (config) => writeLocal({ ...(await readLocal()), config }),
  takenHours: async (date) =>
    (await readLocal()).appts.filter((a) => a.date === date && a.status !== 'cancelled' && a.hour !== null).map((a) => a.hour as number),
  blockedFrom: async (from) => (await readLocal()).blocks.filter((b) => b.date >= from),
  setBlocked: async (date, hours, blocked) => {
    const db = await readLocal();
    const rest = db.blocks.filter((b) => !(b.date === date && hours.includes(b.hour)));
    await writeLocal({ ...db, blocks: blocked ? [...rest, ...hours.map((hour) => ({ date, hour }))] : rest });
  },
  deleteClient: async (phone) => {
    const db = await readLocal();
    await writeLocal({ ...db, appts: db.appts.filter((a) => a.phone !== phone) });
  },
  savePush: async () => {},
  removePush: async () => {},
  book: async (a) => {
    const db = await readLocal();
    const taken = [
      ...db.appts.filter((x) => x.date === a.date && x.status !== 'cancelled' && x.hour !== null).map((x) => x.hour as number),
      ...db.blocks.filter((b) => b.date === a.date).map((b) => b.hour),
    ];
    if (slotState(a.date, a.hour, taken) !== 'free') return 'taken';
    const appt: Appointment = { ...a, id: String(Date.now()), status: 'pending' };
    await writeLocal({ ...db, appts: [...db.appts, appt] });
    return appt;
  },
  mine: async (phone) =>
    (await readLocal()).appts
      .filter((a) => a.phone === phone)
      .sort((a, b) => (a.date + String(a.hour ?? 0).padStart(2, '0')).localeCompare(b.date + String(b.hour ?? 0).padStart(2, '0'))),
  cancelMine: async (id, phone) => {
    const db = await readLocal();
    await writeLocal({ ...db, appts: db.appts.map((a) => (a.id === id && a.phone === phone && a.status === 'pending' ? { ...a, status: 'cancelled' } : a)) });
  },
  visits: async (phone) => (await readLocal()).appts.filter((a) => a.phone === phone && a.status === 'done').length,
  login: async (user, pass) => {
    localSession = user.trim().toLowerCase() === LOCAL_ADMIN.user && pass === LOCAL_ADMIN.pass;
    return localSession;
  },
  logout: async () => {
    localSession = false;
  },
  isAdmin: async () => localSession,
  adminAll: async () => (await readLocal()).appts,
  setStatus: async (id, status) => {
    const db = await readLocal();
    await writeLocal({ ...db, appts: db.appts.map((a) => (a.id === id ? { ...a, status } : a)) });
  },
  addStamp: async (name, phone) => {
    const db = await readLocal();
    const appt: Appointment = { id: String(Date.now()), name, phone, serviceId: 's1', date: toDateStr(new Date()), hour: null, status: 'done' };
    await writeLocal({ ...db, appts: [...db.appts, appt] });
  },
};

/* ───────────────────────── Supabase ───────────────────────── */

const URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

type Row = { id: string; name: string; phone: string; service_id: string; date: string; hour: number | null; status: Appointment['status'] };
const fromRow = (r: Row): Appointment => ({ id: r.id, name: r.name, phone: r.phone, serviceId: r.service_id, date: r.date, hour: r.hour, status: r.status });

function makeSupabase(): Backend {
  const sb = createClient(URL as string, KEY as string, {
    auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
  });
  const fail = (e: { message: string } | null) => {
    if (e) throw new Error(e.message);
  };
  return {
    mode: 'supabase',
    getConfig: async () => {
      const { data } = await sb.from('config').select('data').eq('id', 1).maybeSingle();
      return withDefaults(data?.data as Partial<Config> | undefined);
    },
    saveConfig: async (config) => fail((await sb.from('config').upsert({ id: 1, data: config })).error),
    takenHours: async (date) => {
      const { data, error } = await sb.rpc('taken_hours', { d: date });
      fail(error);
      return (data as number[]) || [];
    },
    blockedFrom: async (from) => {
      const { data, error } = await sb.rpc('blocked_from', { d: from });
      fail(error);
      return (data as Block[]) || [];
    },
    setBlocked: async (date, hours, blocked) => {
      if (blocked) fail((await sb.from('blocked_slots').upsert(hours.map((hour) => ({ date, hour })), { onConflict: 'date,hour' })).error);
      else fail((await sb.from('blocked_slots').delete().eq('date', date).in('hour', hours)).error);
    },
    book: async (a) => {
      const { data, error } = await sb.rpc('book_appointment', {
        p_name: a.name, p_phone: a.phone, p_service: a.serviceId, p_date: a.date, p_hour: a.hour,
      });
      if (error) {
        if ((error as { code?: string }).code === '23505' || /No disponible/i.test(error.message)) return 'taken';
        throw new Error(error.message);
      }
      return fromRow(data as Row);
    },
    mine: async (phone) => {
      const { data, error } = await sb.rpc('my_appointments', { p_phone: phone });
      fail(error);
      return ((data as Row[]) || []).map(fromRow);
    },
    cancelMine: async (id, phone) => fail((await sb.rpc('cancel_my_appointment', { p_id: id, p_phone: phone })).error),
    visits: async (phone) => {
      const { data, error } = await sb.rpc('visits_of', { p_phone: phone });
      fail(error);
      return (data as number) || 0;
    },
    login: async (user, pass) => {
      const { error } = await sb.auth.signInWithPassword({ email: user.trim(), password: pass });
      if (error) return false;
      // debe estar en la tabla admins
      const { data } = await sb.rpc('am_i_admin');
      if (!data) await sb.auth.signOut();
      return !!data;
    },
    logout: async () => {
      await sb.auth.signOut();
    },
    isAdmin: async () => {
      const { data: s } = await sb.auth.getSession();
      if (!s.session) return false;
      const { data } = await sb.rpc('am_i_admin');
      return !!data;
    },
    adminAll: async () => {
      const { data, error } = await sb.from('appointments').select('*').order('date').order('hour');
      fail(error);
      return ((data as Row[]) || []).map(fromRow);
    },
    setStatus: async (id, status) => fail((await sb.from('appointments').update({ status }).eq('id', id)).error),
    deleteClient: async (phone) => fail((await sb.from('appointments').delete().eq('phone', phone)).error),
    savePush: async (s) => fail((await sb.from('push_subs').upsert({ endpoint: s.endpoint, subscription: s })).error),
    removePush: async (endpoint) => fail((await sb.from('push_subs').delete().eq('endpoint', endpoint)).error),
    addStamp: async (name, phone) =>
      fail((await sb.from('appointments').insert({ name, phone, service_id: 's1', date: toDateStr(new Date()), hour: null, status: 'done' })).error),
  };
}

export const backend: Backend = URL && KEY ? makeSupabase() : localBackend;

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Image, ImageSourcePropType, Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Alert } from '../alert';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStore } from '../store';
import { colors, radius, shadow } from '../theme';
import { Button, Card, Field, FadeIn, NavBar } from '../ui';
import { allHours, Appointment, Config, dayNames, formatHour, money, monthNames, nextDays, prettyDate, serviceImage, stampInfo, toDateStr, waLink, showPhone } from '../data';
import { disablePush, enablePush, hasPush, pushSupported } from '../push';

type Tab = 'agenda' | 'clientes' | 'servicios' | 'promos' | 'ajustes';
type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

export default function Admin({ exit }: { exit: () => void }) {
  const { admin, setAdmin, api } = useStore();
  if (!admin) return <Login exit={exit} onOk={() => setAdmin(true)} mode={api.mode} />;
  return (
    <Panel
      exit={exit}
      logout={async () => {
        await disablePush().catch(() => {});
        await api.logout();
        setAdmin(false);
        exit();
      }}
    />
  );
}

/* ───────────── Login ───────────── */

function Login({ exit, onOk, mode }: { exit: () => void; onOk: () => void; mode: 'local' | 'supabase' }) {
  const { api } = useStore();
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      if (await api.login(user, pass)) onOk();
      else Alert.alert('No pudimos entrar', 'Usuario o contraseña incorrectos.');
    } catch {
      Alert.alert('Sin conexión', 'Revisa tu internet e intenta de nuevo.');
    }
    setBusy(false);
  };
  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingTop: insets.top + 28 }} keyboardShouldPersistTaps="handled">
      <View style={{ alignItems: 'center', marginBottom: 18 }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' }}>
          <MaterialCommunityIcons name="shield-lock-outline" size={32} color={colors.copper} />
        </View>
        <Text style={{ fontSize: 24, fontWeight: '900', color: colors.navy, marginTop: 14 }}>Panel del barbero</Text>
        <Text style={{ color: colors.muted, marginTop: 2 }}>Acceso privado</Text>
      </View>
      <Card>
        <Field label={mode === 'supabase' ? 'Correo' : 'Usuario'} value={user} onChangeText={setUser} autoCapitalize="none" keyboardType={mode === 'supabase' ? 'email-address' : 'default'} />
        <Field label="Contraseña" value={pass} onChangeText={setPass} secureTextEntry autoCapitalize="none" />
      </Card>
      <Button label={busy ? 'Entrando…' : 'Entrar'} onPress={go} disabled={busy || !user || !pass} />
      <Button label="Volver" kind="ghost" onPress={exit} style={{ marginTop: 10 }} />
      {mode === 'local' && (
        <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'center', marginTop: 16 }}>
          Modo demostración: los datos se guardan solo en este teléfono.
        </Text>
      )}
    </ScrollView>
  );
}

/* ───────────── Panel ───────────── */

const NAV: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'agenda', label: 'Agenda', icon: 'calendar-month' },
  { id: 'clientes', label: 'Clientes', icon: 'account-group' },
  { id: 'servicios', label: 'Servicios', icon: 'content-cut' },
  { id: 'promos', label: 'Promos', icon: 'tag-heart' },
  { id: 'ajustes', label: 'Ajustes', icon: 'cog' },
];

function Panel({ exit, logout }: { exit: () => void; logout: () => void }) {
  const { config, reloadConfig, api } = useStore();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('agenda');
  const [all, setAll] = useState<Appointment[]>([]);
  const [blocks, setBlocks] = useState<{ date: string; hour: number }[]>([]);
  const today = toDateStr(new Date());
  const [date, setDate] = useState(today);
  const [showFree, setShowFree] = useState(true);
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [draft, setDraft] = useState<Config>(config);
  const n = config.stampsNeeded;

  const [client, setClient] = useState<string | null>(null); // teléfono del cliente abierto
  const [news, setNews] = useState<Appointment | null>(null); // última cita que acaba de entrar
  const known = useRef<Set<string> | null>(null);
  const [push, setPush] = useState<'no' | 'off' | 'on'>('no');

  const reload = useCallback(async (silent = false) => {
    try {
      const list = await api.adminAll();
      const blocked = await api.blockedFrom(toDateStr(new Date()));
      const seen = known.current;
      if (seen) {
        const fresh = list.filter((a) => !seen.has(a.id) && a.status === 'pending' && a.hour !== null);
        if (fresh.length) setNews(fresh[fresh.length - 1]);
      }
      known.current = new Set(list.map((a) => a.id));
      setAll(list);
      setBlocks(blocked);
    } catch {
      if (!silent) Alert.alert('Sin conexión', 'No se pudieron cargar las citas.');
    }
  }, [api]);

  // Se actualiza sola: cada 10 segundos y al volver a la app.
  useEffect(() => {
    reload();
    const timer = setInterval(() => reload(true), 10000);
    const wake = AppState.addEventListener('change', (state) => state === 'active' && reload(true));
    return () => {
      clearInterval(timer);
      wake.remove();
    };
  }, [reload]);

  useEffect(() => {
    if (pushSupported()) hasPush().then((on) => setPush(on ? 'on' : 'off')).catch(() => setPush('off'));
  }, []);

  const activatePush = async () => {
    try {
      if ((await enablePush()) === 'ok') {
        setPush('on');
        Alert.alert('Listo 🔔', 'Este celular recibirá un aviso cuando alguien agende.');
      } else Alert.alert('Falta el permiso', 'Activa las notificaciones de esta página en los ajustes del celular.');
    } catch {
      Alert.alert('No se pudo activar', 'Revisa tu internet e intenta de nuevo.');
    }
  };

  const act = async (fn: () => Promise<void>) => {
    try {
      await fn();
      await reload();
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'No se pudo guardar.');
    }
  };

  const save = async () => {
    try {
      await api.saveConfig(draft);
      await reloadConfig();
      Alert.alert('Guardado', 'Los cambios ya se ven en la app de los clientes.');
    } catch (e) {
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : '');
    }
  };

  const priceOf = (id: string) => config.services.find((x) => x.id === id)?.price ?? 0;

  const countByDay = useMemo(() => {
    const m: Record<string, number> = {};
    for (const a of all) if (a.status !== 'cancelled' && a.hour !== null) m[a.date] = (m[a.date] || 0) + 1;
    return m;
  }, [all]);

  const day = all.filter((a) => a.date === date && a.status !== 'cancelled' && a.hour !== null);
  const pendingDay = day.filter((a) => a.status === 'pending');
  const income = day.filter((a) => a.status === 'done').reduce((s, a) => s + priceOf(a.serviceId), 0);
  const nowH = new Date().getHours();

  // Disponibilidad: horas bloqueadas por el barbero (enfermedad, llegada tarde, etc.)
  const blockedDay = blocks.filter((b) => b.date === date).map((b) => b.hour);
  const isClosed = (d: string) => allHours.every((h) => blocks.some((b) => b.date === d && b.hour === h));
  const closed = isClosed(date);
  const toggleHour = (h: number) => act(() => api.setBlocked(date, [h], !blockedDay.includes(h)));
  const openDay = () => act(() => api.setBlocked(date, allHours, false));
  const closeDay = () =>
    Alert.alert(
      '¿Cerrar este día?',
      (pendingDay.length ? `Ya hay ${pendingDay.length} cita(s) pendiente(s): siguen ahí, avísales por WhatsApp o cancélalas. ` : '') + 'Los clientes no podrán agendar nada el ' + prettyDate(date) + '.',
      [{ text: 'No' }, { text: 'Sí, cerrar el día', style: 'destructive', onPress: () => act(() => api.setBlocked(date, allHours, true)) }]
    );
  // Hora de inicio: primera hora que no está bloqueada (null si todo el día está cerrado)
  const startHour = allHours.find((h) => !blockedDay.includes(h)) ?? null;
  const startAt = (h: number) =>
    act(async () => {
      const before = allHours.filter((x) => x < h && !day.some((a) => a.hour === x));
      const after = allHours.filter((x) => x >= h && blockedDay.includes(x));
      if (before.length) await api.setBlocked(date, before, true);
      if (after.length) await api.setBlocked(date, after, false);
    });
  const nextId = date === today ? pendingDay.find((a) => (a.hour ?? 0) >= nowH)?.id : pendingDay[0]?.id;

  const clients = useMemo(() => {
    const m = new Map<string, { phone: string; name: string; visits: number; last: string; upcoming: number }>();
    for (const a of all) {
      const c = m.get(a.phone) || { phone: a.phone, name: a.name, visits: 0, last: '', upcoming: 0 };
      c.name = a.name;
      if (a.status === 'done') {
        c.visits++;
        if (a.date > c.last) c.last = a.date;
      } else if (a.status === 'pending') c.upcoming++;
      m.set(a.phone, c);
    }
    const q = search.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    return [...m.values()]
      .filter((c) => !q || c.name.toLowerCase().includes(q) || (digits && c.phone.includes(digits)))
      .sort((a, b) => b.last.localeCompare(a.last) || b.visits - a.visits);
  }, [all, search]);
  const withGift = clients.filter((c) => stampInfo(c.visits, n).free).length;

  const confirmCancel = (a: Appointment) =>
    Alert.alert('¿Cancelar la cita?', `${a.name} · ${formatHour(a.hour ?? 0)}. El turno queda libre.`, [
      { text: 'No' },
      { text: 'Sí, cancelar', style: 'destructive', onPress: () => act(() => api.setStatus(a.id, 'cancelled')) },
    ]);

  const overdue = all.filter((a) => a.status === 'pending' && a.hour !== null && a.date < today);
  const selected = client ? clients.find((c) => c.phone === client) ?? null : null;
  const history = selected ? all.filter((a) => a.phone === selected.phone && a.hour !== null).reverse() : [];

  const stamp = (name: string, phone: string, free: boolean) =>
    Alert.alert(free ? 'Usar corte gratis' : 'Poner sello', `${name}: se registra un corte hoy.`, [
      { text: 'No' },
      { text: 'Sí', onPress: () => act(() => api.addStamp(name, phone)) },
    ]);
  const removeClient = (name: string, phone: string) =>
    Alert.alert('¿Eliminar cliente?', `Se borran todas las citas y sellos de ${name}. No se puede deshacer.`, [
      { text: 'No' },
      {
        text: 'Sí, eliminar',
        style: 'destructive',
        onPress: () => {
          setClient(null);
          act(() => api.deleteClient(phone));
        },
      },
    ]);
  const card = (a: Appointment, when?: string) => {
    const sv = config.services.find((x) => x.id === a.serviceId);
    return (
      <ApptCard
        key={a.id}
        a={a}
        when={when}
        service={sv?.name ?? 'Servicio'}
        price={sv?.price ?? 0}
        image={sv ? serviceImage(sv) : undefined}
        next={a.id === nextId}
        onDone={() => act(() => api.setStatus(a.id, 'done'))}
        onCancel={() => confirmCancel(a)}
        onWhats={() => Linking.openURL(waLink(a.phone, `👋 Hola ${a.name}, te recordamos tu cita en ${config.shopName} 💈\n📅 ${prettyDate(a.date)}\n⏰ ${formatHour(a.hour ?? 0)}\n✂️ ¡Te esperamos!`))}
      />
    );
  };

  const subtitle =
    tab === 'agenda' ? prettyDate(date) + (date === today ? ' · Hoy' : '') : tab === 'clientes' ? `${clients.length} cliente(s)` : tab === 'promos' ? 'Ofertas para tus clientes' : tab === 'servicios' ? 'Lo que ofreces y sus precios' : 'Tu negocio';

  return (
    <View style={{ flex: 1, backgroundColor: colors.cream }}>
      <LinearGradient colors={[colors.navyDeep, colors.navy, colors.petrol]} style={[s.header, { paddingTop: insets.top + 14 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Text style={s.hTitle}>{NAV.find((x) => x.id === tab)?.label}</Text>
            <Text style={s.hSub}>
              {subtitle} · {api.mode === 'supabase' ? 'en línea' : 'modo local'}
            </Text>
          </View>
          <Pressable onPress={logout} hitSlop={10} style={s.hBtn}>
            <MaterialCommunityIcons name="logout" size={20} color="#fff" />
          </Pressable>
          <Pressable onPress={exit} hitSlop={10} style={[s.hBtn, { marginLeft: 8 }]}>
            <MaterialCommunityIcons name="close" size={22} color="#fff" />
          </Pressable>
        </View>

        {tab === 'agenda' && (
          <View style={{ flexDirection: 'row', marginTop: 14 }}>
            <Kpi icon="content-cut" value={String(day.length)} label="Cortes" />
            <Kpi icon="clock-fast" value={String(pendingDay.length)} label="Por atender" accent />
            <Kpi icon="cash" value={money(income)} label="Cobrado" small />
          </View>
        )}
      </LinearGradient>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {tab === 'agenda' && (
          <FadeIn>
            {news && (
              <Pressable
                onPress={() => {
                  setDate(news.date);
                  setNews(null);
                }}
                style={s.news}
              >
                <MaterialCommunityIcons name="bell-ring" size={22} color="#fff" />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={{ color: '#fff', fontWeight: '900' }}>¡Nueva cita!</Text>
                  <Text style={{ color: '#fff' }}>{news.name} · {prettyDate(news.date)} · {formatHour(news.hour ?? 0)}</Text>
                </View>
                <Text style={{ color: '#fff', fontWeight: '800' }}>Ver</Text>
              </Pressable>
            )}
            {push === 'off' && (
              <Pressable onPress={activatePush} style={s.pushBox}>
                <MaterialCommunityIcons name="bell-plus" size={22} color={colors.copperDark} />
                <Text style={{ flex: 1, marginLeft: 10, fontWeight: '800', color: colors.navy }}>Activar avisos de citas en este celular</Text>
                <MaterialCommunityIcons name="chevron-right" size={22} color={colors.muted} />
              </Pressable>
            )}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
              {nextDays(14).map((d, i) => {
                const ds = toDateStr(d);
                const on = ds === date;
                const c = countByDay[ds] || 0;
                return (
                  <Pressable key={ds} onPress={() => setDate(ds)} style={[s.dayPill, on && s.dayPillOn]}>
                    <Text style={[s.dayName, on && { color: colors.sand }]}>{i === 0 ? 'HOY' : dayNames[d.getDay()].toUpperCase()}</Text>
                    <Text style={[s.dayNum, on && { color: '#fff' }]}>{d.getDate()}</Text>
                    <Text style={[s.dayName, on && { color: colors.sand }]}>{monthNames[d.getMonth()]}</Text>
                    <View style={[s.badge, isClosed(ds) ? { backgroundColor: colors.danger } : c > 0 ? { backgroundColor: colors.copper } : { backgroundColor: on ? 'rgba(255,255,255,0.2)' : colors.sand }]}>
                      {isClosed(ds) ? (
                        <MaterialCommunityIcons name="lock" size={12} color="#fff" />
                      ) : (
                        <Text style={{ color: c > 0 ? '#fff' : colors.muted, fontWeight: '800', fontSize: 11 }}>{c}</Text>
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>

            {closed ? (
              <View style={s.closedBox}>
                <MaterialCommunityIcons name="lock" size={22} color={colors.danger} />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={{ fontWeight: '900', color: colors.danger }}>Día cerrado</Text>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>Los clientes no pueden agendar este día.</Text>
                </View>
                <Pressable onPress={openDay} style={s.openBtn}>
                  <Text style={{ color: '#fff', fontWeight: '800' }}>Abrir día</Text>
                </Pressable>
              </View>
            ) : (
              <View style={s.availBox}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={{ fontWeight: '900', color: colors.navy }}>Disponibilidad</Text>
                  <Pressable onPress={closeDay} style={s.closeBtn}>
                    <MaterialCommunityIcons name="lock-outline" size={15} color={colors.danger} />
                    <Text style={{ color: colors.danger, fontWeight: '800', marginLeft: 5, fontSize: 12 }}>Cerrar el día</Text>
                  </Pressable>
                </View>
                <Text style={{ color: colors.navy, fontSize: 13, marginTop: 8, fontWeight: '700' }}>
                  {startHour === allHours[0] && blockedDay.length === 0
                    ? 'Atiendes todo el día desde las ' + formatHour(allHours[0])
                    : 'Atiendes desde las ' + (startHour !== null ? formatHour(startHour) : '—')}
                </Text>
                <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>¿A qué hora empiezas hoy? Toca una hora:</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
                  {allHours.map((h) => {
                    const on = h === startHour;
                    return (
                      <Pressable key={h} onPress={() => startAt(h)} style={[s.chip, on && { backgroundColor: colors.copper, borderColor: colors.copper }]}>
                        <Text style={{ color: on ? '#fff' : colors.navy, fontWeight: '800', fontSize: 12 }}>{formatHour(h).replace(':00 ', ' ').replace('. m.', 'm')}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={{ color: colors.muted, fontSize: 11, marginTop: 6 }}>También puedes tocar una hora libre de abajo para bloquearla o habilitarla.</Text>
              </View>
            )}

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <Text style={{ fontSize: 18, fontWeight: '900', color: colors.navy }}>Cortes del día</Text>
              <Pressable onPress={() => setShowFree(!showFree)} style={s.toggle}>
                <MaterialCommunityIcons name={showFree ? 'eye-outline' : 'eye-off-outline'} size={16} color={colors.muted} />
                <Text style={{ color: colors.muted, marginLeft: 6, fontSize: 12, fontWeight: '700' }}>Horas libres</Text>
              </Pressable>
            </View>

            {day.length === 0 && (
              <View style={s.empty}>
                <MaterialCommunityIcons name="calendar-blank-outline" size={34} color={colors.muted} />
                <Text style={{ color: colors.muted, marginTop: 6 }}>Sin citas este día</Text>
              </View>
            )}

            {allHours.map((h) => {
              const a = day.find((x) => x.hour === h);
              if (!a) {
                if (blockedDay.includes(h)) {
                  return (
                    <Pressable key={h} onPress={() => toggleHour(h)} style={s.blocked}>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <MaterialCommunityIcons name="lock" size={15} color={colors.danger} />
                        <Text style={{ color: colors.danger, fontWeight: '700', marginLeft: 8 }}>{formatHour(h)}</Text>
                      </View>
                      <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '800' }}>No disponible · Habilitar</Text>
                    </Pressable>
                  );
                }
                return showFree ? (
                  <Pressable key={h} onPress={() => toggleHour(h)} style={s.free}>
                    <Text style={{ color: colors.muted, fontWeight: '600' }}>{formatHour(h)}</Text>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>Libre · Bloquear</Text>
                  </Pressable>
                ) : null;
              }
              return card(a);
            })}

            {overdue.length > 0 && (
              <View style={{ marginTop: 16 }}>
                <Text style={{ fontSize: 18, fontWeight: '900', color: colors.danger, marginBottom: 4 }}>Citas pasadas sin atender</Text>
                <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 12 }}>Márcalas como completadas o cancélalas con la X.</Text>
                {overdue.map((a) => card(a, prettyDate(a.date)))}
              </View>
            )}
          </FadeIn>
        )}

        {tab === 'clientes' && !selected && (
          <FadeIn>
            <View style={{ flexDirection: 'row', marginBottom: 12 }}>
              <Mini value={String(clients.length)} label="Clientes" icon="account-group" />
              <Mini value={String(withGift)} label="Con corte gratis" icon="gift" accent />
            </View>
            <Field label="Buscar cliente" value={search} onChangeText={setSearch} placeholder="Nombre o WhatsApp" />
            {clients.length === 0 && <Text style={{ color: colors.muted }}>Aún no hay clientes.</Text>}
            {(search.trim() || showAll ? clients : clients.slice(0, 5)).map((c) => (
              <Pressable key={c.phone} onPress={() => setClient(c.phone)} style={s.row}>
                <View style={s.avatar}><Text style={{ color: '#fff', fontWeight: '900', fontSize: 16 }}>{initials(c.name)}</Text></View>
                <Text style={{ flex: 1, marginLeft: 12, fontSize: 17, fontWeight: '800', color: colors.navy }} numberOfLines={1}>{c.name}</Text>
                <MaterialCommunityIcons name="chevron-right" size={24} color={colors.muted} />
              </Pressable>
            ))}
            {!search.trim() && clients.length > 5 && (
              <Button label={showAll ? 'Ver menos' : `Ver más (${clients.length - 5})`} kind="ghost" onPress={() => setShowAll(!showAll)} />
            )}
          </FadeIn>
        )}

        {tab === 'clientes' && selected && (() => {
          const c = selected;
          const { inCycle, free } = stampInfo(c.visits, n);
          return (
            <FadeIn>
              <Pressable onPress={() => setClient(null)} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                <MaterialCommunityIcons name="chevron-left" size={24} color={colors.navy} />
                <Text style={{ color: colors.navy, fontWeight: '800' }}>Todos los clientes</Text>
              </Pressable>

              <View style={s.client}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={s.avatar}><Text style={{ color: '#fff', fontWeight: '900', fontSize: 16 }}>{initials(c.name)}</Text></View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={{ fontSize: 18, fontWeight: '900', color: colors.navy }}>{c.name}</Text>
                    <Text style={{ color: colors.muted, fontSize: 15 }} selectable>{showPhone(c.phone)}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontSize: 20, fontWeight: '900', color: colors.copperDark }}>{c.visits}</Text>
                    <Text style={{ color: colors.muted, fontSize: 11 }}>cortes</Text>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginTop: 12 }}>
                  {Array.from({ length: n + 1 }, (_, i) => {
                    const gift = i === n;
                    const on = i < inCycle || (gift && free);
                    return (
                      <View key={i} style={{ width: 22, height: 22, borderRadius: 11, marginRight: 6, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: colors.copper, backgroundColor: on ? colors.copper : 'transparent' }}>
                        <MaterialCommunityIcons name={gift ? 'gift' : 'check'} size={12} color={on ? '#fff' : colors.copper} />
                      </View>
                    );
                  })}
                  <Text style={{ marginLeft: 6, fontWeight: '800', color: free ? colors.success : colors.muted, fontSize: 12 }}>
                    {free ? '¡Le toca GRATIS!' : `${inCycle}/${n} sellos`}
                  </Text>
                </View>
              </View>

              <Button label={free ? '🎁 Usar corte gratis' : 'Poner sello'} onPress={() => stamp(c.name, c.phone, free)} style={{ marginBottom: 10 }} />
              <Button label="Escribir por WhatsApp" kind="success" onPress={() => Linking.openURL(waLink(c.phone, `👋 Hola ${c.name}, te escribe ${config.shopName} 💈✂️`))} style={{ marginBottom: 10 }} />
              {config.promos[0] && (
                <Button label="Enviar promo" kind="ghost" onPress={() => Linking.openURL(waLink(c.phone, `👋 Hola ${c.name}! 🔥 ${config.shopName} tiene promo: ${config.promos[0].title} 💈\n${config.promos[0].desc}`))} style={{ marginBottom: 16 }} />
              )}

              <Text style={{ fontWeight: '900', color: colors.navy, fontSize: 16, marginBottom: 8 }}>Sus citas</Text>
              {history.length === 0 && <Text style={{ color: colors.muted }}>Sin citas agendadas.</Text>}
              {history.map((a) => (
                <View key={a.id} style={s.row}>
                  <Text style={{ flex: 1, color: colors.ink, fontWeight: '600' }}>{prettyDate(a.date)} · {formatHour(a.hour ?? 0)}</Text>
                  <Text style={{ fontWeight: '800', fontSize: 12, color: a.status === 'done' ? colors.success : a.status === 'cancelled' ? colors.danger : colors.copperDark }}>
                    {a.status === 'done' ? 'Atendida' : a.status === 'cancelled' ? 'Cancelada' : 'Pendiente'}
                  </Text>
                  {a.status === 'pending' && (
                    <Pressable onPress={() => confirmCancel(a)} hitSlop={10} style={{ marginLeft: 12 }}>
                      <MaterialCommunityIcons name="close-circle" size={22} color={colors.danger} />
                    </Pressable>
                  )}
                </View>
              ))}

              <Button label="Eliminar cliente" kind="danger" onPress={() => removeClient(c.name, c.phone)} style={{ marginTop: 16 }} />
            </FadeIn>
          );
        })()}

        {tab === 'promos' && (
          <FadeIn>
            {draft.promos.map((p, i) => (
              <Card key={p.id}>
                <Field label="Etiqueta" value={p.tag} onChangeText={(v) => setDraft({ ...draft, promos: draft.promos.map((x, j) => (j === i ? { ...x, tag: v } : x)) })} />
                <Field label="Título" value={p.title} onChangeText={(v) => setDraft({ ...draft, promos: draft.promos.map((x, j) => (j === i ? { ...x, title: v } : x)) })} />
                <Field label="Descripción" value={p.desc} multiline onChangeText={(v) => setDraft({ ...draft, promos: draft.promos.map((x, j) => (j === i ? { ...x, desc: v } : x)) })} />
                <View style={{ flexDirection: 'row' }}>
                  <Button label="Compartir" kind="success" style={{ flex: 1, marginRight: 8 }} onPress={() => Share.share({ message: `${config.shopName} · ${p.title}\n${p.desc}` })} />
                  <Button label="Quitar" kind="danger" style={{ flex: 1 }} onPress={() => setDraft({ ...draft, promos: draft.promos.filter((_, j) => j !== i) })} />
                </View>
              </Card>
            ))}
            <Button label="+ Agregar promo" kind="ghost" style={{ marginBottom: 12 }} onPress={() => setDraft({ ...draft, promos: [...draft.promos, { id: 'p' + Date.now(), tag: 'NUEVA', title: 'Nueva promo', desc: 'Describe la oferta aquí.' }] })} />
            <Button label="Guardar promos" onPress={save} />
          </FadeIn>
        )}

        {tab === 'servicios' && (
          <FadeIn>
            {draft.services.map((sv, i) => (
              <Card key={sv.id}>
                <Field label="Servicio" value={sv.name} onChangeText={(v) => setDraft({ ...draft, services: draft.services.map((x, j) => (j === i ? { ...x, name: v } : x)) })} />
                <Field label="Precio" value={String(sv.price)} keyboardType="number-pad" onChangeText={(v) => setDraft({ ...draft, services: draft.services.map((x, j) => (j === i ? { ...x, price: Number(v) || 0 } : x)) })} />
                <Button label="Quitar" kind="danger" onPress={() => setDraft({ ...draft, services: draft.services.filter((_, j) => j !== i) })} />
              </Card>
            ))}
            <Button label="+ Agregar servicio" kind="ghost" style={{ marginBottom: 12 }} onPress={() => setDraft({ ...draft, services: [...draft.services, { id: 's' + Date.now(), name: 'Nuevo servicio', price: 20000 }] })} />
            <Button label="Guardar cambios" onPress={save} />
          </FadeIn>
        )}

        {tab === 'ajustes' && (
          <FadeIn>
            <Card>
              <Field label="Nombre del negocio" value={draft.shopName} onChangeText={(v) => setDraft({ ...draft, shopName: v })} />
              <Field label="Cortes pagados para que el siguiente sea gratis" value={String(draft.stampsNeeded)} onChangeText={(v) => setDraft({ ...draft, stampsNeeded: Math.max(1, Number(v) || 1) })} keyboardType="number-pad" />
            </Card>
            <Button label="Guardar cambios" onPress={save} />
          </FadeIn>
        )}
      </ScrollView>

      <NavBar
        items={NAV}
        active={tab}
        onChange={(next) => {
          setClient(null);
          setTab(next);
        }}
      />
    </View>
  );
}

/* ───────────── Piezas ───────────── */

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';

function Kpi({ icon, value, label, accent, small }: { icon: IconName; value: string; label: string; accent?: boolean; small?: boolean }) {
  return (
    <View style={[s.kpi, accent && { backgroundColor: colors.copper }]}>
      <MaterialCommunityIcons name={icon} size={18} color={accent ? '#fff' : colors.copper} />
      <Text style={[s.kpiValue, small && { fontSize: 16 }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={s.kpiLabel}>{label}</Text>
    </View>
  );
}

function Mini({ value, label, icon, accent }: { value: string; label: string; icon: IconName; accent?: boolean }) {
  return (
    <View style={[s.mini, accent && { backgroundColor: colors.copper }]}>
      <MaterialCommunityIcons name={icon} size={22} color={accent ? '#fff' : colors.copper} />
      <View style={{ marginLeft: 10 }}>
        <Text style={{ fontSize: 22, fontWeight: '900', color: accent ? '#fff' : colors.navy }}>{value}</Text>
        <Text style={{ fontSize: 11, color: accent ? '#fff' : colors.muted }}>{label}</Text>
      </View>
    </View>
  );
}

function ApptCard({ a, when, service, price, image, next, onDone, onCancel, onWhats }: {
  a: Appointment; when?: string; service: string; price: number; image?: ImageSourcePropType; next: boolean; onDone: () => void; onCancel: () => void; onWhats: () => void;
}) {
  const h = a.hour ?? 0;
  const done = a.status === 'done';
  const bar = done ? colors.success : colors.copper;
  const [clock, ampm] = [`${h > 12 ? h - 12 : h}:00`, h >= 12 ? 'p. m.' : 'a. m.'];
  // "Completar" solo se habilita cuando llega la hora del corte.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 20000);
    return () => clearInterval(t);
  }, []);
  const [y, mo, d] = a.date.split('-').map(Number);
  const canComplete = now.getTime() >= new Date(y, mo - 1, d, h, 0, 0).getTime();
  return (
    <View style={[s.appt, { borderLeftColor: bar }, next && s.apptNext, done && { opacity: 0.8 }]}>
      {next && (
        <View style={s.nextTag}>
          <Text style={{ color: '#fff', fontWeight: '900', fontSize: 10, letterSpacing: 1.5 }}>SIGUIENTE</Text>
        </View>
      )}
      {when ? <Text style={{ color: colors.danger, fontWeight: '900', marginBottom: 8 }}>{when}</Text> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={[s.timeBox, done && { backgroundColor: colors.success }]}>
          <Text style={s.timeBig}>{clock}</Text>
          <Text style={s.timeSmall}>{ampm}</Text>
        </View>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={{ fontSize: 18, fontWeight: '900', color: colors.navy }} numberOfLines={1}>{a.name}</Text>
          <Text style={{ color: colors.ink, fontWeight: '600', marginTop: 1 }} numberOfLines={1}>{service} · {money(price)}</Text>
          <Text style={{ color: colors.muted, fontSize: 12, marginTop: 1 }}>{showPhone(a.phone)}</Text>
        </View>
        {image ? <Image source={image} style={s.thumb} /> : null}
      </View>

      {done ? (
        <View style={s.donePill}>
          <MaterialCommunityIcons name="check-circle" size={16} color={colors.success} />
          <Text style={{ color: colors.success, fontWeight: '800', marginLeft: 6 }}>Atendida · sello sumado</Text>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', marginTop: 12 }}>
          <Pressable
            onPress={onDone}
            disabled={!canComplete}
            style={[s.act, { backgroundColor: canComplete ? colors.success : colors.sand, flex: 1.6 }]}
          >
            <MaterialCommunityIcons name={canComplete ? 'check-bold' : 'clock-outline'} size={18} color={canComplete ? '#fff' : colors.muted} />
            <Text style={[s.actText, !canComplete && { color: colors.muted }]}>
              {canComplete ? 'Completar' : `Disponible a las ${clock} ${ampm}`}
            </Text>
          </Pressable>
          <Pressable onPress={onWhats} style={[s.act, s.actOutline]}>
            <MaterialCommunityIcons name="whatsapp" size={20} color={colors.success} />
          </Pressable>
          <Pressable onPress={onCancel} style={[s.act, s.actOutline, { borderColor: colors.danger }]}>
            <MaterialCommunityIcons name="close" size={20} color={colors.danger} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingBottom: 16, borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  hTitle: { color: '#fff', fontSize: 26, fontWeight: '900' },
  hSub: { color: colors.sand, marginTop: 2, fontSize: 13 },
  hBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  kpi: { flex: 1, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: 10, marginRight: 8 },
  kpiValue: { color: '#fff', fontSize: 22, fontWeight: '900', marginTop: 2 },
  kpiLabel: { color: colors.sand, fontSize: 11 },
  dayPill: { width: 62, marginRight: 8, paddingVertical: 10, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.paper, borderWidth: 1.5, borderColor: colors.sand },
  dayPillOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  dayName: { color: colors.muted, fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  dayNum: { color: colors.navy, fontSize: 22, fontWeight: '900', marginVertical: 1 },
  badge: { minWidth: 22, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 6, paddingHorizontal: 6 },
  toggle: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: colors.sand, backgroundColor: colors.paper },
  empty: { alignItems: 'center', padding: 22, borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.sand, marginBottom: 10 },
  blocked: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#F7E4E1', borderWidth: 1, borderColor: '#E7B8B2', marginBottom: 8 },
  closedBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F7E4E1', borderWidth: 1, borderColor: '#E7B8B2', borderRadius: radius.md, padding: 14, marginBottom: 12 },
  openBtn: { backgroundColor: colors.success, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 14 },
  availBox: { backgroundColor: colors.paper, borderRadius: radius.md, padding: 14, marginBottom: 12, ...shadow },
  closeBtn: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: colors.danger, borderRadius: 12, paddingVertical: 6, paddingHorizontal: 10 },
  chip: { backgroundColor: colors.cream, borderRadius: 14, borderWidth: 1, borderColor: colors.sand, paddingVertical: 7, paddingHorizontal: 11, marginRight: 6, marginBottom: 6 },
  free: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 9, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.sand, marginBottom: 8 },
  appt: { backgroundColor: colors.paper, borderRadius: radius.md, padding: 14, marginBottom: 12, borderLeftWidth: 6, ...shadow },
  apptNext: { borderWidth: 2, borderColor: colors.copper, borderLeftWidth: 6 },
  nextTag: { position: 'absolute', top: -10, right: 14, backgroundColor: colors.copper, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  timeBox: { width: 66, paddingVertical: 8, borderRadius: radius.sm, backgroundColor: colors.navy, alignItems: 'center' },
  timeBig: { color: '#fff', fontSize: 20, fontWeight: '900' },
  timeSmall: { color: colors.sand, fontSize: 11, fontWeight: '700' },
  thumb: { width: 54, height: 54, borderRadius: 27, marginLeft: 8, backgroundColor: colors.sand },
  act: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: radius.sm, marginRight: 8, minWidth: 48 },
  actText: { color: '#fff', fontWeight: '800', marginLeft: 6 },
  actOutline: { borderWidth: 1.5, borderColor: colors.sand, backgroundColor: colors.paper, paddingHorizontal: 14 },
  donePill: { flexDirection: 'row', alignItems: 'center', marginTop: 12, paddingVertical: 8, paddingHorizontal: 12, borderRadius: radius.sm, backgroundColor: 'rgba(46,139,87,0.1)', alignSelf: 'flex-start' },
  mini: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.paper, borderRadius: radius.md, padding: 14, marginRight: 10, ...shadow },
  client: { backgroundColor: colors.paper, borderRadius: radius.md, padding: 14, marginBottom: 12, ...shadow },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.petrol, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.paper, borderRadius: radius.md, padding: 12, marginBottom: 8, ...shadow },
  news: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.success, borderRadius: radius.md, padding: 14, marginBottom: 12 },
  pushBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.paper, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.copper, padding: 14, marginBottom: 12 },
});

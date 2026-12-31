import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Alert } from '../alert';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStore } from '../store';
import { colors, radius, shadow } from '../theme';
import { Button, Field } from '../ui';
import { allHours, cleanPhone, dayNames, formatHour, money, monthNames, nextDays, prettyDate, serviceImage, slotState, toDateStr, waLink, Appointment, BUSINESS_WHATSAPP } from '../data';
import { scheduleReminder } from '../reminders';

const STEPS = ['Servicio', 'Día', 'Hora', 'Tus datos', 'Confirmar'];

function Step({ children }: { children: React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 340, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v]);
  return (
    <Animated.View style={{ opacity: v, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }] }}>
      {children}
    </Animated.View>
  );
}

export default function Book({ go, initialService }: { go: (t: string) => void; initialService?: string }) {
  const { config, me, setMe, api } = useStore();
  const insets = useSafeAreaInsets();
  const days = nextDays(14);
  const [step, setStep] = useState(0);
  const [serviceId, setServiceId] = useState(initialService && config.services.some((x) => x.id === initialService) ? initialService : '');
  const [date, setDate] = useState('');
  const [hour, setHour] = useState<number | null>(null);
  const [name, setName] = useState(me.name);
  const [phone, setPhone] = useState(me.phone);
  const [taken, setTaken] = useState<number[]>([]);
  const [blocks, setBlocks] = useState<{ date: string; hour: number }[]>([]);
  const blockedOf = (d: string) => blocks.filter((b) => b.date === d).map((b) => b.hour);
  const dayClosed = (d: string) => allHours.every((h) => blockedOf(d).includes(h));
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<Appointment | null>(null);

  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(progress, { toValue: (step + 1) / STEPS.length, duration: 350, useNativeDriver: false }).start();
  }, [step, progress]);

  useEffect(() => {
    api.blockedFrom(toDateStr(new Date())).then(setBlocks).catch(() => {});
  }, [api]);

  const loadSlots = async (d: string) => {
    setLoadingSlots(true);
    try {
      const [tk, bl] = await Promise.all([api.takenHours(d), api.blockedFrom(toDateStr(new Date()))]);
      setTaken(tk);
      setBlocks(bl);
    } catch {
      Alert.alert('Sin conexión', 'No pudimos revisar los turnos. Intenta de nuevo.');
    }
    setLoadingSlots(false);
  };

  useEffect(() => {
    if (step === 2 && date) loadSlots(date);
  }, [step, date]);

  const service = config.services.find((x) => x.id === serviceId);
  const phoneOk = cleanPhone(phone).length >= 10;
  const canNext = [!!serviceId, !!date, hour !== null, name.trim().length > 1 && phoneOk, true][step];

  const confirm = async () => {
    if (hour === null) return;
    setSaving(true);
    try {
      const res = await api.book({ name: name.trim(), phone: cleanPhone(phone), serviceId, date, hour });
      if (res === 'taken') {
        Alert.alert('Ese turno ya fue tomado', 'Alguien se te adelantó. Elige otra hora, por favor.');
        setHour(null);
        setStep(2);
        loadSlots(date);
      } else {
        setMe({ name: name.trim(), phone: cleanPhone(phone) });
        scheduleReminder(res, config.shopName);
        setDone(res);
      }
    } catch (e) {
      Alert.alert('No se pudo agendar', e instanceof Error ? e.message : 'Intenta de nuevo.');
    }
    setSaving(false);
  };

  const reset = () => {
    setDone(null);
    setStep(0);
    setServiceId('');
    setDate('');
    setHour(null);
  };

  if (done) return <Success appt={done} onNew={reset} go={go} />;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[s.head, { paddingTop: insets.top + 14 }]}>
        <Text style={s.headTitle}>Agenda tu cita</Text>
        <Text style={s.headSub}>
          Paso {step + 1} de {STEPS.length} · {STEPS[step]}
        </Text>
        <View style={s.barBg}>
          <Animated.View style={[s.barFill, { width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
        <Step key={step}>
          {step === 0 && (
            <>
              <Text style={s.q}>¿Qué te vas a hacer?</Text>
              {config.services.map((sv) => {
                const on = sv.id === serviceId;
                return (
                  <Pressable key={sv.id} onPress={() => setServiceId(sv.id)} style={[s.service, on && s.serviceOn]}>
                    {serviceImage(sv) ? <Image source={serviceImage(sv)} style={s.thumb} /> : <View style={[s.thumb, { backgroundColor: colors.sand }]} />}
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={s.svName}>{sv.name}</Text>
                      <Text style={s.svSub}>Dura 1 hora</Text>
                    </View>
                    <Text style={s.price}>{money(sv.price)}</Text>
                    {on && <MaterialCommunityIcons name="check-circle" size={24} color={colors.copper} style={{ marginLeft: 8 }} />}
                  </Pressable>
                );
              })}
            </>
          )}

          {step === 1 && (
            <>
              <Text style={s.q}>¿Qué día te queda bien?</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {days.map((d, i) => {
                  const ds = toDateStr(d);
                  const on = ds === date;
                  const closed = dayClosed(ds);
                  return (
                    <Pressable key={ds} disabled={closed} onPress={() => { setDate(ds); setHour(null); }} style={[s.day, on && s.dayOn, closed && { opacity: 0.45 }]}>
                      <Text style={[s.dayName, on && { color: colors.sand }]}>{i === 0 ? 'Hoy' : dayNames[d.getDay()]}</Text>
                      <Text style={[s.dayNum, on && { color: '#fff' }]}>{d.getDate()}</Text>
                      <Text style={[s.dayName, on && { color: colors.sand }]}>{closed ? 'Cerrado' : monthNames[d.getMonth()]}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          {step === 2 && (
            <>
              <Text style={s.q}>Elige tu turno · {prettyDate(date)}</Text>
              <Text style={s.hint}>De 2:00 p. m. a 9:00 p. m. Cada turno dura 1 hora.</Text>
              {loadingSlots ? (
                <View style={{ padding: 30 }}>
                  <ActivityIndicator color={colors.copper} />
                  <Text style={{ textAlign: 'center', color: colors.muted, marginTop: 8 }}>Revisando turnos…</Text>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                  {allHours.map((h) => {
                    const blk = blockedOf(date).includes(h);
                    const st = blk ? ('blocked' as const) : slotState(date, h, taken);
                    const on = hour === h;
                    return (
                      <Pressable key={h} disabled={st !== 'free'} onPress={() => setHour(h)} style={[s.slot, on && s.slotOn, st !== 'free' && s.slotOff]}>
                        <Text style={[s.slotText, on && { color: '#fff' }, st !== 'free' && { textDecorationLine: 'line-through' }]}>{formatHour(h)}</Text>
                        {st === 'taken' && <Text style={s.slotNote}>Ocupado</Text>}
                        {st === 'blocked' && <Text style={s.slotNote}>No disponible</Text>}
                      </Pressable>
                    );
                  })}
                </View>
              )}
              {!loadingSlots && allHours.every((h) => blockedOf(date).includes(h) || slotState(date, h, taken) !== 'free') && (
                <Text style={{ color: colors.danger, marginTop: 8, fontWeight: '600' }}>No quedan turnos este día. Elige otro día.</Text>
              )}
            </>
          )}

          {step === 3 && (
            <>
              <Text style={s.q}>¿A nombre de quién?</Text>
              <Text style={s.hint}>Sin registro ni contraseña. Tu WhatsApp es solo para avisarte de tu cita y llevar tus sellos.</Text>
              <View style={s.card}>
                <Field label="Tu nombre" value={name} onChangeText={setName} placeholder="Ej: Carlos" autoCapitalize="words" />
                <Field label="Tu WhatsApp" value={phone} onChangeText={setPhone} placeholder="300 123 4567" keyboardType="phone-pad" />
              </View>
            </>
          )}

          {step === 4 && (
            <>
              <Text style={s.q}>Revisa y confirma</Text>
              <View style={s.card}>
                <Row icon="content-cut" k="Servicio" v={`${service?.name}  ·  ${service ? money(service.price) : ''}`} />
                <Row icon="calendar" k="Día" v={prettyDate(date)} />
                <Row icon="clock-outline" k="Hora" v={hour !== null ? formatHour(hour) : ''} />
                <Row icon="account" k="Nombre" v={name.trim()} />
                <Row icon="whatsapp" k="WhatsApp" v={`+${cleanPhone(phone)}`} last />
              </View>
              <Text style={s.hint}>Te avisaremos 1 hora antes de tu cita.</Text>
            </>
          )}
        </Step>
      </ScrollView>

      <View style={s.footer}>
        {step > 0 && <Button label="Atrás" kind="ghost" onPress={() => setStep(step - 1)} style={{ flex: 1, marginRight: 10 }} />}
        {step < STEPS.length - 1 ? (
          <Button label="Siguiente" onPress={() => setStep(step + 1)} disabled={!canNext} style={{ flex: 2 }} />
        ) : (
          <Button label={saving ? 'Agendando…' : 'Confirmar cita'} onPress={confirm} disabled={saving} style={{ flex: 2 }} />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

function Row({ icon, k, v, last }: { icon: React.ComponentProps<typeof MaterialCommunityIcons>['name']; k: string; v: string; last?: boolean }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10 }, !last && { borderBottomWidth: 1, borderBottomColor: colors.sand }]}>
      <MaterialCommunityIcons name={icon} size={20} color={colors.copper} />
      <Text style={{ color: colors.muted, marginLeft: 10, width: 80 }}>{k}</Text>
      <Text style={{ color: colors.navy, fontWeight: '700', flex: 1 }}>{v}</Text>
    </View>
  );
}

function Success({ appt, onNew, go }: { appt: Appointment; onNew: () => void; go: (t: string) => void }) {
  const { config } = useStore();
  const sv = config.services.find((x) => x.id === appt.serviceId);
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 60, useNativeDriver: true }).start();
  }, [pop]);
  const msg = `👋 Hola ${config.shopName}, soy ${appt.name}.\n✂️ Agendé ${sv?.name}\n📅 ${prettyDate(appt.date)}\n⏰ ${formatHour(appt.hour ?? 0)}\n💈 ¡Nos vemos!`;
  return (
    <View style={{ flex: 1, padding: 24, justifyContent: 'center', alignItems: 'center' }}>
      <Animated.View style={{ transform: [{ scale: pop }], opacity: pop }}>
        <View style={{ width: 110, height: 110, borderRadius: 55, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center' }}>
          <MaterialCommunityIcons name="check" size={64} color="#fff" />
        </View>
      </Animated.View>
      <Text style={{ fontSize: 26, fontWeight: '900', color: colors.navy, marginTop: 22 }}>¡Cita confirmada!</Text>
      <Text style={{ color: colors.muted, marginTop: 6, textAlign: 'center' }}>
        {sv?.name} · {prettyDate(appt.date)} · {formatHour(appt.hour ?? 0)}
      </Text>
      <Text style={{ color: colors.muted, marginTop: 2 }}>Te avisamos 1 hora antes.</Text>
      <View style={{ alignSelf: 'stretch', marginTop: 30 }}>
        <Button label="Avisar por WhatsApp" kind="success" onPress={() => Linking.openURL(waLink(BUSINESS_WHATSAPP, msg))} style={{ marginBottom: 10 }} />
        <Button label="Ver mis citas" kind="ghost" onPress={() => go('mine')} style={{ marginBottom: 10 }} />
        <Button label="Agendar otra" kind="ghost" onPress={onNew} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  head: { paddingHorizontal: 16, paddingBottom: 12, backgroundColor: colors.paper, ...shadow },
  headTitle: { fontSize: 24, fontWeight: '900', color: colors.navy },
  headSub: { color: colors.muted, marginTop: 2, marginBottom: 10 },
  barBg: { height: 6, backgroundColor: colors.sand, borderRadius: 3, overflow: 'hidden' },
  barFill: { height: 6, backgroundColor: colors.copper, borderRadius: 3 },
  q: { fontSize: 20, fontWeight: '900', color: colors.navy, marginBottom: 6 },
  hint: { color: colors.muted, marginBottom: 14 },
  card: { backgroundColor: colors.paper, borderRadius: radius.md, padding: 16, marginBottom: 12, ...shadow },
  service: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.paper, borderRadius: radius.md, padding: 10, marginTop: 10, borderWidth: 2, borderColor: 'transparent', ...shadow },
  serviceOn: { borderColor: colors.copper },
  thumb: { width: 64, height: 64, borderRadius: radius.sm },
  svName: { fontSize: 16, fontWeight: '800', color: colors.navy },
  svSub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  price: { fontWeight: '900', color: colors.copperDark, fontSize: 16 },
  day: { width: '22.5%', marginRight: '2%', marginBottom: 10, paddingVertical: 12, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.paper, borderWidth: 1.5, borderColor: colors.sand },
  dayOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  dayName: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  dayNum: { color: colors.navy, fontSize: 22, fontWeight: '900' },
  slot: { width: '31%', marginRight: '2%', marginBottom: 10, paddingVertical: 14, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.paper, borderWidth: 1.5, borderColor: colors.copper },
  slotOn: { backgroundColor: colors.copper },
  slotOff: { borderColor: colors.sand, backgroundColor: colors.sand, opacity: 0.6 },
  slotText: { color: colors.navy, fontWeight: '800', fontSize: 13 },
  slotNote: { fontSize: 10, color: colors.danger, marginTop: 2 },
  footer: { flexDirection: 'row', padding: 14, backgroundColor: colors.paper, borderTopWidth: 1, borderTopColor: colors.sand },
});

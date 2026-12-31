import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Alert } from '../alert';
import { useStore } from '../store';
import { colors } from '../theme';
import { Appointment, cleanPhone, formatHour, money, prettyDate, waLink, BUSINESS_WHATSAPP } from '../data';
import { Button, Card, FadeIn, Field, Sub, Title } from '../ui';

export default function Mine({ go }: { go: (t: string) => void }) {
  const { config, me, setMe, api } = useStore();
  const insets = useSafeAreaInsets();
  const [phone, setPhone] = useState(me.phone);
  const [list, setList] = useState<Appointment[] | null>(null);
  const [loading, setLoading] = useState(false);

  const search = async (p: string) => {
    const key = cleanPhone(p);
    if (key.length < 10) return Alert.alert('Revisa el número', 'Escribe el WhatsApp con el que agendaste.');
    setLoading(true);
    try {
      setList(await api.mine(key));
      setMe({ ...me, phone: key });
    } catch {
      Alert.alert('Sin conexión', 'No pudimos buscar tus citas. Intenta de nuevo.');
    }
    setLoading(false);
  };

  useEffect(() => {
    if (me.phone) search(me.phone);
  }, []);

  const statusLabel = { pending: 'Pendiente', done: 'Atendida', cancelled: 'Cancelada' } as const;
  const statusColor = { pending: colors.copperDark, done: colors.success, cancelled: colors.danger } as const;
  const shown = (list || []).filter((a) => a.hour !== null);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
      <Title>Mis citas</Title>
      <Sub>No necesitas cuenta: busca con el WhatsApp con el que agendaste, desde cualquier teléfono.</Sub>

      <Card>
        <Field label="Tu WhatsApp" value={phone} onChangeText={setPhone} placeholder="300 123 4567" keyboardType="phone-pad" />
        <Button label={loading ? 'Buscando…' : 'Ver mis citas'} onPress={() => search(phone)} disabled={loading} />
      </Card>

      {loading && <ActivityIndicator color={colors.copper} style={{ marginVertical: 20 }} />}

      {list && shown.length === 0 && !loading && (
        <Card>
          <Text style={{ color: colors.muted, marginBottom: 12 }}>No encontramos citas con ese número.</Text>
          <Button label="Agendar ahora" onPress={() => go('book')} />
        </Card>
      )}

      {shown.map((a, i) => {
        const sv = config.services.find((x) => x.id === a.serviceId);
        return (
          <FadeIn key={a.id} delay={i * 80}>
            <Card>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 17, fontWeight: '800', color: colors.navy }}>
                  {prettyDate(a.date)} · {formatHour(a.hour ?? 0)}
                </Text>
                <Text style={{ fontWeight: '700', color: statusColor[a.status] }}>{statusLabel[a.status]}</Text>
              </View>
              <Text style={{ color: colors.muted, marginTop: 4 }}>
                {sv?.name} {sv ? '· ' + money(sv.price) : ''}
              </Text>
              {a.status === 'pending' && (
                <View style={{ flexDirection: 'row', marginTop: 12 }}>
                  <Button
                    label="Cancelar"
                    kind="ghost"
                    style={{ flex: 1, marginRight: 8 }}
                    onPress={() =>
                      Alert.alert('¿Cancelar la cita?', 'El turno quedará libre para otra persona.', [
                        { text: 'No' },
                        {
                          text: 'Sí, cancelar',
                          style: 'destructive',
                          onPress: async () => {
                            await api.cancelMine(a.id, a.phone);
                            search(a.phone);
                          },
                        },
                      ])
                    }
                  />
                  <Button
                    label="WhatsApp"
                    kind="success"
                    style={{ flex: 1 }}
                    onPress={() => Linking.openURL(waLink(BUSINESS_WHATSAPP, `👋 Hola, soy ${a.name}. Tengo una consulta sobre mi cita 💈\n📅 ${prettyDate(a.date)}\n⏰ ${formatHour(a.hour ?? 0)}`))}
                  />
                </View>
              )}
            </Card>
          </FadeIn>
        );
      })}
    </ScrollView>
  );
}

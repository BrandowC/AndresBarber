import React, { useEffect, useState } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useStore } from '../store';
import { colors, radius } from '../theme';
import { Button, Card, FadeIn, Field, Sub, Title } from '../ui';
import { cleanPhone, stampInfo, waLink, BUSINESS_WHATSAPP, showPhone } from '../data';

export default function Promos() {
  const { config, me, api } = useStore();
  const insets = useSafeAreaInsets();
  const [phone, setPhone] = useState(me.phone);
  const [visits, setVisits] = useState(0);
  const n = config.stampsNeeded;
  const key = cleanPhone(phone);
  const valid = key.length >= 10;
  const { inCycle, free, missing } = stampInfo(visits, n);

  useEffect(() => {
    let live = true;
    if (valid) api.visits(key).then((v) => live && setVisits(v)).catch(() => {});
    else setVisits(0);
    return () => {
      live = false;
    };
  }, [key, valid]);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
      <Title>Promos</Title>
      <Sub>Sin cuentas ni registros: tu número de WhatsApp es tu tarjeta.</Sub>

      <FadeIn>
        <LinearGradient colors={[colors.navyDeep, colors.petrol]} style={{ borderRadius: radius.md, padding: 18, marginBottom: 14 }}>
          <Text style={{ color: colors.copper, fontWeight: '800', letterSpacing: 2, fontSize: 12 }}>TARJETA DE SELLOS</Text>
          <Text style={{ color: '#fff', fontSize: 18, fontWeight: '800', marginTop: 4 }}>{n} cortes y el siguiente va por la casa</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 14 }}>
            {Array.from({ length: n + 1 }, (_, i) => {
              const isGift = i === n;
              const on = i < inCycle || (isGift && free);
              return (
                <View key={i} style={{ width: 46, height: 46, borderRadius: 23, marginRight: 10, marginBottom: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.copper, backgroundColor: on ? colors.copper : 'transparent' }}>
                  <MaterialCommunityIcons name={isGift ? 'gift' : 'content-cut'} size={22} color={on ? '#fff' : colors.copper} />
                </View>
              );
            })}
          </View>
          <Text style={{ color: colors.sand }}>
            {!valid ? 'Escribe tu WhatsApp para ver tus sellos.' : free ? '¡Tu próximo corte es GRATIS!' : `Llevas ${inCycle} de ${n}. Te faltan ${missing} para el corte gratis.`}
          </Text>
        </LinearGradient>
      </FadeIn>

      <Card>
        <Field label="Tu WhatsApp" value={phone} onChangeText={setPhone} placeholder="300 123 4567" keyboardType="phone-pad" />
        {free && valid && (
          <Button
            label="Pedir mi corte gratis por WhatsApp"
            kind="success"
            onPress={() => Linking.openURL(waLink(BUSINESS_WHATSAPP, `🎉 Hola ${config.shopName}, completé mis ${n} cortes ✂️ y quiero usar mi corte gratis 🎁\n📱 Mi número: ${showPhone(key)}`))}
          />
        )}
        <Text style={{ color: colors.muted, fontSize: 12, marginTop: free ? 10 : 0 }}>
          El barbero marca cada corte y el sello se suma solo. No hay que descargar ni crear nada.
        </Text>
      </Card>

      <Text style={{ fontSize: 20, fontWeight: '900', color: colors.navy, marginVertical: 10 }}>Ofertas activas</Text>
      {config.promos.map((p, i) => (
        <FadeIn key={p.id} delay={i * 120}>
          <Card>
            <Text style={{ color: colors.copperDark, fontWeight: '800', fontSize: 12, letterSpacing: 2 }}>{p.tag}</Text>
            <Text style={{ fontSize: 17, fontWeight: '800', color: colors.navy, marginTop: 2 }}>{p.title}</Text>
            <Text style={{ color: colors.muted, marginTop: 4, marginBottom: 12 }}>{p.desc}</Text>
            <Button
              label="La quiero"
              kind="ghost"
              style={{ alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 18 }}
              onPress={() => Linking.openURL(waLink(BUSINESS_WHATSAPP, `🔥 Hola ${config.shopName}, quiero la promo "${p.title}" 💈✂️`))}
            />
          </Card>
        </FadeIn>
      ))}
    </ScrollView>
  );
}

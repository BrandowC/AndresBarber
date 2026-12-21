import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStore } from '../store';
import { colors, radius, shadow } from '../theme';
import { FadeIn } from '../ui';
import { formatHour, GALLERY, HERO_PHOTO, LAST_HOUR, money, OPEN_HOUR, serviceImage } from '../data';

const ITEM_W = 150;
const ITEM_H = 190;
const GAP = 10;
const STEP = ITEM_W + GAP;

/** Cinta de fotos que se mueve sola. No se desliza con el dedo: se toca una foto para verla grande. */
function Marquee({ paused, onOpen }: { paused: boolean; onOpen: (i: number) => void }) {
  const total = GALLERY.length * STEP;
  const x = useRef(new Animated.Value(0)).current;
  const cur = useRef(0);

  useEffect(() => {
    if (paused) return;
    let alive = true;
    const run = () => {
      const remaining = total + cur.current; // cur va de 0 a -total
      Animated.timing(x, { toValue: -total, duration: (remaining / 40) * 1000, easing: Easing.linear, useNativeDriver: true }).start(({ finished }) => {
        if (finished && alive) {
          x.setValue(0);
          cur.current = 0;
          run();
        }
      });
    };
    run();
    return () => {
      alive = false;
      x.stopAnimation((v) => {
        cur.current = v;
      });
    };
  }, [paused, total, x]);

  return (
    <View style={{ height: ITEM_H, overflow: 'hidden' }}>
      <Animated.View style={{ flexDirection: 'row', width: total * 2, marginLeft: 16, transform: [{ translateX: x }] }}>
        {[...GALLERY, ...GALLERY].map((g, i) => (
          <Pressable key={i} onPress={() => onOpen(i % GALLERY.length)} style={{ marginRight: GAP }}>
            <Image source={g.thumb} style={{ width: ITEM_W, height: ITEM_H, borderRadius: radius.md, backgroundColor: colors.sand }} />
          </Pressable>
        ))}
      </Animated.View>
    </View>
  );
}

export default function Home({ go, onBack }: { go: (t: string, service?: string) => void; onBack: () => void }) {
  const { config } = useStore();
  const [open, setOpen] = useState<number | null>(null);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 28 }} showsVerticalScrollIndicator={false}>
        <View style={s.hero}>
          <View style={[StyleSheet.absoluteFill, s.heroImg, { overflow: 'hidden' }]}>
            <Image source={HERO_PHOTO} resizeMode="cover" style={{ width: '100%', height: '100%' }} />
          </View>
          <LinearGradient colors={['rgba(15,36,56,0.15)', 'rgba(15,36,56,0.35)', 'rgba(15,36,56,0.92)']} locations={[0, 0.5, 1]} style={[StyleSheet.absoluteFill, s.heroImg]} />
          <FadeIn delay={100}>
            <Text style={s.name}>{config.shopName}</Text>
            <Text style={s.tag}>{config.tagline}</Text>
          </FadeIn>
        </View>

        <View style={{ padding: 16 }}>
          <FadeIn delay={200}>
            <View style={s.hours}>
              <View style={s.hoursIcon}>
                <MaterialCommunityIcons name="clock-outline" size={26} color={colors.copper} />
              </View>
              <View style={{ marginLeft: 14, flex: 1 }}>
                <Text style={s.hoursTitle}>Horario de atención</Text>
                <Text style={s.hoursText}>
                  Todos los días · {formatHour(OPEN_HOUR)} a {formatHour(LAST_HOUR)}
                </Text>
              </View>
            </View>
          </FadeIn>

          <Text style={s.section}>Nuestro trabajo</Text>
        </View>

        <Marquee paused={open !== null} onOpen={setOpen} />

        <View style={{ padding: 16 }}>
          <Text style={s.section}>Servicios</Text>
          {config.services.map((sv, i) => (
            <FadeIn key={sv.id} delay={i * 90}>
              <Pressable onPress={() => go('book', sv.id)} style={s.service}>
                {serviceImage(sv) ? <Image source={serviceImage(sv)} style={s.thumb} /> : <View style={[s.thumb, { backgroundColor: colors.sand }]} />}
                <View style={{ flex: 1, marginLeft: 14 }}>
                  <Text style={s.svName}>{sv.name}</Text>
                  <Text style={s.svSub}>1 hora · Toca para agendar</Text>
                </View>
                <Text style={s.price}>{money(sv.price)}</Text>
              </Pressable>
            </FadeIn>
          ))}

          <Pressable onPress={() => go('promos')}>
            <LinearGradient colors={[colors.copper, colors.copperDark]} style={s.promoBanner}>
              <MaterialCommunityIcons name="tag-heart" size={30} color="#fff" />
              <View style={{ marginLeft: 14, flex: 1 }}>
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>Promos y tarjeta de sellos</Text>
                <Text style={{ color: '#fff', marginTop: 2 }}>Sin registrarte: a los {config.stampsNeeded} cortes, el siguiente es gratis.</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={26} color="#fff" />
            </LinearGradient>
          </Pressable>
        </View>
      </ScrollView>

      {/* Volver a la bienvenida */}
      <Pressable onPress={onBack} hitSlop={10} style={s.back}>
        <MaterialCommunityIcons name="chevron-left" size={28} color="#fff" />
      </Pressable>

      {/* Foto en grande, con X para cerrar */}
      <Modal visible={open !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setOpen(null)}>
        <Pressable style={s.modal} onPress={() => setOpen(null)}>
          {open !== null && <Image source={GALLERY[open].full} style={{ width: '100%', height: '78%' }} resizeMode="contain" />}
          <Pressable onPress={() => setOpen(null)} hitSlop={12} style={s.close}>
            <MaterialCommunityIcons name="close" size={26} color="#fff" />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  hero: { overflow: 'hidden', minHeight: 270, paddingTop: 110, paddingBottom: 34, paddingHorizontal: 22, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: colors.navy, borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  heroImg: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  name: { color: '#fff', fontSize: 32, fontWeight: '900', textAlign: 'center' },
  tag: { color: colors.sand, marginTop: 6, textAlign: 'center' },
  back: { position: 'absolute', top: 52, left: 16, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(15,36,56,0.55)', alignItems: 'center', justifyContent: 'center' },
  hours: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.paper, borderRadius: radius.md, padding: 16, ...shadow },
  hoursIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  hoursTitle: { fontSize: 13, color: colors.muted, fontWeight: '700' },
  hoursText: { fontSize: 17, fontWeight: '900', color: colors.navy, marginTop: 2 },
  section: { fontSize: 20, fontWeight: '900', color: colors.navy, marginTop: 18, marginBottom: 10 },
  service: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.paper, borderRadius: radius.md, padding: 10, marginBottom: 12, ...shadow },
  thumb: { width: 62, height: 62, borderRadius: radius.sm },
  svName: { fontSize: 16, fontWeight: '800', color: colors.navy },
  svSub: { color: colors.muted, marginTop: 2, fontSize: 12 },
  price: { fontWeight: '900', color: colors.copperDark, fontSize: 16, marginRight: 6 },
  promoBanner: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: radius.md, marginTop: 6 },
  modal: { flex: 1, backgroundColor: 'rgba(8,18,30,0.96)', justifyContent: 'center' },
  close: { position: 'absolute', top: 56, right: 20, width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
});

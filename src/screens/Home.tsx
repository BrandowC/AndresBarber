import React, { useEffect, useRef, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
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

/** Cinta de fotos: avanza sola y se puede deslizar con el dedo hacia cualquier lado. */
function Marquee({ paused, onOpen }: { paused: boolean; onOpen: (i: number) => void }) {
  const total = GALLERY.length * STEP;
  const ref = useRef<ScrollViewInstance>(null);
  const pos = useRef(total); // empieza en la copia del medio para poder deslizar hacia ambos lados
  const hold = useRef(0); // no avanza sola hasta esta hora (mientras la persona desliza)
  const wait = () => {
    hold.current = Date.now() + 2500;
  };

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      if (Date.now() < hold.current) return;
      let next = pos.current + 1.2;
      if (next >= total * 2 || next < total / 2) next = total + (((next % total) + total) % total);
      pos.current = next;
      ref.current?.scrollTo({ x: next, animated: false });
    }, 30);
    return () => clearInterval(timer);
  }, [paused, total]);

  return (
    <ScrollView
      ref={ref}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ height: ITEM_H, flexGrow: 0 }}
      contentOffset={{ x: total, y: 0 }}
      onLayout={() => ref.current?.scrollTo({ x: pos.current, animated: false })}
      onTouchStart={wait}
      onTouchMove={wait}
      onTouchEnd={wait}
      onScroll={(e) => {
        // Si el movimiento lo hizo la persona (no el avance solo), se recuerda dónde quedó.
        const x = e.nativeEvent.contentOffset.x;
        if (Math.abs(x - pos.current) > 4) {
          pos.current = x;
          wait();
        }
      }}
      scrollEventThrottle={16}
    >
      {[...GALLERY, ...GALLERY, ...GALLERY].map((g, i) => (
        <Pressable key={i} onPress={() => onOpen(i % GALLERY.length)} style={{ marginRight: GAP }}>
          <Image source={g.thumb} style={{ width: ITEM_W, height: ITEM_H, borderRadius: radius.md, backgroundColor: colors.sand }} />
        </Pressable>
      ))}
    </ScrollView>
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
            {/* Tocar el título devuelve a la bienvenida */}
            <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Volver a la bienvenida">
              <Text style={s.name}>{config.shopName}</Text>
            </Pressable>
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

import React from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, shadow } from './theme';

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'ghost' | 'danger' | 'success';
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const bg = { primary: colors.copper, ghost: 'transparent', danger: colors.danger, success: colors.success }[kind];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.85 : 1 },
        kind === 'ghost' && { borderWidth: 1.5, borderColor: colors.navy },
        style,
      ]}
    >
      <Text style={[s.btnText, kind === 'ghost' && { color: colors.navy }]}>{label}</Text>
    </Pressable>
  );
}

export function Field(props: TextInputProps & { label: string }) {
  const { label, ...rest } = props;
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.muted} {...rest} style={[s.input, rest.style]} />
    </View>
  );
}

export function Chip({ label, active, onPress, disabled }: { label: string; active?: boolean; onPress?: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[s.chip, active && { backgroundColor: colors.navy, borderColor: colors.navy }, disabled && { opacity: 0.35 }]}
    >
      <Text style={[s.chipText, active && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

/** Aparece desde abajo con desvanecido; `delay` escalona las listas. */
export function FadeIn({ children, delay = 0, style }: { children: React.ReactNode; delay?: number; style?: ViewStyle }) {
  const v = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 450, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v, delay]);
  return (
    <Animated.View
      style={[{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [22, 0] }) }] }, style]}
    >
      {children}
    </Animated.View>
  );
}

export const Title =({ children }: { children: React.ReactNode }) => <Text style={s.title}>{children}</Text>;
export const Sub = ({ children }: { children: React.ReactNode }) => <Text style={s.sub}>{children}</Text>;

const s = StyleSheet.create({
  card: { backgroundColor: colors.paper, borderRadius: radius.md, padding: 16, marginBottom: 14, ...shadow },
  btn: { paddingVertical: 14, paddingHorizontal: 20, borderRadius: radius.md, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 16, letterSpacing: 0.3 },
  label: { color: colors.navy, fontWeight: '600', marginBottom: 6, fontSize: 13 },
  input: {
    backgroundColor: colors.cream,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.ink,
    borderWidth: 1,
    borderColor: colors.sand,
  },
  chip: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.sand,
    backgroundColor: colors.paper,
    marginRight: 8,
    marginBottom: 8,
  },
  chipText: { color: colors.navy, fontWeight: '600' },
  title: { fontSize: 24, fontWeight: '800', color: colors.navy, marginBottom: 4 },
  sub: { color: colors.muted, marginBottom: 16 },
});

type NavIcon = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

const T = 26; // alto del círculo que sobresale
const H = 56; // alto de la barra
const CIRCLE = 48;

/** Barra con muesca curva: la pestaña activa sube en un círculo cobre que se desliza. */
export function FloatingNav<T2 extends string>({ items, active, onChange, bottom }: {
  items: readonly { id: T2; label: string; icon: NavIcon }[];
  active: T2;
  onChange: (id: T2) => void;
  bottom: number;
}) {
  const [W, setW] = React.useState(0);
  const n = items.length;
  const idx = Math.max(0, items.findIndex((x) => x.id === active));
  const PAD = 18;
  const iw = (W - PAD * 2) / n;
  const target = PAD + (idx + 0.5) * iw;
  const cxAnim = React.useRef(new Animated.Value(target)).current;
  const [cx, setCx] = React.useState(target);

  React.useEffect(() => {
    const id = cxAnim.addListener(({ value }) => setCx(value));
    return () => cxAnim.removeListener(id);
  }, [cxAnim]);
  React.useEffect(() => {
    if (!W) return;
    Animated.spring(cxAnim, { toValue: target, useNativeDriver: false, friction: 9, tension: 90 }).start();
  }, [target, W, cxAnim]);

  const r = 18;
  const hw = 36; // medio ancho de la muesca
  const dep = 30; // profundidad de la muesca
  const c = Math.min(Math.max(cx, hw + 4), W - hw - 4);
  const d = W
    ? `M0,${T + r} Q0,${T} ${r},${T} L${c - hw},${T} C${c - hw + 16},${T} ${c - 22},${T + dep} ${c},${T + dep} C${c + 22},${T + dep} ${c + hw - 16},${T} ${c + hw},${T} L${W - r},${T} Q${W},${T} ${W},${T + r} L${W},${T + H - r} Q${W},${T + H} ${W - r},${T + H} L${r},${T + H} Q0,${T + H} 0,${T + H - r} Z`
    : '';

  return (
    <View style={{ paddingHorizontal: 14, paddingBottom: bottom }}>
      <View style={{ height: T + H }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {W > 0 && (
          <>
            <View style={nv.shadow}>
              <Svg width={W} height={T + H}>
                <Defs>
                  <SvgGradient id="navg" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor="#2A5478" />
                    <Stop offset="1" stopColor="#14304B" />
                  </SvgGradient>
                </Defs>
                <Path d={d} fill="url(#navg)" stroke="rgba(255,255,255,0.18)" strokeWidth={1} />
              </Svg>
            </View>
            <View style={[nv.circle, { left: c - CIRCLE / 2 }]}>
              <MaterialCommunityIcons name={items[idx].icon} size={24} color="#fff" />
            </View>
            {items.map((t, i) => {
              const on = i === idx;
              return (
                <Pressable key={t.id} onPress={() => onChange(t.id)} style={[nv.item, { left: PAD + i * iw, width: iw }]}>
                  {!on && <MaterialCommunityIcons name={t.icon} size={21} color="#A9C0D6" />}
                  <Text style={[nv.label, on && { color: colors.copper, marginTop: 22 }]} numberOfLines={1}>{t.label}</Text>
                </Pressable>
              );
            })}
          </>
        )}
      </View>
    </View>
  );
}

const nv = StyleSheet.create({
  shadow: {
    position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
    shadowColor: '#0F2438',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 14,
  },
  circle: {
    position: 'absolute',
    top: T - CIRCLE / 2 + 1,
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    backgroundColor: colors.copper,
    borderWidth: 3,
    borderColor: '#F6EFE4',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 16,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  item: { position: 'absolute', top: T, height: H, alignItems: 'center', justifyContent: 'center' },
  label: { color: '#9DB4CB', fontSize: 11, fontWeight: '700', marginTop: 3 },
});

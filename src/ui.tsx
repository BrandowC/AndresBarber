import React from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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

/** Menú compacto y flotante: la pestaña activa se rellena de azul con el icono cobre. */
export function NavBar<T2 extends string>({ items, active, onChange }: {
  items: readonly { id: T2; label: string; icon: NavIcon }[];
  active: T2;
  onChange: (id: T2) => void;
}) {
  const insets = useSafeAreaInsets();
  // Con barra de gestos (iPhone instalado) se aprovecha parte del margen para que no quede tan alto.
  const bottom = Math.max(insets.bottom - 14, 10);
  return (
    <View style={[nv.wrap, { paddingBottom: bottom }]}>
      <View style={nv.dock}>
        {items.map((t) => {
          const on = t.id === active;
          return (
            <Pressable
              key={t.id}
              onPress={() => onChange(t.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={({ pressed }) => [nv.item, on && nv.itemOn, pressed && { opacity: 0.7 }]}
            >
              <MaterialCommunityIcons name={t.icon} size={20} color={on ? colors.copper : colors.muted} />
              <Text style={[nv.label, on && nv.labelOn]} numberOfLines={1}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const nv = StyleSheet.create({
  wrap: { backgroundColor: colors.cream, paddingHorizontal: 16, paddingTop: 6 },
  dock: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    padding: 5,
    borderRadius: 22,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.sand,
    ...shadow,
  },
  item: { flex: 1, height: 44, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  itemOn: { backgroundColor: colors.navy },
  label: { color: colors.muted, fontSize: 10, fontWeight: '700', marginTop: 1 },
  labelOn: { color: '#fff' },
});

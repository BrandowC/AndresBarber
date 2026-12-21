import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useVideoPlayer, VideoView } from 'expo-video';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStore } from '../store';
import { colors, radius } from '../theme';
import { WELCOME_VIDEO } from '../data';

export default function Welcome({ onEnter, onAdmin }: { onEnter: () => void; onAdmin: () => void }) {
  const { config } = useStore();
  const taps = useRef({ n: 0, t: 0 });
  const tapTitle = () => {
    const now = Date.now();
    taps.current.n = now - taps.current.t < 1500 ? taps.current.n + 1 : 1;
    taps.current.t = now;
    if (taps.current.n >= 5) {
      taps.current.n = 0;
      onAdmin();
    }
  };
  const player = useVideoPlayer(WELCOME_VIDEO, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });

  const videoIn = useRef(new Animated.Value(0)).current;
  const title = useRef(new Animated.Value(0)).current;
  const sub = useRef(new Animated.Value(0)).current;
  const btn = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const t = (v: Animated.Value, delay: number) =>
      Animated.timing(v, { toValue: 1, duration: 700, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    Animated.parallel([t(title, 300), t(sub, 700), t(btn, 1100)]).start();
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1100, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1100, useNativeDriver: true }),
      ])
    ).start();
  }, [title, sub, btn, pulse]);

  const rise = (v: Animated.Value) => ({
    opacity: v,
    transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }],
  });

  return (
    <View style={s.root}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: videoIn }]}>
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          nativeControls={false}
          onFirstFrameRender={() => Animated.timing(videoIn, { toValue: 1, duration: 700, useNativeDriver: true }).start()}
        />
      </Animated.View>
      <LinearGradient
        colors={['rgba(15,36,56,0.55)', 'rgba(15,36,56,0.35)', 'rgba(15,36,56,0.92)']}
        style={StyleSheet.absoluteFill}
      />
      <View style={s.content}>
        <Animated.Text style={[s.kicker, rise(title)]}>BIENVENIDO A</Animated.Text>
        {/* 5 toques seguidos en el título abren el panel del barbero */}
        <Pressable onPress={tapTitle}>
          <Animated.Text style={[s.name, rise(title)]}>{config.shopName}</Animated.Text>
        </Pressable>
        <Animated.Text style={[s.tag, rise(sub)]}>{config.tagline}</Animated.Text>

        <Animated.View style={[{ alignSelf: 'stretch', marginTop: 34 }, rise(btn)]}>
          <Animated.View style={{ transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] }) }] }}>
            <Pressable onPress={onEnter} style={({ pressed }) => [s.btn, pressed && { opacity: 0.85 }]}>
              <Text style={s.btnText}>Ingresar</Text>
              <MaterialCommunityIcons name="arrow-right" size={22} color="#fff" />
            </Pressable>
          </Animated.View>
        </Animated.View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navyDeep },
  content: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 26, paddingBottom: 64 },
  logo: { marginBottom: 22 },
  kicker: { color: colors.copper, letterSpacing: 5, fontWeight: '700', fontSize: 13 },
  name: { color: '#fff', fontSize: 38, fontWeight: '900', textAlign: 'center', marginTop: 6, lineHeight: 44 },
  tag: { color: colors.sand, textAlign: 'center', marginTop: 10, fontSize: 15 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: colors.copper,
    borderRadius: radius.lg,
    paddingVertical: 17,
  },
  btnText: { color: '#fff', fontSize: 18, fontWeight: '800', letterSpacing: 0.5 },
});

import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { StoreProvider, useStore } from './src/store';
import { colors } from './src/theme';
import Welcome from './src/screens/Welcome';
import Home from './src/screens/Home';
import Book from './src/screens/Book';
import Mine from './src/screens/Mine';
import Promos from './src/screens/Promos';
import Admin from './src/screens/Admin';
import { FloatingNav } from './src/ui';

if (Platform.OS !== 'web') Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const tabs = [
  { id: 'home', label: 'Inicio', icon: 'home-variant' },
  { id: 'book', label: 'Agendar', icon: 'calendar-plus' },
  { id: 'mine', label: 'Mis citas', icon: 'calendar-check' },
  { id: 'promos', label: 'Promos', icon: 'tag-heart' },
] as const;

/** Cada cambio de página entra con desvanecido + deslizamiento. */
function Screen({ id, children }: { id: string; children: React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [id, v]);
  return (
    <Animated.View
      style={{
        flex: 1,
        opacity: v,
        transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [36, 0] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.98, 1] }) }],
      }}
    >
      {children}
    </Animated.View>
  );
}

function Shell() {
  const { ready } = useStore();
  const [welcome, setWelcome] = useState(true);
  const [tab, setTabRaw] = useState<string>('home');
  const [preService, setPreService] = useState<string | undefined>(undefined);
  const setTab = (t: string, service?: string) => {
    setPreService(service);
    setTabRaw(t);
  };
  const insets = useSafeAreaInsets();
  const curtain = useRef(new Animated.Value(1)).current; // 1 = bienvenida visible

  const enter = (target: string = 'home') => {
    setTab(target);
    Animated.timing(curtain, { toValue: 0, duration: 650, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start(() => setWelcome(false));
  };

  const back = () => {
    setWelcome(true);
    Animated.timing(curtain, { toValue: 1, duration: 500, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start();
  };

  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.navyDeep }} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.cream }}>
      <StatusBar style={welcome || tab === 'home' ? 'light' : 'dark'} />
      <View style={{ flex: 1 }}>
        <Screen id={tab}>
          {tab === 'home' && <Home go={setTab} onBack={back} />}
          {tab === 'book' && <Book go={setTab} initialService={preService} />}
          {tab === 'mine' && <Mine go={setTab} />}
          {tab === 'promos' && <Promos />}
          {tab === 'admin' && <Admin exit={() => setTab('home')} />}
        </Screen>
      </View>
      {tab !== 'admin' && (
        <FloatingNav items={tabs} active={tab as (typeof tabs)[number]['id']} onChange={(id) => setTab(id)} bottom={Math.max(insets.bottom, 10)} />
      )}

      {welcome && (
        <Animated.View
          pointerEvents={welcome ? 'auto' : 'none'}
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: curtain,
              transform: [
                { scale: curtain.interpolate({ inputRange: [0, 1], outputRange: [1.12, 1] }) },
              ],
            },
          ]}
        >
          <Welcome onEnter={() => enter('home')} onAdmin={() => enter('admin')} />
        </Animated.View>
      )}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <Shell />
      </StoreProvider>
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: colors.paper, borderTopWidth: 1, borderTopColor: colors.sand, paddingTop: 8 },
  item: { flex: 1, alignItems: 'center' },
  label: { fontSize: 11, color: colors.muted, fontWeight: '600', marginTop: 2 },
});

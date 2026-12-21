import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Config, defaultConfig } from './data';
import { backend, Backend } from './api';

type Me = { name: string; phone: string };
type Ctx = {
  ready: boolean;
  config: Config;
  reloadConfig: () => Promise<void>;
  me: Me;
  setMe: (m: Me) => void;
  admin: boolean;
  setAdmin: (b: boolean) => void;
  api: Backend;
};

const StoreCtx = createContext<Ctx>(null as unknown as Ctx);
export const useStore = () => useContext(StoreCtx);
const ME_KEY = 'andres-barber-me-v3';

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [config, setConfig] = useState<Config>(defaultConfig);
  const [me, setMeState] = useState<Me>({ name: '', phone: '' });
  const [admin, setAdmin] = useState(false);

  const reloadConfig = async () => {
    try {
      setConfig(await backend.getConfig());
    } catch {
      // sin conexión: se queda con lo último / valores por defecto
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(ME_KEY);
        if (raw) setMeState(JSON.parse(raw));
      } catch {}
      await reloadConfig();
      try {
        setAdmin(await backend.isAdmin());
      } catch {}
      setReady(true);
    })();
  }, []);

  const setMe = (m: Me) => {
    setMeState(m);
    AsyncStorage.setItem(ME_KEY, JSON.stringify(m)).catch(() => {});
  };

  return (
    <StoreCtx.Provider value={{ ready, config, reloadConfig, me, setMe, admin, setAdmin, api: backend }}>
      {children}
    </StoreCtx.Provider>
  );
}

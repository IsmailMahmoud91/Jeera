import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { api } from '@/data/api';
import { forgetPhone } from '@/push';
import { setUnreadFrom } from '@/state/unread';

interface Session {
  /** False until the saved session has been read. Do not route before this. */
  ready: boolean;
  onboarded: boolean;
  /** E.164 phone of the signed-in user, or null. */
  phone: string | null;
  finishOnboarding(): void;
  signOut(): Promise<void>;
}

const K_ONBOARDED = 'jeera.onboarded.v1';
const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [onboarded, setOnboarded] = useState(false);
  const [phone, setPhone] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([
      AsyncStorage.getItem(K_ONBOARDED).catch(() => null),
      api.getSessionPhone().catch(() => null),
    ]).then(([seen, savedPhone]) => {
      if (!alive) return;
      // Someone who is signed in has necessarily been through onboarding.
      setOnboarded(seen === '1' || savedPhone !== null);
      setPhone(savedPhone);
      setReady(true);
    });
    const unsubscribe = api.onAuthChange((next) => alive && setPhone(next));
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  const finishOnboarding = useCallback(() => {
    setOnboarded(true);
    AsyncStorage.setItem(K_ONBOARDED, '1').catch(() => undefined);
  }, []);

  const signOut = useCallback(async () => {
    await forgetPhone();
    await api.signOut();
    setPhone(null);
    setUnreadFrom([]);
  }, []);

  const value = useMemo<Session>(
    () => ({ ready, onboarded, phone, finishOnboarding, signOut }),
    [ready, onboarded, phone, finishOnboarding, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}

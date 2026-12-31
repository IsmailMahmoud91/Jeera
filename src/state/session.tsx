import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

interface Session {
  ready: boolean;
  onboarded: boolean;
  phone: string | null;
  finishOnboarding(): void;
  signIn(phone: string): void;
  signOut(): void;
}

const KEY = 'jeera.session.v1';
const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [onboarded, setOnboarded] = useState(false);
  const [phone, setPhone] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!alive || !raw) return;
        const saved = JSON.parse(raw) as { onboarded?: boolean; phone?: string | null };
        setOnboarded(Boolean(saved.onboarded));
        setPhone(saved.phone ?? null);
      })
      .catch(() => undefined)
      .finally(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);

  const persist = useCallback((next: { onboarded: boolean; phone: string | null }) => {
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => undefined);
  }, []);

  const value = useMemo<Session>(
    () => ({
      ready,
      onboarded,
      phone,
      finishOnboarding() {
        setOnboarded(true);
        persist({ onboarded: true, phone });
      },
      signIn(next) {
        setOnboarded(true);
        setPhone(next);
        persist({ onboarded: true, phone: next });
      },
      signOut() {
        setPhone(null);
        persist({ onboarded, phone: null });
      },
    }),
    [ready, onboarded, phone, persist],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}

'use client';

import { useEffect } from 'react';

import { authApi } from '@/lib/api/auth.api';
import { useAuthStore } from '@/lib/stores/auth.store';

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const setSession = useAuthStore((state) => state.setSession);
  const clearSession = useAuthStore((state) => state.clearSession);
  const setInitialised = useAuthStore((state) => state.setInitialised);
  const isInitialised = useAuthStore((state) => state.isInitialised);

  useEffect(() => {
    if (isInitialised) {
      return;
    }

    authApi
      .refresh()
      .then(({ user, accessToken }) => {
        setSession(user, accessToken);
      })
      .catch(() => {
        clearSession();
      })
      .finally(() => {
        setInitialised();
      });
  }, [clearSession, isInitialised, setInitialised, setSession]);

  return <>{children}</>;
}

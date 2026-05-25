'use client';

import { create } from 'zustand';

import type { AuthUser } from '../types/auth.types';
import { clearSessionHintCookie, setSessionHintCookie } from '../utils/sessionHintCookie';

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  isInitialised: boolean;
  setSession: (user: AuthUser, accessToken: string) => void;
  clearSession: () => void;
  setInitialised: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  isInitialised: false,
  setSession: (user, accessToken) => {
    setSessionHintCookie();
    set({ user, accessToken });
  },
  clearSession: () => {
    clearSessionHintCookie();
    set({ user: null, accessToken: null });
  },
  setInitialised: () => set({ isInitialised: true }),
}));

'use client';

import { create } from 'zustand';

export type ToastVariant = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastState {
  toasts: ToastItem[];
  push: (toast: Omit<ToastItem, 'id'> & { id?: string }) => string;
  dismiss: (id: string) => void;
  clear: () => void;
}

function createId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }

  return Math.random().toString(36).slice(2);
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (payload) => {
    const id = payload.id ?? createId();
    set((state) => ({
      toasts: [...state.toasts, { ...payload, id }],
    }));

    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        useToastStore.getState().dismiss(id);
      }, 5000);
    }

    return id;
  },
  dismiss: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((toastItem) => toastItem.id !== id),
    })),
  clear: () => set({ toasts: [] }),
}));

export const toast = {
  success(title: string, description?: string) {
    useToastStore.getState().push({ title, description, variant: 'success' });
  },
  error(title: string, description?: string) {
    useToastStore.getState().push({ title, description, variant: 'error' });
  },
  info(title: string, description?: string) {
    useToastStore.getState().push({ title, description, variant: 'info' });
  },
  warning(title: string, description?: string) {
    useToastStore.getState().push({ title, description, variant: 'warning' });
  },
};

'use client';

import { Info, OctagonAlert, TriangleAlert, CircleCheckBig, X } from 'lucide-react';

import { useToastStore } from '@/lib/stores/toast.store';
import { cn } from '@/lib/utils/cn';

const variantStyles = {
  success: {
    icon: CircleCheckBig,
    className: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  },
  error: {
    icon: OctagonAlert,
    className: 'border-red-200 bg-red-50 text-red-900',
  },
  warning: {
    icon: TriangleAlert,
    className: 'border-amber-200 bg-amber-50 text-amber-900',
  },
  info: {
    icon: Info,
    className: 'border-brand-200 bg-brand-50 text-brand-900',
  },
} as const;

export function ToastViewport() {
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-3">
      {toasts.map((toast) => {
        const variant = variantStyles[toast.variant];
        const Icon = variant.icon;

        return (
          <div
            key={toast.id}
            className={cn(
              'pointer-events-auto rounded-2xl border p-4 shadow-card backdrop-blur-sm',
              variant.className,
            )}
          >
            <div className="flex items-start gap-3">
              <Icon className="mt-0.5 h-5 w-5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{toast.title}</p>
                {toast.description ? (
                  <p className="mt-1 text-sm opacity-85">{toast.description}</p>
                ) : null}
              </div>
              <button type="button" className="rounded-full p-1 hover:bg-white/50" onClick={() => dismiss(toast.id)}>
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

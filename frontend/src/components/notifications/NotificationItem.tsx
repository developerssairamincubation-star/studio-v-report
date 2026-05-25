'use client';

import { CheckCircle2, GraduationCap, LoaderCircle, Sparkles } from 'lucide-react';

import { useMarkNotificationRead } from '@/lib/hooks/useNotifications';
import { useNotificationStore } from '@/lib/stores/notifications.store';
import type { Notification } from '@/lib/types/notification.types';
import { cn } from '@/lib/utils/cn';
import { formatDateTime } from '@/lib/utils/formatDate';

const TYPE_ICON: Record<Notification['type'], React.ReactNode> = {
  submission_received: <CheckCircle2 className="h-5 w-5 text-sky-600" />,
  evaluation_complete: <Sparkles className="h-5 w-5 text-amber-600" />,
  grade_published: <GraduationCap className="h-5 w-5 text-emerald-600" />,
};

export function NotificationItem({ notification }: { notification: Notification }) {
  const markReadMutation = useMarkNotificationRead();
  const decrement = useNotificationStore((state) => state.decrement);

  const markRead = () => {
    if (notification.isRead || markReadMutation.isPending) {
      return;
    }

    decrement();
    markReadMutation.mutate(notification.id);
  };

  return (
    <button
      type="button"
      className={cn(
        'flex w-full items-start gap-3 rounded-md border p-4 text-left transition',
        notification.isRead
          ? 'border-slate-200 bg-white hover:bg-slate-50'
          : 'border-brand-100 bg-brand-50 hover:bg-brand-100',
      )}
      onClick={markRead}
    >
      <span className="mt-0.5 shrink-0">{TYPE_ICON[notification.type]}</span>
      <span className="min-w-0 flex-1">
        <span className={cn('block text-sm text-slate-900', !notification.isRead && 'font-semibold')}>
          {notification.title}
        </span>
        <span className="mt-1 block text-sm text-slate-600">{notification.body}</span>
        <span className="mt-1 block text-xs text-slate-400">{formatDateTime(notification.createdAt)}</span>
      </span>
      {!notification.isRead ? (
        markReadMutation.isPending ? (
          <LoaderCircle className="mt-1 h-4 w-4 shrink-0 animate-spin text-slate-400" />
        ) : (
          <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-brand-600" />
        )
      ) : null}
    </button>
  );
}

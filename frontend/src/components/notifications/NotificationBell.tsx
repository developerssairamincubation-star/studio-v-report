'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CheckCircle2, GraduationCap, Sparkles, X, CheckCheck } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useMarkAllRead, useMarkNotificationRead, useNotifications } from '@/lib/hooks/useNotifications';
import { useNotificationStore } from '@/lib/stores/notifications.store';
import type { Notification } from '@/lib/types/notification.types';
import { cn } from '@/lib/utils/cn';
import { formatDateTime } from '@/lib/utils/formatDate';

// ─── Navigation helper ────────────────────────────────────────────────────────
function getNotificationHref(notification: Notification): string | null {
  const { classroomId, assignmentId, submissionId } = notification.metadata;
  if (!classroomId || !assignmentId) return null;

  switch (notification.type) {
    case 'submission_received':
      return `/classrooms/${classroomId}/assignments/${assignmentId}`;
    case 'evaluation_complete':
      return submissionId
        ? `/classrooms/${classroomId}/assignments/${assignmentId}/submissions/${submissionId}`
        : `/classrooms/${classroomId}/assignments/${assignmentId}`;
    case 'grade_published':
      return `/classrooms/${classroomId}/assignments/${assignmentId}`;
    default:
      return null;
  }
}

const TYPE_META: Record<
  Notification['type'],
  { icon: React.ReactNode; colour: string; label: string }
> = {
  submission_received: {
    icon: <CheckCircle2 className="h-4 w-4" />,
    colour: 'text-sky-600 bg-sky-50',
    label: 'Submission',
  },
  evaluation_complete: {
    icon: <Sparkles className="h-4 w-4" />,
    colour: 'text-amber-600 bg-amber-50',
    label: 'Evaluation',
  },
  grade_published: {
    icon: <GraduationCap className="h-4 w-4" />,
    colour: 'text-emerald-600 bg-emerald-50',
    label: 'Grade',
  },
};

// ─── Notification row ─────────────────────────────────────────────────────────
function NotificationRow({
  notification,
  onClose,
}: {
  notification: Notification;
  onClose: () => void;
}) {
  const router = useRouter();
  const markReadMutation = useMarkNotificationRead();
  const decrement = useNotificationStore((state) => state.decrement);
  const meta = TYPE_META[notification.type];
  const href = getNotificationHref(notification);

  const handleClick = () => {
    if (!notification.isRead && !markReadMutation.isPending) {
      decrement();
      markReadMutation.mutate(notification.id);
    }
    if (href) {
      onClose();
      router.push(href);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={cn(
        'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50',
        !notification.isRead && 'bg-brand-50/40 hover:bg-brand-50',
      )}
    >
      <span className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full', meta.colour)}>
        {meta.icon}
      </span>

      <span className="min-w-0 flex-1">
        <span className={cn('block text-sm leading-snug text-slate-900', !notification.isRead && 'font-semibold')}>
          {notification.title}
        </span>
        <span className="mt-0.5 block text-xs leading-relaxed text-slate-500 line-clamp-2">
          {notification.body}
        </span>
        <span className="mt-1 block text-[11px] text-slate-400">{formatDateTime(notification.createdAt)}</span>
      </span>

      {!notification.isRead && (
        <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-brand-600" />
      )}
    </button>
  );
}

// ─── Main dropdown ────────────────────────────────────────────────────────────
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const notificationsQuery = useNotifications({ limit: 20 });
  const markAllReadMutation = useMarkAllRead();
  const unreadCount = useNotificationStore((state) => state.unreadCount);
  const notifications = notificationsQuery.data?.data ?? [];

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (
        panelRef.current &&
        !panelRef.current.contains(e.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open]);

  return (
    <div className="relative">
      {/* Bell button */}
      <button
        ref={buttonRef}
        type="button"
        aria-label="Notifications"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'relative flex h-8 w-8 items-center justify-center rounded-md transition-colors',
          open ? 'bg-brand-50 text-brand-600' : 'text-slate-600 hover:bg-slate-100',
        )}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white leading-none">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown panel */}
      {open && (
        <div
          ref={panelRef}
          className="absolute right-0 top-full z-50 mt-2 w-80 rounded-xl border border-slate-200 bg-white shadow-xl shadow-slate-200/80 overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-900">Notifications</span>
              {unreadCount > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  title="Mark all as read"
                  disabled={markAllReadMutation.isPending}
                  onClick={() => markAllReadMutation.mutate()}
                  className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-brand-600 hover:bg-brand-50 transition-colors disabled:opacity-50"
                >
                  <CheckCheck className="h-3 w-3" />
                  Mark all read
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* List */}
          <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-100">
            {notificationsQuery.isLoading ? (
              <div className="space-y-0 divide-y divide-slate-100">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="flex items-start gap-3 px-4 py-3">
                    <div className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-slate-100" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3 w-3/4 animate-pulse rounded bg-slate-100" />
                      <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
                      <div className="h-2.5 w-1/3 animate-pulse rounded bg-slate-100" />
                    </div>
                  </div>
                ))}
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
                <Bell className="h-8 w-8 text-slate-300" />
                <p className="text-sm font-medium text-slate-500">No notifications yet</p>
                <p className="text-xs text-slate-400">Submission and grade alerts will appear here.</p>
              </div>
            ) : (
              notifications.map((notification) => (
                <NotificationRow
                  key={notification.id}
                  notification={notification}
                  onClose={() => setOpen(false)}
                />
              ))
            )}
          </div>

          {/* Footer */}
          {notifications.length > 0 && (
            <div className="border-t border-slate-100 px-4 py-2.5">
              <button
                type="button"
                className="w-full text-center text-xs font-medium text-brand-600 hover:text-brand-700 transition-colors"
                onClick={() => setOpen(false)}
              >
                View all notifications →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

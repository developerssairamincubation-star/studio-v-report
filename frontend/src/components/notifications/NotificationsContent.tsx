'use client';

import { Bell } from 'lucide-react';

import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import { useMarkAllRead, useNotifications } from '@/lib/hooks/useNotifications';
import { NotificationItem } from './NotificationItem';

export function NotificationsContent() {
  const notificationsQuery = useNotifications({ limit: 50 });
  const markAllReadMutation = useMarkAllRead();
  const notifications = notificationsQuery.data?.data ?? [];
  const unreadCount = notificationsQuery.data?.meta.unreadCount ?? 0;

  if (notificationsQuery.isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-20 animate-pulse rounded-md bg-slate-100" />
        ))}
      </div>
    );
  }

  if (!notifications.length) {
    return (
      <EmptyState
        icon={<Bell className="h-10 w-10" />}
        title="No notifications yet"
        description="Submission, evaluation, and grade alerts will appear here."
      />
    );
  }

  return (
    <div className="space-y-4">
      {unreadCount > 0 ? (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            loading={markAllReadMutation.isPending}
            onClick={() => markAllReadMutation.mutate()}
          >
            Mark all as read
          </Button>
        </div>
      ) : null}
      <div className="space-y-2">
        {notifications.map((notification) => (
          <NotificationItem key={notification.id} notification={notification} />
        ))}
      </div>
    </div>
  );
}

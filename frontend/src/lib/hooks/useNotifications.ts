'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { notificationsApi } from '../api/notifications.api';
import { useNotificationStore } from '../stores/notifications.store';
import { queryKeys } from '../utils/queryKeys';

export function useNotifications(params?: { limit?: number; offset?: number }) {
  const setUnreadCount = useNotificationStore((state) => state.setUnreadCount);

  return useQuery({
    queryKey: queryKeys.notifications.list(params),
    queryFn: async () => {
      const data = await notificationsApi.list(params);
      setUnreadCount(data.meta.unreadCount);
      return data;
    },
    refetchInterval: 30_000,
    staleTime: 15_000,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: notificationsApi.markRead,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
    },
  });
}

export function useMarkAllRead() {
  const queryClient = useQueryClient();
  const reset = useNotificationStore((state) => state.reset);

  return useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: async () => {
      reset();
      await queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
    },
  });
}

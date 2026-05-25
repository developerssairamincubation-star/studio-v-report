import { apiClient } from './axios';
import type { ApiResponse, PaginatedResponse, PaginationMeta } from '../types/api.types';
import type { Notification } from '../types/notification.types';

export type NotificationsResponse = PaginatedResponse<Notification> & {
  meta: PaginationMeta & { unreadCount: number };
};

export const notificationsApi = {
  list: (params?: { limit?: number; offset?: number }) =>
    apiClient
      .get<NotificationsResponse>('/notifications', { params })
      .then((response) => response.data),

  markRead: (notificationId: string) =>
    apiClient
      .patch<ApiResponse<Notification>>(`/notifications/${notificationId}/read`)
      .then((response) => response.data.data),

  markAllRead: () =>
    apiClient
      .patch<ApiResponse<{ markedRead: number }>>('/notifications/read-all')
      .then((response) => response.data.data),
};

import { NotFoundError } from '../../shared/errors';
import type { AuthenticatedUser } from '../../shared/types/common.types';
import {
  listNotificationsForUser,
  markAllNotificationsRead,
  markNotificationRead,
} from './notifications.repository';

export async function listNotifications(
  actor: AuthenticatedUser,
  params: { limit: number; offset: number },
) {
  return listNotificationsForUser(actor.id, params);
}

export async function markRead(actor: AuthenticatedUser, id: string) {
  const notification = await markNotificationRead(id, actor.id);

  if (!notification) {
    throw new NotFoundError('Notification not found');
  }

  return notification;
}

export async function markAllRead(actor: AuthenticatedUser) {
  const markedRead = await markAllNotificationsRead(actor.id);
  return { markedRead };
}

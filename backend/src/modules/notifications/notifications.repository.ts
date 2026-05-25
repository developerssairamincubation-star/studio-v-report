import { pool } from '../../db/pool';
import type { NotificationType } from '../../shared/types/common.types';

export interface NotificationRecord {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  metadata: Record<string, unknown>;
  isRead: boolean;
  readAt: Date | null;
  createdAt: Date;
}

const notificationSelect = `
  id,
  user_id AS "userId",
  type,
  title,
  body,
  metadata,
  is_read AS "isRead",
  read_at AS "readAt",
  created_at AS "createdAt"
`;

export async function insertNotification(params: {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  metadata?: Record<string, unknown>;
}) {
  const result = await pool.query<NotificationRecord>(
    `INSERT INTO notifications (
       user_id,
       type,
       title,
       body,
       metadata
     )
     VALUES ($1, $2, $3, $4, $5)
     RETURNING ${notificationSelect}`,
    [
      params.userId,
      params.type,
      params.title,
      params.body,
      JSON.stringify(params.metadata ?? {}),
    ],
  );

  return result.rows[0];
}

export async function listNotificationsForUser(
  userId: string,
  params: { limit: number; offset: number },
) {
  const [dataResult, countResult, unreadResult] = await Promise.all([
    pool.query<NotificationRecord>(
      `SELECT ${notificationSelect}
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, params.limit, params.offset],
    ),
    pool.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM notifications
       WHERE user_id = $1`,
      [userId],
    ),
    pool.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM notifications
       WHERE user_id = $1
         AND is_read = FALSE`,
      [userId],
    ),
  ]);

  return {
    rows: dataResult.rows,
    total: Number.parseInt(countResult.rows[0]?.count ?? '0', 10),
    unreadCount: Number.parseInt(unreadResult.rows[0]?.count ?? '0', 10),
  };
}

export async function markNotificationRead(id: string, userId: string) {
  const result = await pool.query<NotificationRecord>(
    `UPDATE notifications
     SET is_read = TRUE,
         read_at = COALESCE(read_at, NOW())
     WHERE id = $1
       AND user_id = $2
     RETURNING ${notificationSelect}`,
    [id, userId],
  );

  return result.rows[0] ?? null;
}

export async function markAllNotificationsRead(userId: string) {
  const result = await pool.query(
    `UPDATE notifications
     SET is_read = TRUE,
         read_at = COALESCE(read_at, NOW())
     WHERE user_id = $1
       AND is_read = FALSE`,
    [userId],
  );

  return result.rowCount ?? 0;
}

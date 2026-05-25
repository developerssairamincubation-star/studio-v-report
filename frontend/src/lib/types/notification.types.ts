export type NotificationType =
  | 'submission_received'
  | 'evaluation_complete'
  | 'grade_published';

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  metadata: Record<string, string>;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

import { Queue } from 'bullmq';

import { bullMqConnection } from '../config/redis.config';
import type { NotificationType } from '../shared/types/common.types';

export interface NotificationJobData {
  type: NotificationType;
  submissionId: string;
  assignmentId: string;
  studentId: string;
}

export const notificationQueue = new Queue<NotificationJobData>('notifications', {
  connection: bullMqConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'fixed', delay: 5_000 },
    removeOnComplete: { count: 200 },
    removeOnFail: { count: 200 },
  },
});

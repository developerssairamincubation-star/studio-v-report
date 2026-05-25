import { Queue } from 'bullmq';

import { bullMqConnection } from '../config/redis.config';

export interface EvaluationJobData {
  submissionId: string;
}

export const evaluationQueue = new Queue<EvaluationJobData>('video-evaluation', {
  connection: bullMqConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 60_000 },
    removeOnComplete: { count: 100 },
    removeOnFail: { count: 500 },
  },
});

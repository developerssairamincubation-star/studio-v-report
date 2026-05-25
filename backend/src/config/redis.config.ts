import { createClient } from 'redis';
import IORedis from 'ioredis';

import { config } from './app.config';
import { logger } from './logger';

export const redisClient = createClient({
  url: config.REDIS_URL,
  socket: {
    connectTimeout: 1_000,
    reconnectStrategy: () => false,
  },
});

export const bullMqConnection = new IORedis(config.REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  lazyConnect: true,
});

bullMqConnection.on('error', (err) => {
  logger.error({ err }, 'BullMQ Redis connection error');
});

let redisInitPromise: Promise<typeof redisClient> | null = null;

redisClient.on('error', (err) => {
  logger.error({ err }, 'Redis client error');
});

export async function connectRedis(): Promise<typeof redisClient> {
  if (redisClient.isOpen) {
    return redisClient;
  }

  if (!redisInitPromise) {
    redisInitPromise = redisClient
      .connect()
      .then(() => {
        logger.info({ url: config.REDIS_URL }, 'Redis connected');
        return redisClient;
      })
      .catch((err) => {
        redisInitPromise = null;

        if (config.NODE_ENV === 'production') {
          throw err;
        }

        logger.warn({ err }, 'Redis unavailable, continuing with degraded local fallback behaviour');
        return redisClient;
      });
  }

  return redisInitPromise;
}

export function isRedisReady(): boolean {
  return redisClient.isOpen;
}

export async function disconnectRedis(): Promise<void> {
  if (!redisClient.isOpen) {
    await bullMqConnection.quit();
    return;
  }

  await redisClient.quit();
  await bullMqConnection.quit();
}

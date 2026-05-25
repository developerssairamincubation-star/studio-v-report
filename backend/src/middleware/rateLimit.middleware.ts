import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';

import { config } from '../config/app.config';
import { redisClient, isRedisReady } from '../config/redis.config';

function buildStore() {
  if (!isRedisReady()) {
    return undefined;
  }

  return new RedisStore({
    sendCommand: (...args: string[]) => redisClient.sendCommand(args),
  });
}

export const apiLimiter = rateLimit({
  windowMs: config.RATE_LIMIT_WINDOW_MS,
  max: config.RATE_LIMIT_API_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  store: buildStore(),
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests',
    },
  },
});

export const authLimiter = rateLimit({
  windowMs: config.RATE_LIMIT_WINDOW_MS,
  max: config.RATE_LIMIT_AUTH_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${req.ip}:auth`,
  store: buildStore(),
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many authentication attempts',
    },
  },
});

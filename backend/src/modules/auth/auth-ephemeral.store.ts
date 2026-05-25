import { config } from '../../config/app.config';
import { redisClient, isRedisReady } from '../../config/redis.config';
import { TooManyRequestsError } from '../../shared/errors';
import {
  generatePasswordResetToken,
  hashPasswordResetToken,
  hmacEmail,
} from '../../shared/utils/crypto.util';

const localForgotPasswordAttempts = new Map<string, { count: number; expiresAt: number }>();
const localPasswordResetTokens = new Map<string, { userId: string; expiresAt: number }>();
const localPasswordResetByUser = new Map<string, { tokenHash: string; expiresAt: number }>();

function forgotPasswordKey(emailHash: string) {
  return `${config.REDIS_KEY_PREFIX}forgot_password:${emailHash}`;
}

function passwordResetTokenKey(tokenHash: string) {
  return `${config.REDIS_KEY_PREFIX}password_reset:${tokenHash}`;
}

function passwordResetUserKey(userId: string) {
  return `${config.REDIS_KEY_PREFIX}password_reset_user:${userId}`;
}

function passwordResetTtlSeconds() {
  return config.PASSWORD_RESET_TOKEN_EXPIRY_MINUTES * 60;
}

function resetRateLimitMessage() {
  const waitMinutes = Math.ceil(config.FORGOT_PASSWORD_RATE_LIMIT_WINDOW_SECONDS / 60);
  return `Too many reset attempts for this email. Please wait ${waitMinutes} minutes before trying again.`;
}

function getLocalRecord<T extends { expiresAt: number }>(
  store: Map<string, T>,
  key: string,
): T | null {
  const record = store.get(key);
  if (!record) {
    return null;
  }

  if (record.expiresAt < Date.now()) {
    store.delete(key);
    return null;
  }

  return record;
}

export async function assertForgotPasswordAllowed(email: string) {
  const emailHash = hmacEmail(email);

  if (isRedisReady()) {
    const key = forgotPasswordKey(emailHash);
    const count = await redisClient.incr(key);

    if (count === 1) {
      await redisClient.expire(key, config.FORGOT_PASSWORD_RATE_LIMIT_WINDOW_SECONDS);
    }

    if (count > config.FORGOT_PASSWORD_RATE_LIMIT_MAX) {
      throw new TooManyRequestsError(resetRateLimitMessage());
    }

    return;
  }

  const key = forgotPasswordKey(emailHash);
  const current = getLocalRecord(localForgotPasswordAttempts, key);
  const next = current
    ? { count: current.count + 1, expiresAt: current.expiresAt }
    : {
        count: 1,
        expiresAt: Date.now() + config.FORGOT_PASSWORD_RATE_LIMIT_WINDOW_SECONDS * 1000,
      };

  localForgotPasswordAttempts.set(key, next);

  if (next.count > config.FORGOT_PASSWORD_RATE_LIMIT_MAX) {
    throw new TooManyRequestsError(resetRateLimitMessage());
  }
}

export async function issuePasswordResetToken(userId: string) {
  const token = generatePasswordResetToken();
  const tokenHash = hashPasswordResetToken(token);
  const expiresAt = new Date(Date.now() + passwordResetTtlSeconds() * 1000);

  if (isRedisReady()) {
    const userKey = passwordResetUserKey(userId);
    const existingTokenHash = await redisClient.get(userKey);

    if (existingTokenHash) {
      await redisClient.del(passwordResetTokenKey(existingTokenHash));
    }

    await redisClient.set(passwordResetTokenKey(tokenHash), userId, {
      EX: passwordResetTtlSeconds(),
    });
    await redisClient.set(userKey, tokenHash, {
      EX: passwordResetTtlSeconds(),
    });

    return { token, expiresAt };
  }

  const existing = getLocalRecord(localPasswordResetByUser, userId);
  if (existing) {
    localPasswordResetTokens.delete(existing.tokenHash);
  }

  localPasswordResetTokens.set(tokenHash, { userId, expiresAt: expiresAt.getTime() });
  localPasswordResetByUser.set(userId, { tokenHash, expiresAt: expiresAt.getTime() });

  return { token, expiresAt };
}

export async function findPasswordResetUserId(token: string) {
  const tokenHash = hashPasswordResetToken(token);

  if (isRedisReady()) {
    return redisClient.get(passwordResetTokenKey(tokenHash));
  }

  return getLocalRecord(localPasswordResetTokens, tokenHash)?.userId ?? null;
}

export async function clearPasswordResetTokensForUser(userId: string) {
  if (isRedisReady()) {
    const userKey = passwordResetUserKey(userId);
    const tokenHash = await redisClient.get(userKey);

    if (tokenHash) {
      await redisClient.del(passwordResetTokenKey(tokenHash));
    }

    await redisClient.del(userKey);
    return;
  }

  const userRecord = getLocalRecord(localPasswordResetByUser, userId);

  if (userRecord) {
    localPasswordResetTokens.delete(userRecord.tokenHash);
  }

  localPasswordResetByUser.delete(userId);
}

export function resetAuthEphemeralStateForTests() {
  localForgotPasswordAttempts.clear();
  localPasswordResetTokens.clear();
  localPasswordResetByUser.clear();
}

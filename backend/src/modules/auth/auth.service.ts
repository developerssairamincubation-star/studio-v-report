import bcrypt from 'bcryptjs';

import { config } from '../../config/app.config';
import { logger } from '../../config/logger';
import { redisClient, isRedisReady } from '../../config/redis.config';
import { withTransaction } from '../../db/transaction';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  TooManyRequestsError,
  UnauthorizedError,
  ValidationError,
} from '../../shared/errors';
import {
  assertEmailDeliveryConfigured,
  sendPasswordResetEmail,
} from '../../shared/email/email.service';
import { addDays } from '../../shared/utils/date.util';
import {
  generateAccessToken,
  generateRefreshToken,
  hashRefreshToken,
} from '../../shared/utils/crypto.util';
import type { AuthenticatedUser } from '../../shared/types/common.types';
import {
  assertForgotPasswordAllowed,
  clearPasswordResetTokensForUser,
  findPasswordResetUserId,
  issuePasswordResetToken,
} from './auth-ephemeral.store';
import {
  acceptInvitation,
  findInvitationByToken,
  findRefreshTokenByHash,
  findUserByEmail,
  findUserById,
  insertRefreshToken,
  insertStudentUser,
  revokeAllRefreshTokensForUser,
  revokeRefreshTokenByHash,
  revokeRefreshTokenById,
  updateLastLoginAt,
  updatePasswordHash,
  upsertStudentMembership,
} from './auth.repository';

const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_WINDOW_SECONDS = 900;

const localLoginFailures = new Map<string, { count: number; expiresAt: number }>();

function loginFailKey(userId: string) {
  return `${config.REDIS_KEY_PREFIX}login_fail:${userId}`;
}

async function getFailureCount(userId: string): Promise<number> {
  if (isRedisReady()) {
    const count = await redisClient.get(loginFailKey(userId));
    return Number.parseInt(count ?? '0', 10);
  }

  const local = localLoginFailures.get(userId);
  if (!local || local.expiresAt < Date.now()) {
    localLoginFailures.delete(userId);
    return 0;
  }

  return local.count;
}

async function incrementFailureCount(userId: string) {
  if (isRedisReady()) {
    const key = loginFailKey(userId);
    const count = await redisClient.incr(key);
    if (count === 1) {
      await redisClient.expire(key, LOGIN_WINDOW_SECONDS);
    }
    return count;
  }

  const current = localLoginFailures.get(userId);
  const now = Date.now();
  const next =
    !current || current.expiresAt < now
      ? { count: 1, expiresAt: now + LOGIN_WINDOW_SECONDS * 1000 }
      : { count: current.count + 1, expiresAt: current.expiresAt };

  localLoginFailures.set(userId, next);
  return next.count;
}

async function clearFailureCount(userId: string) {
  if (isRedisReady()) {
    await redisClient.del(loginFailKey(userId));
    return;
  }

  localLoginFailures.delete(userId);
}

export async function hashPassword(plaintext: string): Promise<string> {
  return bcrypt.hash(plaintext, config.BCRYPT_ROUNDS);
}

export async function verifyPassword(plaintext: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plaintext, hash);
}

function assertUserCanAuthenticate(user: Awaited<ReturnType<typeof findUserByEmail>>) {
  if (!user || user.deletedAt) {
    throw new UnauthorizedError('Invalid email or password');
  }

  if (!user.isActive) {
    throw new ForbiddenError('Your account is inactive');
  }

  if (!user.institutionIsActive) {
    throw new ForbiddenError('Your institution is inactive');
  }
}

function buildUserResponse(user: {
  id: string;
  email: string;
  fullName: string;
  role: string;
  institutionId?: string | null;
}) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    institutionId: user.institutionId ?? null,
  };
}

async function createSession(params: {
  userId: string;
  email: string;
  role: AuthenticatedUser['role'];
  institutionId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
}) {
  const refreshToken = generateRefreshToken();
  const refreshExpiry = addDays(new Date(), 7);

  await insertRefreshToken({
    userId: params.userId,
    tokenHash: refreshToken.hash,
    expiresAt: refreshExpiry,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  const accessToken = generateAccessToken({
    sub: params.userId,
    email: params.email,
    role: params.role,
    institutionId: params.institutionId,
  });

  return {
    accessToken,
    refreshToken: refreshToken.raw,
  };
}

export async function login(
  input: { email: string; password: string },
  context: { ipAddress: string | null; userAgent: string | null },
) {
  const user = await findUserByEmail(input.email);
  assertUserCanAuthenticate(user);

  if (!user.passwordHash) {
    throw new UnauthorizedError('This account does not support password login');
  }

  const passwordValid = await verifyPassword(input.password, user.passwordHash);

  if (!passwordValid) {
    throw new UnauthorizedError('Invalid email or password');
  }

  await clearFailureCount(user.id);
  await updateLastLoginAt(user.id);

  const session = await createSession({
    userId: user.id,
    email: user.email,
    role: user.role,
    institutionId: user.institutionId,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    user: buildUserResponse(user),
    ...session,
  };
}

export async function registerStudent(
  input: { token: string; fullName: string; password: string },
  context: { ipAddress: string | null; userAgent: string | null },
) {
  const invitation = await findInvitationByToken(input.token);

  if (!invitation) {
    throw new NotFoundError('Invitation not found');
  }

  if (invitation.status !== 'pending') {
    throw new ValidationError('Invitation is no longer valid');
  }

  if (invitation.expiresAt < new Date()) {
    throw new ValidationError('Invitation has expired');
  }

  const existingUser = await findUserByEmail(invitation.email);
  if (existingUser && !existingUser.deletedAt) {
    throw new ConflictError('An account already exists for this email address');
  }

  const passwordHash = await hashPassword(input.password ?? 'Welcome@123');

  const result = await withTransaction(async (client) => {
    const newUser = await insertStudentUser(
      {
        institutionId: invitation.institutionId,
        email: invitation.email,
        passwordHash,
        fullName: input.fullName,
      },
      client,
    );

    await upsertStudentMembership(
      {
        classroomId: invitation.classroomId,
        userId: newUser.id,
        invitedBy: invitation.invitedBy,
      },
      client,
    );

    await acceptInvitation(invitation.id, client);

    const refreshToken = generateRefreshToken();
    await insertRefreshToken(
      {
        userId: newUser.id,
        tokenHash: refreshToken.hash,
        expiresAt: addDays(new Date(), 7),
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
      },
      client,
    );

    return {
      user: buildUserResponse(newUser),
      accessToken: generateAccessToken({
        sub: newUser.id,
        email: newUser.email,
        role: newUser.role,
        institutionId: newUser.institutionId,
      }),
      refreshToken: refreshToken.raw,
    };
  });

  return result;
}

export async function refreshSession(
  rawRefreshToken: string | undefined,
  context: { ipAddress: string | null; userAgent: string | null },
) {
  if (!rawRefreshToken) {
    throw new UnauthorizedError('Missing refresh token');
  }

  const tokenHash = hashRefreshToken(rawRefreshToken);
  const record = await findRefreshTokenByHash(tokenHash);

  if (!record || record.revokedAt || record.expiresAt < new Date()) {
    throw new UnauthorizedError('Refresh token is invalid or expired');
  }

  if (record.deletedAt || !record.isActive || !record.institutionIsActive) {
    throw new ForbiddenError('User account is no longer allowed to refresh sessions');
  }

  const refreshed = await withTransaction(async (client) => {
    await revokeRefreshTokenById(record.id, client);

    const refreshToken = generateRefreshToken();
    await insertRefreshToken(
      {
        userId: record.userId,
        tokenHash: refreshToken.hash,
        expiresAt: addDays(new Date(), 7),
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
      },
      client,
    );

    return {
      accessToken: generateAccessToken({
        sub: record.userId,
        email: record.email,
        role: record.role,
        institutionId: record.institutionId,
      }),
      refreshToken: refreshToken.raw,
      user: buildUserResponse({
        id: record.userId,
        email: record.email,
        fullName: record.fullName,
        role: record.role,
        institutionId: record.institutionId,
      }),
    };
  });

  return refreshed;
}

export async function logout(rawRefreshToken: string | undefined) {
  if (!rawRefreshToken) {
    return;
  }

  await revokeRefreshTokenByHash(hashRefreshToken(rawRefreshToken));
}

export async function logoutAll(userId: string) {
  await revokeAllRefreshTokensForUser(userId);
}

export async function getCurrentUser(userId: string) {
  const user = await findUserById(userId);

  if (!user || user.deletedAt) {
    throw new NotFoundError('User not found');
  }

  return buildUserResponse(user);
}

export async function forgotPassword(input: { email: string }) {
  await assertForgotPasswordAllowed(input.email);
  assertEmailDeliveryConfigured();

  const user = await findUserByEmail(input.email);
  if (!user || user.deletedAt || !user.isActive || !user.institutionIsActive) {
    return;
  }

  const { token, expiresAt } = await issuePasswordResetToken(user.id);

  try {
    await sendPasswordResetEmail({
      to: user.email,
      resetToken: token,
      expiresAt,
    });
  } catch (error) {
    await clearPasswordResetTokensForUser(user.id);
    logger.error({ err: error, userId: user.id }, 'Failed to send password reset email');
    throw error;
  }
}

export async function resetPassword(input: { token: string; password: string }) {
  const userId = await findPasswordResetUserId(input.token);

  if (!userId) {
    throw new NotFoundError('Password reset link is invalid or has expired');
  }

  const user = await findUserById(userId);
  if (!user || user.deletedAt) {
    await clearPasswordResetTokensForUser(userId);
    throw new NotFoundError('Password reset link is invalid or has expired');
  }

  if (!user.isActive || !user.institutionIsActive) {
    await clearPasswordResetTokensForUser(userId);
    throw new ForbiddenError('Your account is not eligible for password reset');
  }

  const passwordHash = await hashPassword(input.password);

  await withTransaction(async (client) => {
    await updatePasswordHash(userId, passwordHash, client);
    await revokeAllRefreshTokensForUser(userId, client);
  });

  await clearFailureCount(userId);
  await clearPasswordResetTokensForUser(userId);
}

export async function googleLogin() {
  throw new BadRequestError(
    'Google login is not implemented in this local backend because ID-token verification wiring is not configured.',
  );
}

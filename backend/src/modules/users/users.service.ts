import bcrypt from 'bcryptjs';

import { config } from '../../config/app.config';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../shared/errors';
import { paginationParams } from '../../shared/utils/pagination.util';
import type { AuthenticatedUser } from '../../shared/types/common.types';
import { findInstitutionById } from '../institutions/institutions.repository';
import {
  assertForgotPasswordAllowed,
  issuePasswordResetToken,
  clearPasswordResetTokensForUser,
} from '../auth/auth-ephemeral.store';
import { findUserByEmail } from '../auth/auth.repository';
import { revokeAllRefreshTokensForUser } from '../auth/auth.repository';
import {
  assertEmailDeliveryConfigured,
  sendPasswordResetEmail,
} from '../../shared/email/email.service';
import { logger } from '../../config/logger';
import {
  createInstitutionUser,
  findUserById,
  listUsersByInstitution,
  softDeleteUser,
  updateManagedUser,
  updateUserSelf,
} from './users.repository';

function toUserResponse(user: Awaited<ReturnType<typeof findUserById>>) {
  if (!user) {
    return null;
  }

  return {
    id: user.id,
    institutionId: user.institutionId,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    isActive: user.isActive,
    isEmailVerified: user.isEmailVerified,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    deletedAt: user.deletedAt,
  };
}

function ensureInstitutionAccess(actor: AuthenticatedUser, institutionId: string) {
  if (actor.role === 'super_admin') {
    return;
  }

  if (actor.role !== 'admin') {
    throw new ForbiddenError('Only institution admins or super admins can perform this action');
  }

  if (actor.institutionId !== institutionId) {
    throw new ForbiddenError('Cross-tenant access denied');
  }
}

function ensureManagedUserAccess(actor: AuthenticatedUser, user: NonNullable<Awaited<ReturnType<typeof findUserById>>>) {
  if (actor.role === 'super_admin') {
    return;
  }

  if (actor.role !== 'admin') {
    throw new ForbiddenError('Only institution admins or super admins can perform this action');
  }

  if (actor.institutionId !== user.institutionId) {
    throw new ForbiddenError('Cross-tenant access denied');
  }
}

export async function getMe(userId: string) {
  const user = await findUserById(userId);

  if (!user || user.deletedAt) {
    throw new NotFoundError('User not found');
  }

  return toUserResponse(user);
}

export async function patchMe(
  userId: string,
  body: {
    fullName?: string;
    password?: string;
  },
) {
  const passwordHash = body.password
    ? await bcrypt.hash(body.password, config.BCRYPT_ROUNDS)
    : undefined;

  const user = await updateUserSelf(userId, {
    fullName: body.fullName,
    passwordHash,
  });

  if (!user) {
    throw new NotFoundError('User not found');
  }

  if (passwordHash) {
    await revokeAllRefreshTokensForUser(userId);
  }

  return toUserResponse(user);
}

export async function listInstitutionUsers(
  actor: AuthenticatedUser,
  institutionId: string,
  query: Record<string, string | undefined>,
) {
  ensureInstitutionAccess(actor, institutionId);
  const institution = await findInstitutionById(institutionId);

  if (!institution) {
    throw new NotFoundError('Institution not found');
  }

  const pagination = paginationParams(query);
  const result = await listUsersByInstitution({
    institutionId,
    role: query.role,
    ...pagination,
  });

  return {
    ...result,
    rows: result.rows.map((row) => toUserResponse(row)),
  };
}

export async function createManagedUser(
  actor: AuthenticatedUser,
  institutionId: string,
  body: {
    email: string;
    fullName: string;
    role: 'admin' | 'staff';
    password: string;
  },
) {
  ensureInstitutionAccess(actor, institutionId);

  const institution = await findInstitutionById(institutionId);
  if (!institution) {
    throw new NotFoundError('Institution not found');
  }

  if (!institution.isActive) {
    throw new BadRequestError('Cannot create users in an inactive institution');
  }

  const existing = await findUserByEmail(body.email);
  if (existing && !existing.deletedAt) {
    throw new ConflictError('A user with this email already exists');
  }

  const passwordHash = await bcrypt.hash(body.password, config.BCRYPT_ROUNDS);

  const user = await createInstitutionUser({
    institutionId,
    email: body.email,
    passwordHash,
    fullName: body.fullName,
    role: body.role,
    actorId: actor.id,
  });

  return toUserResponse(user);
}

export async function getManagedUser(actor: AuthenticatedUser, userId: string) {
  const user = await findUserById(userId);

  if (!user || user.deletedAt) {
    throw new NotFoundError('User not found');
  }

  ensureManagedUserAccess(actor, user);
  return toUserResponse(user);
}

export async function patchManagedUser(
  actor: AuthenticatedUser,
  userId: string,
  body: {
    fullName?: string;
    role?: 'admin' | 'staff' | 'student';
    isActive?: boolean;
  },
) {
  const existing = await findUserById(userId);

  if (!existing || existing.deletedAt) {
    throw new NotFoundError('User not found');
  }

  ensureManagedUserAccess(actor, existing);

  if (actor.id === userId && body.isActive === false) {
    throw new ForbiddenError('You cannot deactivate your own account');
  }

  if (existing.role === 'super_admin') {
    throw new ForbiddenError('Super admin accounts cannot be modified from this endpoint');
  }

  const user = await updateManagedUser(userId, {
    ...body,
    actorId: actor.id,
  });

  if (!user) {
    throw new NotFoundError('User not found');
  }

  if (body.isActive === false) {
    await revokeAllRefreshTokensForUser(userId);
  }

  return toUserResponse(user);
}

export async function deleteManagedUser(actor: AuthenticatedUser, userId: string) {
  if (actor.id === userId) {
    throw new ForbiddenError('You cannot delete your own account');
  }

  const existing = await findUserById(userId);
  if (!existing || existing.deletedAt) {
    throw new NotFoundError('User not found');
  }

  ensureManagedUserAccess(actor, existing);

  if (existing.role === 'super_admin') {
    throw new ForbiddenError('Super admin accounts cannot be deleted from this endpoint');
  }

  const user = await softDeleteUser(userId, actor.id);

  if (!user) {
    throw new NotFoundError('User not found');
  }

  await revokeAllRefreshTokensForUser(userId);
  return toUserResponse(user);
}

export async function sendManagedUserPasswordReset(actor: AuthenticatedUser, userId: string) {
  const existing = await findUserById(userId);

  if (!existing || existing.deletedAt) {
    throw new NotFoundError('User not found');
  }

  ensureManagedUserAccess(actor, existing);

  if (!existing.isActive) {
    throw new BadRequestError('Cannot reset password for an inactive user');
  }

  await assertForgotPasswordAllowed(existing.email);
  assertEmailDeliveryConfigured();

  const { token, expiresAt } = await issuePasswordResetToken(userId);

  try {
    await sendPasswordResetEmail({
      to: existing.email,
      resetToken: token,
      expiresAt,
    });
  } catch (error) {
    await clearPasswordResetTokensForUser(userId);
    logger.error({ err: error, userId }, 'Failed to send admin-initiated password reset email');
    throw error;
  }

  return { sent: true };
}

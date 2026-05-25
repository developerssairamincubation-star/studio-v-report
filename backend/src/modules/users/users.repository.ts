import type { PoolClient } from 'pg';

import { pool } from '../../db/pool';
import type { UserRole } from '../../shared/types/common.types';

type Queryable = PoolClient | typeof pool;

function db(client?: Queryable) {
  return client ?? pool;
}

export interface UserRecord {
  id: string;
  institutionId: string | null;
  email: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
  isEmailVerified: boolean;
  oauthProvider: string | null;
  oauthSubject: string | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  createdBy: string | null;
  updatedBy: string | null;
}

const baseUserSelect = `
  SELECT
    id,
    institution_id AS "institutionId",
    email,
    full_name AS "fullName",
    role,
    is_active AS "isActive",
    is_email_verified AS "isEmailVerified",
    oauth_provider AS "oauthProvider",
    oauth_subject AS "oauthSubject",
    last_login_at AS "lastLoginAt",
    created_at AS "createdAt",
    updated_at AS "updatedAt",
    deleted_at AS "deletedAt",
    created_by AS "createdBy",
    updated_by AS "updatedBy"
  FROM users
`;

export async function findUserById(id: string, client?: Queryable) {
  const result = await db(client).query<UserRecord>(
    `${baseUserSelect}
     WHERE id = $1`,
    [id],
  );

  return result.rows[0] ?? null;
}

export async function listUsersByInstitution(params: {
  institutionId: string;
  role?: string;
  limit: number;
  offset: number;
}) {
  const values: Array<string | number> = [params.institutionId];
  const conditions = ['institution_id = $1', 'deleted_at IS NULL'];

  if (params.role) {
    values.push(params.role);
    conditions.push(`role = $${values.length}`);
  }

  values.push(params.limit, params.offset);

  const result = await pool.query<UserRecord>(
    `${baseUserSelect}
     WHERE ${conditions.join(' AND ')}
     ORDER BY full_name ASC
     LIMIT $${values.length - 1}
     OFFSET $${values.length}`,
    values,
  );

  const countValues = values.slice(0, values.length - 2);
  const countResult = await pool.query<{ total: string }>(
    `SELECT COUNT(*)::text AS total
     FROM users
     WHERE ${conditions.join(' AND ')}`,
    countValues,
  );

  return {
    rows: result.rows,
    total: Number.parseInt(countResult.rows[0]?.total ?? '0', 10),
  };
}

export async function createInstitutionUser(
  params: {
    institutionId: string;
    email: string;
    passwordHash: string;
    fullName: string;
    role: 'admin' | 'staff';
    actorId: string;
  },
  client?: Queryable,
) {
  const result = await db(client).query<UserRecord>(
    `INSERT INTO users (
       institution_id,
       email,
       password_hash,
       full_name,
       role,
       is_active,
       is_email_verified,
       created_by,
       updated_by
     )
     VALUES ($1, $2, $3, $4, $5, TRUE, TRUE, $6, $6)
     RETURNING
       id,
       institution_id AS "institutionId",
       email,
       full_name AS "fullName",
       role,
       is_active AS "isActive",
       is_email_verified AS "isEmailVerified",
       oauth_provider AS "oauthProvider",
       oauth_subject AS "oauthSubject",
       last_login_at AS "lastLoginAt",
       created_at AS "createdAt",
       updated_at AS "updatedAt",
       deleted_at AS "deletedAt",
       created_by AS "createdBy",
       updated_by AS "updatedBy"`,
    [
      params.institutionId,
      params.email,
      params.passwordHash,
      params.fullName,
      params.role,
      params.actorId,
    ],
  );

  return result.rows[0];
}

export async function updateUserSelf(
  userId: string,
  params: { fullName?: string; passwordHash?: string },
  client?: Queryable,
) {
  const updates: string[] = [];
  const values: string[] = [];

  if (params.fullName !== undefined) {
    values.push(params.fullName);
    updates.push(`full_name = $${values.length}`);
  }

  if (params.passwordHash !== undefined) {
    values.push(params.passwordHash);
    updates.push(`password_hash = $${values.length}`);
  }

  values.push(userId);

  const result = await db(client).query<UserRecord>(
    `UPDATE users
     SET ${updates.join(', ')}
     WHERE id = $${values.length}
     RETURNING
       id,
       institution_id AS "institutionId",
       email,
       full_name AS "fullName",
       role,
       is_active AS "isActive",
       is_email_verified AS "isEmailVerified",
       oauth_provider AS "oauthProvider",
       oauth_subject AS "oauthSubject",
       last_login_at AS "lastLoginAt",
       created_at AS "createdAt",
       updated_at AS "updatedAt",
       deleted_at AS "deletedAt",
       created_by AS "createdBy",
       updated_by AS "updatedBy"`,
    values,
  );

  return result.rows[0] ?? null;
}

export async function updateManagedUser(
  userId: string,
  params: {
    fullName?: string;
    role?: 'admin' | 'staff' | 'student';
    isActive?: boolean;
    actorId: string;
  },
  client?: Queryable,
) {
  const updates: string[] = [];
  const values: Array<string | boolean> = [];

  if (params.fullName !== undefined) {
    values.push(params.fullName);
    updates.push(`full_name = $${values.length}`);
  }

  if (params.role !== undefined) {
    values.push(params.role);
    updates.push(`role = $${values.length}`);
  }

  if (params.isActive !== undefined) {
    values.push(params.isActive);
    updates.push(`is_active = $${values.length}`);
  }

  values.push(params.actorId);
  updates.push(`updated_by = $${values.length}`);

  values.push(userId);

  const result = await db(client).query<UserRecord>(
    `UPDATE users
     SET ${updates.join(', ')}
     WHERE id = $${values.length}
     RETURNING
       id,
       institution_id AS "institutionId",
       email,
       full_name AS "fullName",
       role,
       is_active AS "isActive",
       is_email_verified AS "isEmailVerified",
       oauth_provider AS "oauthProvider",
       oauth_subject AS "oauthSubject",
       last_login_at AS "lastLoginAt",
       created_at AS "createdAt",
       updated_at AS "updatedAt",
       deleted_at AS "deletedAt",
       created_by AS "createdBy",
       updated_by AS "updatedBy"`,
    values,
  );

  return result.rows[0] ?? null;
}

export async function softDeleteUser(userId: string, actorId: string, client?: Queryable) {
  const result = await db(client).query<UserRecord>(
    `UPDATE users
     SET deleted_at = NOW(),
         is_active = FALSE,
         updated_by = $1
     WHERE id = $2
       AND deleted_at IS NULL
     RETURNING
       id,
       institution_id AS "institutionId",
       email,
       full_name AS "fullName",
       role,
       is_active AS "isActive",
       is_email_verified AS "isEmailVerified",
       oauth_provider AS "oauthProvider",
       oauth_subject AS "oauthSubject",
       last_login_at AS "lastLoginAt",
       created_at AS "createdAt",
       updated_at AS "updatedAt",
       deleted_at AS "deletedAt",
       created_by AS "createdBy",
       updated_by AS "updatedBy"`,
    [actorId, userId],
  );

  return result.rows[0] ?? null;
}

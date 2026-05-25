import type { PoolClient } from 'pg';

import { pool } from '../../db/pool';
import type { UserRole } from '../../shared/types/common.types';

type Queryable = PoolClient | typeof pool;

export interface AuthUserRecord {
  id: string;
  institutionId: string | null;
  email: string;
  passwordHash: string | null;
  fullName: string;
  role: UserRole;
  isActive: boolean;
  isEmailVerified: boolean;
  deletedAt: Date | null;
  institutionIsActive: boolean;
}

export interface RefreshTokenRecord {
  id: string;
  userId: string;
  expiresAt: Date;
  revokedAt: Date | null;
  email: string;
  fullName: string;
  role: UserRole;
  institutionId: string | null;
  isActive: boolean;
  deletedAt: Date | null;
  institutionIsActive: boolean;
}

export interface InvitationRecord {
  id: string;
  classroomId: string;
  institutionId: string;
  email: string;
  invitedBy: string;
  status: 'pending' | 'accepted' | 'expired' | 'revoked';
  expiresAt: Date;
  acceptedAt: Date | null;
}

interface RefreshTokenInsert {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
}

interface StudentUserInsert {
  institutionId: string;
  email: string;
  passwordHash: string;
  fullName: string;
}

function db(client?: Queryable): Queryable {
  return client ?? pool;
}

const authUserSelect = `
  SELECT
    u.id,
    u.institution_id AS "institutionId",
    u.email,
    u.password_hash AS "passwordHash",
    u.full_name AS "fullName",
    u.role,
    u.is_active AS "isActive",
    u.is_email_verified AS "isEmailVerified",
    u.deleted_at AS "deletedAt",
    COALESCE(i.is_active, TRUE) AS "institutionIsActive"
  FROM users u
  LEFT JOIN institutions i ON i.id = u.institution_id
`;

export async function findUserByEmail(email: string, client?: Queryable) {
  const result = await db(client).query<AuthUserRecord>(
    `${authUserSelect}
     WHERE u.email = $1`,
    [email],
  );

  return result.rows[0] ?? null;
}

export async function findUserById(id: string, client?: Queryable) {
  const result = await db(client).query<AuthUserRecord>(
    `${authUserSelect}
     WHERE u.id = $1`,
    [id],
  );

  return result.rows[0] ?? null;
}

export async function updateLastLoginAt(userId: string, client?: Queryable) {
  await db(client).query(
    `UPDATE users
     SET last_login_at = NOW()
     WHERE id = $1`,
    [userId],
  );
}

export async function updatePasswordHash(
  userId: string,
  passwordHash: string,
  client?: Queryable,
) {
  await db(client).query(
    `UPDATE users
     SET password_hash = $1,
         updated_by = $2
     WHERE id = $2`,
    [passwordHash, userId],
  );
}

export async function insertRefreshToken(params: RefreshTokenInsert, client?: Queryable) {
  await db(client).query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at, ip_address, user_agent)
     VALUES ($1, $2, $3, $4::inet, $5)`,
    [params.userId, params.tokenHash, params.expiresAt, params.ipAddress, params.userAgent],
  );
}

export async function findRefreshTokenByHash(tokenHash: string, client?: Queryable) {
  const result = await db(client).query<RefreshTokenRecord>(
    `SELECT
       rt.id,
       rt.user_id AS "userId",
       rt.expires_at AS "expiresAt",
       rt.revoked_at AS "revokedAt",
       u.email,
       u.full_name AS "fullName",
       u.role,
       u.institution_id AS "institutionId",
       u.is_active AS "isActive",
       u.deleted_at AS "deletedAt",
       COALESCE(i.is_active, TRUE) AS "institutionIsActive"
     FROM refresh_tokens rt
     JOIN users u ON u.id = rt.user_id
     LEFT JOIN institutions i ON i.id = u.institution_id
     WHERE rt.token_hash = $1`,
    [tokenHash],
  );

  return result.rows[0] ?? null;
}

export async function revokeRefreshTokenById(id: string, client?: Queryable) {
  await db(client).query(
    `UPDATE refresh_tokens
     SET revoked_at = NOW()
     WHERE id = $1
       AND revoked_at IS NULL`,
    [id],
  );
}

export async function revokeRefreshTokenByHash(tokenHash: string, client?: Queryable) {
  await db(client).query(
    `UPDATE refresh_tokens
     SET revoked_at = NOW()
     WHERE token_hash = $1
       AND revoked_at IS NULL`,
    [tokenHash],
  );
}

export async function revokeAllRefreshTokensForUser(userId: string, client?: Queryable) {
  await db(client).query(
    `UPDATE refresh_tokens
     SET revoked_at = NOW()
     WHERE user_id = $1
       AND revoked_at IS NULL`,
    [userId],
  );
}

export async function findInvitationByToken(token: string, client?: Queryable) {
  const result = await db(client).query<InvitationRecord>(
    `SELECT
       si.id,
       si.classroom_id AS "classroomId",
       c.institution_id AS "institutionId",
       si.email,
       si.invited_by AS "invitedBy",
       si.status,
       si.expires_at AS "expiresAt",
       si.accepted_at AS "acceptedAt"
     FROM student_invitations si
     JOIN classrooms c ON c.id = si.classroom_id
     WHERE si.token = $1`,
    [token],
  );

  return result.rows[0] ?? null;
}

export async function insertStudentUser(params: StudentUserInsert, client: Queryable) {
  const result = await client.query<{
    id: string;
    institutionId: string;
    email: string;
    fullName: string;
    role: UserRole;
  }>(
    `INSERT INTO users (
       institution_id,
       email,
       password_hash,
       full_name,
       role,
       is_active,
       is_email_verified
     )
     VALUES ($1, $2, $3, $4, 'student', TRUE, TRUE)
     RETURNING
       id,
       institution_id AS "institutionId",
       email,
       full_name AS "fullName",
       role`,
    [params.institutionId, params.email, params.passwordHash, params.fullName],
  );

  return result.rows[0];
}

export async function upsertStudentMembership(
  params: {
    classroomId: string;
    userId: string;
    invitedBy: string | null;
  },
  client: Queryable,
) {
  await client.query(
    `INSERT INTO classroom_members (
       classroom_id,
       user_id,
       role,
       invited_by,
       updated_by,
       removed_at
     )
     VALUES ($1, $2, 'student', $3, $3, NULL)
     ON CONFLICT (classroom_id, user_id)
     DO UPDATE
       SET role = 'student',
           invited_by = EXCLUDED.invited_by,
           updated_by = EXCLUDED.updated_by,
           removed_at = NULL`,
    [params.classroomId, params.userId, params.invitedBy],
  );
}

export async function acceptInvitation(invitationId: string, client: Queryable) {
  await client.query(
    `UPDATE student_invitations
     SET status = 'accepted',
         accepted_at = NOW()
     WHERE id = $1`,
    [invitationId],
  );
}

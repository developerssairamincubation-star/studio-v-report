import { pool } from '../../db/pool';
import type { ClassroomMemberRole } from '../../shared/types/common.types';

export interface ClassroomMemberRecord {
  id: string;
  classroomId: string;
  userId: string;
  role: ClassroomMemberRole;
  joinedAt: Date;
  removedAt: Date | null;
  invitedBy: string | null;
  updatedBy: string | null;
  fullName: string;
  email: string;
  isActive: boolean;
}

export async function getMembership(classroomId: string, userId: string) {
  const result = await pool.query<ClassroomMemberRecord>(
    `SELECT
       cm.id,
       cm.classroom_id AS "classroomId",
       cm.user_id AS "userId",
       cm.role,
       cm.joined_at AS "joinedAt",
       cm.removed_at AS "removedAt",
       cm.invited_by AS "invitedBy",
       cm.updated_by AS "updatedBy",
       u.full_name AS "fullName",
       u.email,
       u.is_active AS "isActive"
     FROM classroom_members cm
     JOIN users u ON u.id = cm.user_id
     WHERE cm.classroom_id = $1
       AND cm.user_id = $2`,
    [classroomId, userId],
  );

  return result.rows[0] ?? null;
}

export async function listActiveMembers(classroomId: string) {
  const result = await pool.query<ClassroomMemberRecord>(
    `SELECT
       cm.id,
       cm.classroom_id AS "classroomId",
       cm.user_id AS "userId",
       cm.role,
       cm.joined_at AS "joinedAt",
       cm.removed_at AS "removedAt",
       cm.invited_by AS "invitedBy",
       cm.updated_by AS "updatedBy",
       u.full_name AS "fullName",
       u.email,
       u.is_active AS "isActive"
     FROM classroom_members cm
     JOIN users u ON u.id = cm.user_id
     WHERE cm.classroom_id = $1
       AND cm.removed_at IS NULL
     ORDER BY cm.role ASC, u.full_name ASC`,
    [classroomId],
  );

  return result.rows;
}

export async function addOrRestoreMember(params: {
  classroomId: string;
  userId: string;
  role: ClassroomMemberRole;
  actorId: string | null;
}) {
  await pool.query(
    `INSERT INTO classroom_members (
       classroom_id,
       user_id,
       role,
       invited_by,
       updated_by,
       removed_at
     )
     VALUES ($1, $2, $3, $4, $4, NULL)
     ON CONFLICT (classroom_id, user_id)
     DO UPDATE
       SET role = EXCLUDED.role,
           invited_by = EXCLUDED.invited_by,
           updated_by = EXCLUDED.updated_by,
           removed_at = NULL`,
    [params.classroomId, params.userId, params.role, params.actorId],
  );

  return getMembership(params.classroomId, params.userId);
}

export async function softRemoveMember(params: {
  classroomId: string;
  userId: string;
  actorId: string;
}) {
  const result = await pool.query<ClassroomMemberRecord>(
    `UPDATE classroom_members
     SET removed_at = NOW(),
         updated_by = $1
     WHERE classroom_id = $2
       AND user_id = $3
       AND removed_at IS NULL
     RETURNING
       id,
       classroom_id AS "classroomId",
       user_id AS "userId",
       role,
       joined_at AS "joinedAt",
       removed_at AS "removedAt",
       invited_by AS "invitedBy",
       updated_by AS "updatedBy",
       ''::text AS "fullName",
       ''::text AS "email",
       TRUE AS "isActive"`,
    [params.actorId, params.classroomId, params.userId],
  );

  return result.rows[0] ?? null;
}

export async function countActiveStudents(classroomId: string) {
  const result = await pool.query<{ total: string }>(
    `SELECT COUNT(*)::text AS total
     FROM classroom_members
     WHERE classroom_id = $1
       AND role = 'student'
       AND removed_at IS NULL`,
    [classroomId],
  );

  return Number.parseInt(result.rows[0]?.total ?? '0', 10);
}

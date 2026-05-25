import { pool } from '../../db/pool';
import type { ClassroomStatus } from '../../shared/types/common.types';

export interface ClassroomRecord {
  id: string;
  coordinatorId: string;
  institutionId: string;
  name: string;
  subjectCode: string | null;
  description: string | null;
  joinCode: string;
  status: ClassroomStatus;
  createdAt: Date;
  updatedAt: Date;
  archivedAt: Date | null;
  createdBy: string | null;
  updatedBy: string | null;
  coordinatorName: string;
  coordinatorEmail: string;
}

const baseClassroomSelect = `
  SELECT
    c.id,
    c.coordinator_id AS "coordinatorId",
    c.institution_id AS "institutionId",
    c.name,
    c.subject_code AS "subjectCode",
    c.description,
    c.join_code AS "joinCode",
    c.status,
    c.created_at AS "createdAt",
    c.updated_at AS "updatedAt",
    c.archived_at AS "archivedAt",
    c.created_by AS "createdBy",
    c.updated_by AS "updatedBy",
    u.full_name AS "coordinatorName",
    u.email AS "coordinatorEmail"
  FROM classrooms c
  JOIN users u ON u.id = c.coordinator_id
`;

export async function findClassroomById(id: string) {
  const result = await pool.query<ClassroomRecord>(
    `${baseClassroomSelect}
     WHERE c.id = $1`,
    [id],
  );

  return result.rows[0] ?? null;
}

export async function findClassroomByJoinCode(joinCode: string) {
  const result = await pool.query<ClassroomRecord>(
    `${baseClassroomSelect}
     WHERE c.join_code = $1`,
    [joinCode],
  );

  return result.rows[0] ?? null;
}

export async function listClassroomsForSuperAdmin(params: {
  limit: number;
  offset: number;
  status?: ClassroomStatus;
}) {
  const values: Array<number | string> = [];
  const conditions: string[] = [];

  if (params.status) {
    values.push(params.status);
    conditions.push(`c.status = $${values.length}`);
  }

  values.push(params.limit, params.offset);
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await pool.query<ClassroomRecord>(
    `${baseClassroomSelect}
     ${where}
     ORDER BY c.name ASC
     LIMIT $${values.length - 1}
     OFFSET $${values.length}`,
    values,
  );

  const countValues = params.status ? [params.status] : [];
  const countWhere = params.status ? 'WHERE c.status = $1' : '';
  const countResult = await pool.query<{ total: string }>(
    `SELECT COUNT(*)::text AS total
     FROM classrooms c
     ${countWhere}`,
    countValues,
  );

  return {
    rows: result.rows,
    total: Number.parseInt(countResult.rows[0]?.total ?? '0', 10),
  };
}

export async function listClassroomsForInstitution(params: {
  institutionId: string;
  limit: number;
  offset: number;
  status?: ClassroomStatus;
}) {
  const values: Array<number | string> = [params.institutionId];
  const conditions = ['c.institution_id = $1'];

  if (params.status) {
    values.push(params.status);
    conditions.push(`c.status = $${values.length}`);
  }

  values.push(params.limit, params.offset);

  const result = await pool.query<ClassroomRecord>(
    `${baseClassroomSelect}
     WHERE ${conditions.join(' AND ')}
     ORDER BY c.name ASC
     LIMIT $${values.length - 1}
     OFFSET $${values.length}`,
    values,
  );

  const countValues = values.slice(0, values.length - 2);
  const countResult = await pool.query<{ total: string }>(
    `SELECT COUNT(*)::text AS total
     FROM classrooms c
     WHERE ${conditions.join(' AND ')}`,
    countValues,
  );

  return {
    rows: result.rows,
    total: Number.parseInt(countResult.rows[0]?.total ?? '0', 10),
  };
}

export async function listClassroomsForStaff(params: {
  userId: string;
  institutionId: string;
  limit: number;
  offset: number;
  status?: ClassroomStatus;
}) {
  const values: Array<number | string> = [params.userId, params.institutionId];
  const conditions = [
    '(c.coordinator_id = $1 OR (cm.role = \'teacher\' AND cm.removed_at IS NULL))',
    'c.institution_id = $2',
  ];

  if (params.status) {
    values.push(params.status);
    conditions.push(`c.status = $${values.length}`);
  }

  values.push(params.limit, params.offset);

  const query = `
    ${baseClassroomSelect}
    LEFT JOIN classroom_members cm
      ON cm.classroom_id = c.id
     AND cm.user_id = $1
     AND cm.removed_at IS NULL
    WHERE ${conditions.join(' AND ')}
    ORDER BY c.name ASC
    LIMIT $${values.length - 1}
    OFFSET $${values.length}
  `;

  const countQuery = `
    SELECT COUNT(DISTINCT c.id)::text AS total
    FROM classrooms c
    LEFT JOIN classroom_members cm
      ON cm.classroom_id = c.id
     AND cm.user_id = $1
     AND cm.removed_at IS NULL
    WHERE ${conditions.join(' AND ')}
  `;

  const result = await pool.query<ClassroomRecord>(query, values);
  const countResult = await pool.query<{ total: string }>(countQuery, values.slice(0, values.length - 2));

  return {
    rows: result.rows,
    total: Number.parseInt(countResult.rows[0]?.total ?? '0', 10),
  };
}

export async function listClassroomsForStudent(params: {
  userId: string;
  institutionId: string;
  limit: number;
  offset: number;
  status?: ClassroomStatus;
}) {
  const values: Array<number | string> = [params.userId, params.institutionId];
  const conditions = [
    'cm.user_id = $1',
    'cm.role = \'student\'',
    'cm.removed_at IS NULL',
    'c.institution_id = $2',
  ];

  if (params.status) {
    values.push(params.status);
    conditions.push(`c.status = $${values.length}`);
  }

  values.push(params.limit, params.offset);

  const query = `
    ${baseClassroomSelect}
    JOIN classroom_members cm
      ON cm.classroom_id = c.id
    WHERE ${conditions.join(' AND ')}
    ORDER BY c.name ASC
    LIMIT $${values.length - 1}
    OFFSET $${values.length}
  `;

  const countQuery = `
    SELECT COUNT(*)::text AS total
    FROM classrooms c
    JOIN classroom_members cm
      ON cm.classroom_id = c.id
    WHERE ${conditions.join(' AND ')}
  `;

  const result = await pool.query<ClassroomRecord>(query, values);
  const countResult = await pool.query<{ total: string }>(countQuery, values.slice(0, values.length - 2));

  return {
    rows: result.rows,
    total: Number.parseInt(countResult.rows[0]?.total ?? '0', 10),
  };
}

export async function createClassroom(params: {
  coordinatorId: string;
  institutionId: string;
  name: string;
  subjectCode: string | null;
  description: string | null;
  joinCode: string;
  actorId: string;
}) {
  const result = await pool.query<ClassroomRecord>(
    `INSERT INTO classrooms (
       coordinator_id,
       institution_id,
       name,
       subject_code,
       description,
       join_code,
       created_by,
       updated_by
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $7)
     RETURNING
       id,
       coordinator_id AS "coordinatorId",
       institution_id AS "institutionId",
       name,
       subject_code AS "subjectCode",
       description,
       join_code AS "joinCode",
       status,
       created_at AS "createdAt",
       updated_at AS "updatedAt",
       archived_at AS "archivedAt",
       created_by AS "createdBy",
       updated_by AS "updatedBy",
       ''::text AS "coordinatorName",
       ''::text AS "coordinatorEmail"`,
    [
      params.coordinatorId,
      params.institutionId,
      params.name,
      params.subjectCode,
      params.description,
      params.joinCode,
      params.actorId,
    ],
  );

  return findClassroomById(result.rows[0].id);
}

export async function updateClassroom(
  id: string,
  params: {
    name?: string;
    subjectCode?: string | null;
    description?: string | null;
    actorId: string;
  },
) {
  const updates: string[] = [];
  const values: Array<string | null> = [];

  if (params.name !== undefined) {
    values.push(params.name);
    updates.push(`name = $${values.length}`);
  }

  if (params.subjectCode !== undefined) {
    values.push(params.subjectCode);
    updates.push(`subject_code = $${values.length}`);
  }

  if (params.description !== undefined) {
    values.push(params.description);
    updates.push(`description = $${values.length}`);
  }

  values.push(params.actorId);
  updates.push(`updated_by = $${values.length}`);
  values.push(id);

  await pool.query(
    `UPDATE classrooms
     SET ${updates.join(', ')}
     WHERE id = $${values.length}`,
    values,
  );

  return findClassroomById(id);
}

export async function updateClassroomStatus(id: string, status: ClassroomStatus, actorId: string) {
  await pool.query(
    `UPDATE classrooms
     SET status = $1,
         updated_by = $2
     WHERE id = $3`,
    [status, actorId, id],
  );

  return findClassroomById(id);
}

export async function resetJoinCode(id: string, joinCode: string, actorId: string) {
  await pool.query(
    `UPDATE classrooms
     SET join_code = $1,
         updated_by = $2
     WHERE id = $3`,
    [joinCode, actorId, id],
  );

  return findClassroomById(id);
}

export interface AvailableTeacherRecord {
  id: string;
  fullName: string;
  email: string;
}

export async function listAvailableTeachersForClassroom(classroomId: string, institutionId: string) {
  const result = await pool.query<AvailableTeacherRecord>(
    `SELECT u.id, u.full_name AS "fullName", u.email
     FROM users u
     WHERE u.institution_id = $1
       AND u.role = 'staff'
       AND u.deleted_at IS NULL
       AND u.is_active = true
       AND u.id NOT IN (
         SELECT c.coordinator_id FROM classrooms c WHERE c.id = $2
       )
       AND u.id NOT IN (
         SELECT cm.user_id
         FROM classroom_members cm
         WHERE cm.classroom_id = $2
           AND cm.role = 'teacher'
           AND cm.removed_at IS NULL
       )
     ORDER BY u.full_name ASC`,
    [institutionId, classroomId],
  );

  return result.rows;
}

import type { PoolClient } from 'pg';

import { pool } from '../../db/pool';

type Queryable = PoolClient | typeof pool;

function db(client?: Queryable) {
  return client ?? pool;
}

export interface InstitutionRecord {
  id: string;
  name: string;
  domain: string | null;
  storageBucketName: string | null;
  currentAcademicYear: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
}

export async function listInstitutions(params: {
  limit: number;
  offset: number;
  isActive?: boolean;
}) {
  const conditions: string[] = [];
  const values: Array<boolean | number> = [];

  if (params.isActive !== undefined) {
    values.push(params.isActive);
    conditions.push(`is_active = $${values.length}`);
  }

  values.push(params.limit, params.offset);
  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await pool.query<InstitutionRecord>(
    `SELECT
       id,
       name,
       domain,
       storage_bucket_name AS "storageBucketName",
       current_academic_year AS "currentAcademicYear",
       is_active AS "isActive",
       created_at AS "createdAt",
       updated_at AS "updatedAt",
       created_by AS "createdBy",
       updated_by AS "updatedBy"
     FROM institutions
     ${whereClause}
     ORDER BY name ASC
     LIMIT $${values.length - 1}
     OFFSET $${values.length}`,
    values,
  );

  const countValues = params.isActive !== undefined ? [params.isActive] : [];
  const countWhere = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countResult = await pool.query<{ total: string }>(
    `SELECT COUNT(*)::text AS total
     FROM institutions
     ${countWhere}`,
    countValues,
  );

  return {
    rows: result.rows,
    total: Number.parseInt(countResult.rows[0]?.total ?? '0', 10),
  };
}

export async function createInstitution(
  params: {
    name: string;
    domain: string | null;
    storageBucketName: string | null;
    actorId: string;
  },
  client?: Queryable,
) {
  const result = await db(client).query<InstitutionRecord>(
    `INSERT INTO institutions (name, domain, storage_bucket_name, created_by, updated_by)
     VALUES ($1, $2, $3, $4, $4)
     RETURNING
       id,
       name,
       domain,
       storage_bucket_name AS "storageBucketName",
       current_academic_year AS "currentAcademicYear",
       is_active AS "isActive",
       created_at AS "createdAt",
       updated_at AS "updatedAt",
       created_by AS "createdBy",
       updated_by AS "updatedBy"`,
    [params.name, params.domain, params.storageBucketName, params.actorId],
  );

  return result.rows[0];
}

export async function findInstitutionById(id: string, client?: Queryable) {
  const result = await db(client).query<InstitutionRecord>(
    `SELECT
       id,
       name,
       domain,
       storage_bucket_name AS "storageBucketName",
       current_academic_year AS "currentAcademicYear",
       is_active AS "isActive",
       created_at AS "createdAt",
       updated_at AS "updatedAt",
       created_by AS "createdBy",
       updated_by AS "updatedBy"
     FROM institutions
     WHERE id = $1`,
    [id],
  );

  return result.rows[0] ?? null;
}

export async function updateInstitution(
  id: string,
  params: {
    name?: string;
    domain?: string | null;
    storageBucketName?: string | null;
    currentAcademicYear?: string | null;
    isActive?: boolean;
    actorId: string;
  },
) {
  const updates: string[] = [];
  const values: Array<string | boolean | null> = [];

  if (params.name !== undefined) {
    values.push(params.name);
    updates.push(`name = $${values.length}`);
  }

  if (params.domain !== undefined) {
    values.push(params.domain);
    updates.push(`domain = $${values.length}`);
  }

  if (params.storageBucketName !== undefined) {
    values.push(params.storageBucketName);
    updates.push(`storage_bucket_name = $${values.length}`);
  }

  if (params.isActive !== undefined) {
    values.push(params.isActive);
    updates.push(`is_active = $${values.length}`);
  }

  if (params.currentAcademicYear !== undefined) {
    values.push(params.currentAcademicYear);
    updates.push(`current_academic_year = $${values.length}`);
  }

  values.push(params.actorId, id);

  const result = await pool.query<InstitutionRecord>(
    `UPDATE institutions
     SET ${updates.join(', ')},
         updated_by = $${values.length - 1}
     WHERE id = $${values.length}
     RETURNING
       id,
       name,
       domain,
       storage_bucket_name AS "storageBucketName",
       current_academic_year AS "currentAcademicYear",
       is_active AS "isActive",
       created_at AS "createdAt",
       updated_at AS "updatedAt",
       created_by AS "createdBy",
       updated_by AS "updatedBy"`,
    values,
  );

  return result.rows[0] ?? null;
}

export async function getInstitutionMetrics(institutionId: string, academicYear?: string) {
  const classroomValues: unknown[] = [institutionId];
  let classroomYearClause = '';

  if (academicYear) {
    classroomValues.push(academicYear);
    classroomYearClause = ` AND academic_year = $${classroomValues.length}`;
  }

  const [usersResult, classroomsResult, assignmentsResult] = await Promise.all([
    pool.query<{
      students: string;
      teachers: string;
      admins: string;
    }>(
      `SELECT
         COUNT(*) FILTER (WHERE role = 'student')::text AS students,
         COUNT(*) FILTER (WHERE role = 'staff')::text AS teachers,
         COUNT(*) FILTER (WHERE role = 'admin')::text AS admins
       FROM users
       WHERE institution_id = $1
         AND deleted_at IS NULL`,
      [institutionId],
    ),
    pool.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total
       FROM classrooms
       WHERE institution_id = $1
         AND status != 'deleted'${classroomYearClause}`,
      classroomValues,
    ),
    pool.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total
       FROM assignments a
       JOIN classrooms c ON c.id = a.classroom_id
       WHERE c.institution_id = $1
         AND c.status != 'deleted'${classroomYearClause}`,
      classroomValues,
    ),
  ]);

  return {
    students: Number.parseInt(usersResult.rows[0]?.students ?? '0', 10),
    teachers: Number.parseInt(usersResult.rows[0]?.teachers ?? '0', 10),
    admins: Number.parseInt(usersResult.rows[0]?.admins ?? '0', 10),
    classrooms: Number.parseInt(classroomsResult.rows[0]?.total ?? '0', 10),
    assignments: Number.parseInt(assignmentsResult.rows[0]?.total ?? '0', 10),
  };
}

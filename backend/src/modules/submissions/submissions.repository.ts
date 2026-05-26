import type { PoolClient } from 'pg';

import { pool } from '../../db/pool';
import type { SubmissionStatus } from '../../shared/types/common.types';

type Queryable = PoolClient | typeof pool;

function db(client?: Queryable) {
  return client ?? pool;
}

export interface SubmissionRecord {
  id: string;
  assignmentId: string;
  studentId: string;
  s3Key: string;
  fileSizeBytes: number | null;
  durationSeconds: number | null;
  mimeType: string | null;
  status: SubmissionStatus;
  errorMessage: string | null;
  retryCount: number;
  submittedAt: Date;
  evaluatedAt: Date | null;
  gradedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  studentName?: string;
  studentEmail?: string;
  finalMarks?: string | null;
}

export interface AssignmentSubmissionStats {
  submitted: number;
  evaluated: number;
  pending: number;
}

const baseSubmissionSelect = `
  SELECT
    s.id,
    s.assignment_id AS "assignmentId",
    s.student_id AS "studentId",
    s.s3_key AS "s3Key",
    s.file_size_bytes::int AS "fileSizeBytes",
    s.duration_seconds AS "durationSeconds",
    s.mime_type AS "mimeType",
    s.status,
    s.error_message AS "errorMessage",
    s.retry_count AS "retryCount",
    s.submitted_at AS "submittedAt",
    s.evaluated_at AS "evaluatedAt",
    s.graded_at AS "gradedAt",
    s.created_at AS "createdAt",
    s.updated_at AS "updatedAt",
    u.full_name AS "studentName",
    u.email AS "studentEmail",
    tg.final_marks AS "finalMarks"
  FROM submissions s
  JOIN users u ON u.id = s.student_id
  LEFT JOIN teacher_grades tg ON tg.submission_id = s.id
`;

export async function findActiveSubmissionByStudent(
  assignmentId: string,
  studentId: string,
  client?: Queryable,
) {
  const result = await db(client).query<SubmissionRecord>(
    `${baseSubmissionSelect}
     WHERE s.assignment_id = $1
       AND s.student_id = $2
       AND s.status NOT IN ('failed')
     ORDER BY s.submitted_at DESC
     LIMIT 1`,
    [assignmentId, studentId],
  );

  return result.rows[0] ?? null;
}

export async function insertSubmission(
  params: {
    assignmentId: string;
    studentId: string;
    s3Key: string;
    mimeType: string;
    fileSizeBytes: number;
  },
  client?: Queryable,
) {
  const result = await db(client).query<{ id: string }>(
    `INSERT INTO submissions (
       assignment_id,
       student_id,
       s3_key,
       mime_type,
       file_size_bytes
     )
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [
      params.assignmentId,
      params.studentId,
      params.s3Key,
      params.mimeType,
      params.fileSizeBytes,
    ],
  );

  return findSubmissionById(result.rows[0].id, client);
}

export async function updateSubmissionStatus(
  id: string,
  status: SubmissionStatus,
  extras: {
    errorMessage?: string;
    evaluatedAt?: Date;
    gradedAt?: Date;
  } = {},
  client?: Queryable,
) {
  const result = await db(client).query<{ id: string }>(
    `UPDATE submissions
     SET status = $2,
         error_message = COALESCE($3, error_message),
         evaluated_at = COALESCE($4, evaluated_at),
         graded_at = COALESCE($5, graded_at),
         updated_at = NOW()
     WHERE id = $1
     RETURNING id`,
    [
      id,
      status,
      extras.errorMessage ?? null,
      extras.evaluatedAt ?? null,
      extras.gradedAt ?? null,
    ],
  );

  if (!result.rows[0]) {
    return null;
  }

  return findSubmissionById(result.rows[0].id, client);
}

export async function deleteOldSubmissions(
  assignmentId: string,
  studentId: string,
  client?: Queryable,
): Promise<string[]> {
  // evaluation_results rows cascade-delete automatically (ON DELETE CASCADE)
  const result = await db(client).query<{ s3Key: string }>(
    `DELETE FROM submissions
     WHERE assignment_id = $1
       AND student_id = $2
       AND status NOT IN ('failed')
     RETURNING s3_key AS "s3Key"`,
    [assignmentId, studentId],
  );
  return result.rows.map((row) => row.s3Key);
}

export async function findSubmissionById(id: string, client?: Queryable) {
  const result = await db(client).query<SubmissionRecord>(
    `${baseSubmissionSelect}
     WHERE s.id = $1`,
    [id],
  );

  return result.rows[0] ?? null;
}

export async function listSubmissionsByAssignment(
  assignmentId: string,
  params: { limit: number; offset: number; status?: SubmissionStatus },
) {
  const conditions = ['s.assignment_id = $1'];
  const values: unknown[] = [assignmentId];

  if (params.status) {
    values.push(params.status);
    conditions.push(`s.status = $${values.length}`);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;
  const [dataResult, countResult] = await Promise.all([
    pool.query<SubmissionRecord>(
      `${baseSubmissionSelect}
       ${where}
       ORDER BY s.submitted_at DESC
       LIMIT $${values.length + 1}
       OFFSET $${values.length + 2}`,
      [...values, params.limit, params.offset],
    ),
    pool.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM submissions s
       ${where}`,
      values,
    ),
  ]);

  return {
    rows: dataResult.rows,
    total: Number.parseInt(countResult.rows[0]?.count ?? '0', 10),
  };
}

export async function countSubmissionStatsByAssignment(assignmentId: string) {
  let result;
  try {
    result = await pool.query<{
      submitted: string;
      evaluated: string;
      pending: string;
    }>(
      `SELECT
         COUNT(*) FILTER (WHERE status NOT IN ('failed'))::text AS submitted,
         COUNT(*) FILTER (WHERE status IN ('evaluated', 'graded'))::text AS evaluated,
         COUNT(*) FILTER (
           WHERE status IN ('pending', 'queued', 'transcribing', 'analyzing', 'scoring')
         )::text AS pending
       FROM submissions
       WHERE assignment_id = $1`,
      [assignmentId],
    );
  } catch (err) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code?: string }).code === '42P01'
    ) {
      return { submitted: 0, evaluated: 0, pending: 0 } satisfies AssignmentSubmissionStats;
    }

    throw err;
  }

  const row = result.rows[0];
  return {
    submitted: Number.parseInt(row?.submitted ?? '0', 10),
    evaluated: Number.parseInt(row?.evaluated ?? '0', 10),
    pending: Number.parseInt(row?.pending ?? '0', 10),
  } satisfies AssignmentSubmissionStats;
}

export async function updateSubmissionRetryCount(id: string, client?: Queryable) {
  await db(client).query(
    `UPDATE submissions
     SET retry_count = retry_count + 1,
         updated_at = NOW()
     WHERE id = $1`,
    [id],
  );
}

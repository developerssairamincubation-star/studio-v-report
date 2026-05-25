import type { PoolClient } from 'pg';

import { pool } from '../../db/pool';

type Queryable = PoolClient | typeof pool;

function db(client?: Queryable) {
  return client ?? pool;
}

export interface GradeRecord {
  id: string;
  submissionId: string;
  teacherId: string;
  finalMarks: string;
  teacherNotes: string | null;
  overrideReason: string | null;
  isAiApproved: boolean;
  exportForTraining: boolean;
  gradedAt: Date;
  createdAt: Date;
  updatedAt: Date;
  teacherName?: string;
}

export interface ClassroomGradeRow {
  submissionId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  assignmentId: string;
  assignmentTitle: string;
  totalMarks: string;
  finalMarks: string | null;
  isAiApproved: boolean | null;
  gradedAt: Date | null;
  aiScore: string | null;
}

const gradeSelect = `
  SELECT
    tg.id,
    tg.submission_id AS "submissionId",
    tg.teacher_id AS "teacherId",
    tg.final_marks AS "finalMarks",
    tg.teacher_notes AS "teacherNotes",
    tg.override_reason AS "overrideReason",
    tg.is_ai_approved AS "isAiApproved",
    tg.export_for_training AS "exportForTraining",
    tg.graded_at AS "gradedAt",
    tg.created_at AS "createdAt",
    tg.updated_at AS "updatedAt",
    u.full_name AS "teacherName"
  FROM teacher_grades tg
  JOIN users u ON u.id = tg.teacher_id
`;

export async function insertGrade(
  params: {
    submissionId: string;
    teacherId: string;
    finalMarks: number;
    teacherNotes?: string;
    overrideReason?: string;
    isAiApproved: boolean;
  },
  client?: Queryable,
) {
  const result = await db(client).query<GradeRecord>(
    `INSERT INTO teacher_grades (
       submission_id,
       teacher_id,
       final_marks,
       teacher_notes,
       override_reason,
       is_ai_approved
     )
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING
       id,
       submission_id AS "submissionId",
       teacher_id AS "teacherId",
       final_marks AS "finalMarks",
       teacher_notes AS "teacherNotes",
       override_reason AS "overrideReason",
       is_ai_approved AS "isAiApproved",
       export_for_training AS "exportForTraining",
       graded_at AS "gradedAt",
       created_at AS "createdAt",
       updated_at AS "updatedAt"`,
    [
      params.submissionId,
      params.teacherId,
      params.finalMarks,
      params.teacherNotes ?? null,
      params.overrideReason ?? null,
      params.isAiApproved,
    ],
  );

  return result.rows[0];
}

export async function findGradeBySubmission(submissionId: string, client?: Queryable) {
  const result = await db(client).query<GradeRecord>(
    `${gradeSelect}
     WHERE tg.submission_id = $1`,
    [submissionId],
  );

  return result.rows[0] ?? null;
}

export async function findGradesByClassroom(
  classroomId: string,
  params: { limit: number; offset: number },
) {
  const [dataResult, countResult] = await Promise.all([
    pool.query<ClassroomGradeRow>(
      `SELECT
         s.id AS "submissionId",
         u.id AS "studentId",
         u.full_name AS "studentName",
         u.email AS "studentEmail",
         a.id AS "assignmentId",
         a.title AS "assignmentTitle",
         a.total_marks::text AS "totalMarks",
         tg.final_marks AS "finalMarks",
         tg.is_ai_approved AS "isAiApproved",
         tg.graded_at AS "gradedAt",
         er.composite_score AS "aiScore"
       FROM submissions s
       JOIN users u ON u.id = s.student_id
       JOIN assignments a ON a.id = s.assignment_id
       LEFT JOIN teacher_grades tg ON tg.submission_id = s.id
       LEFT JOIN evaluation_results er ON er.submission_id = s.id
       WHERE a.classroom_id = $1
         AND s.status NOT IN ('failed', 'pending')
       ORDER BY a.title ASC, u.full_name ASC
       LIMIT $2 OFFSET $3`,
      [classroomId, params.limit, params.offset],
    ),
    pool.query<{ count: string }>(
      `SELECT COUNT(DISTINCT s.id)::text AS count
       FROM submissions s
       JOIN assignments a ON a.id = s.assignment_id
       WHERE a.classroom_id = $1
         AND s.status NOT IN ('failed', 'pending')`,
      [classroomId],
    ),
  ]);

  return {
    rows: dataResult.rows,
    total: Number.parseInt(countResult.rows[0]?.count ?? '0', 10),
  };
}

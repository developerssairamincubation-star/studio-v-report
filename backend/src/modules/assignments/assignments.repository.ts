import type { PoolClient } from 'pg';

import { pool } from '../../db/pool';
import type { AssignmentStatus } from '../../shared/types/common.types';

type Queryable = PoolClient | typeof pool;

function db(client?: Queryable) {
  return client ?? pool;
}

export interface AssignmentRecord {
  id: string;
  classroomId: string;
  createdBy: string;
  updatedBy: string | null;
  title: string;
  description: string;
  totalMarks: number;
  status: AssignmentStatus;
  deadline: Date;
  originalDeadline: Date | null;
  allowResubmission: boolean;
  weightContentRelevance: string;
  weightFactualAccuracy: string;
  weightVisualRelevance: string;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  creatorName: string;
}

const baseAssignmentSelect = `
  SELECT
    a.id,
    a.classroom_id AS "classroomId",
    a.created_by AS "createdBy",
    a.updated_by AS "updatedBy",
    a.title,
    a.description,
    a.total_marks AS "totalMarks",
    a.status,
    a.deadline,
    a.original_deadline AS "originalDeadline",
    a.allow_resubmission AS "allowResubmission",
    a.weight_content_relevance AS "weightContentRelevance",
    a.weight_factual_accuracy AS "weightFactualAccuracy",
    a.weight_visual_relevance AS "weightVisualRelevance",
    a.published_at AS "publishedAt",
    a.created_at AS "createdAt",
    a.updated_at AS "updatedAt",
    u.full_name AS "creatorName"
  FROM assignments a
  JOIN users u ON u.id = a.created_by
`;

export async function listAssignmentsByClassroom(params: {
  classroomId: string;
  publishedOnly: boolean;
}) {
  const values: Array<string | boolean> = [params.classroomId];
  const conditions = ['a.classroom_id = $1'];

  if (params.publishedOnly) {
    values.push('published');
    conditions.push(`a.status = $${values.length}`);
  }

  const result = await pool.query<AssignmentRecord>(
    `${baseAssignmentSelect}
     WHERE ${conditions.join(' AND ')}
     ORDER BY a.deadline ASC`,
    values,
  );

  return result.rows;
}

export async function findAssignmentById(id: string, client?: Queryable) {
  const result = await db(client).query<AssignmentRecord>(
    `${baseAssignmentSelect}
     WHERE a.id = $1`,
    [id],
  );

  return result.rows[0] ?? null;
}

export async function createAssignment(
  params: {
    classroomId: string;
    createdBy: string;
    title: string;
    description: string;
    totalMarks: number;
    deadline: Date;
    allowResubmission: boolean;
    weightContentRelevance: number;
    weightFactualAccuracy: number;
    weightVisualRelevance: number;
  },
  client: Queryable,
) {
  const result = await client.query<AssignmentRecord>(
    `INSERT INTO assignments (
       classroom_id,
       created_by,
       updated_by,
       title,
       description,
       total_marks,
       deadline,
       allow_resubmission,
       weight_content_relevance,
       weight_factual_accuracy,
       weight_visual_relevance
     )
     VALUES ($1, $2, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING
       id,
       classroom_id AS "classroomId",
       created_by AS "createdBy",
       updated_by AS "updatedBy",
       title,
       description,
       total_marks AS "totalMarks",
       status,
       deadline,
       original_deadline AS "originalDeadline",
       allow_resubmission AS "allowResubmission",
       weight_content_relevance AS "weightContentRelevance",
       weight_factual_accuracy AS "weightFactualAccuracy",
       weight_visual_relevance AS "weightVisualRelevance",
       published_at AS "publishedAt",
       created_at AS "createdAt",
       updated_at AS "updatedAt",
       ''::text AS "creatorName"`,
    [
      params.classroomId,
      params.createdBy,
      params.title,
      params.description,
      params.totalMarks,
      params.deadline,
      params.allowResubmission,
      params.weightContentRelevance,
      params.weightFactualAccuracy,
      params.weightVisualRelevance,
    ],
  );

  return result.rows[0];
}

export async function updateAssignmentMetadata(
  id: string,
  params: {
    title?: string;
    description?: string;
    totalMarks?: number;
    allowResubmission?: boolean;
    weightContentRelevance?: number;
    weightFactualAccuracy?: number;
    weightVisualRelevance?: number;
    actorId: string;
  },
) {
  const updates: string[] = [];
  const values: Array<string | number | boolean> = [];

  if (params.title !== undefined) {
    values.push(params.title);
    updates.push(`title = $${values.length}`);
  }

  if (params.description !== undefined) {
    values.push(params.description);
    updates.push(`description = $${values.length}`);
  }

  if (params.totalMarks !== undefined) {
    values.push(params.totalMarks);
    updates.push(`total_marks = $${values.length}`);
  }

  if (params.allowResubmission !== undefined) {
    values.push(params.allowResubmission);
    updates.push(`allow_resubmission = $${values.length}`);
  }

  if (params.weightContentRelevance !== undefined) {
    values.push(params.weightContentRelevance);
    updates.push(`weight_content_relevance = $${values.length}`);
  }

  if (params.weightFactualAccuracy !== undefined) {
    values.push(params.weightFactualAccuracy);
    updates.push(`weight_factual_accuracy = $${values.length}`);
  }

  if (params.weightVisualRelevance !== undefined) {
    values.push(params.weightVisualRelevance);
    updates.push(`weight_visual_relevance = $${values.length}`);
  }

  values.push(params.actorId);
  updates.push(`updated_by = $${values.length}`);
  values.push(id);

  await pool.query(
    `UPDATE assignments
     SET ${updates.join(', ')}
     WHERE id = $${values.length}`,
    values,
  );

  return findAssignmentById(id);
}

export async function updateAssignmentStatus(id: string, status: AssignmentStatus, actorId: string) {
  await pool.query(
    `UPDATE assignments
     SET status = $1,
         updated_by = $2
     WHERE id = $3`,
    [status, actorId, id],
  );

  return findAssignmentById(id);
}

export async function updateAssignmentDeadline(id: string, deadline: Date, actorId: string) {
  await pool.query(
    `UPDATE assignments
     SET deadline = $1,
         updated_by = $2
     WHERE id = $3`,
    [deadline, actorId, id],
  );

  return findAssignmentById(id);
}

export async function deleteAssignment(id: string) {
  const result = await pool.query<{ id: string }>(
    `DELETE FROM assignments
     WHERE id = $1
     RETURNING id`,
    [id],
  );

  return result.rows[0] ?? null;
}

import type { PoolClient } from 'pg';

import { pool } from '../../db/pool';

type Queryable = PoolClient | typeof pool;

function db(client?: Queryable) {
  return client ?? pool;
}

export interface RubricCriterionRecord {
  id: string;
  assignmentId: string;
  name: string;
  description: string | null;
  weightPercentage: string;
  sortOrder: number;
  createdAt: Date;
}

export async function listRubricCriteria(assignmentId: string, client?: Queryable) {
  const result = await db(client).query<RubricCriterionRecord>(
    `SELECT
       id,
       assignment_id AS "assignmentId",
       name,
       description,
       weight_percentage AS "weightPercentage",
       sort_order AS "sortOrder",
       created_at AS "createdAt"
     FROM rubric_criteria
     WHERE assignment_id = $1
     ORDER BY sort_order ASC, created_at ASC`,
    [assignmentId],
  );

  return result.rows;
}

export async function findRubricCriterion(
  assignmentId: string,
  criterionId: string,
  client?: Queryable,
) {
  const result = await db(client).query<RubricCriterionRecord>(
    `SELECT
       id,
       assignment_id AS "assignmentId",
       name,
       description,
       weight_percentage AS "weightPercentage",
       sort_order AS "sortOrder",
       created_at AS "createdAt"
     FROM rubric_criteria
     WHERE assignment_id = $1
       AND id = $2`,
    [assignmentId, criterionId],
  );

  return result.rows[0] ?? null;
}

export async function insertRubricCriterion(
  params: {
    assignmentId: string;
    name: string;
    description: string | null;
    weightPercentage: number;
    sortOrder: number;
  },
  client: Queryable,
) {
  const result = await client.query<RubricCriterionRecord>(
    `INSERT INTO rubric_criteria (
       assignment_id,
       name,
       description,
       weight_percentage,
       sort_order
     )
     VALUES ($1, $2, $3, $4, $5)
     RETURNING
       id,
       assignment_id AS "assignmentId",
       name,
       description,
       weight_percentage AS "weightPercentage",
       sort_order AS "sortOrder",
       created_at AS "createdAt"`,
    [
      params.assignmentId,
      params.name,
      params.description,
      params.weightPercentage,
      params.sortOrder,
    ],
  );

  return result.rows[0];
}

export async function updateRubricCriterion(
  assignmentId: string,
  criterionId: string,
  params: {
    name?: string;
    description?: string | null;
    weightPercentage?: number;
    sortOrder?: number;
  },
  client?: Queryable,
) {
  const updates: string[] = [];
  const values: Array<string | number | null> = [];

  if (params.name !== undefined) {
    values.push(params.name);
    updates.push(`name = $${values.length}`);
  }

  if (params.description !== undefined) {
    values.push(params.description);
    updates.push(`description = $${values.length}`);
  }

  if (params.weightPercentage !== undefined) {
    values.push(params.weightPercentage);
    updates.push(`weight_percentage = $${values.length}`);
  }

  if (params.sortOrder !== undefined) {
    values.push(params.sortOrder);
    updates.push(`sort_order = $${values.length}`);
  }

  values.push(assignmentId, criterionId);

  const result = await db(client).query<RubricCriterionRecord>(
    `UPDATE rubric_criteria
     SET ${updates.join(', ')}
     WHERE assignment_id = $${values.length - 1}
       AND id = $${values.length}
     RETURNING
       id,
       assignment_id AS "assignmentId",
       name,
       description,
       weight_percentage AS "weightPercentage",
       sort_order AS "sortOrder",
       created_at AS "createdAt"`,
    values,
  );

  return result.rows[0] ?? null;
}

export async function deleteRubricCriterion(
  assignmentId: string,
  criterionId: string,
  client?: Queryable,
) {
  const result = await db(client).query<{ id: string }>(
    `DELETE FROM rubric_criteria
     WHERE assignment_id = $1
       AND id = $2
     RETURNING id`,
    [assignmentId, criterionId],
  );

  return result.rows[0] ?? null;
}

export async function deleteRubricByAssignment(assignmentId: string, client: Queryable) {
  await client.query(
    `DELETE FROM rubric_criteria
     WHERE assignment_id = $1`,
    [assignmentId],
  );
}

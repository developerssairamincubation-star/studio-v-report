import type { PoolClient } from 'pg';

import { pool } from '../../db/pool';

type Queryable = PoolClient | typeof pool;

function db(client?: Queryable) {
  return client ?? pool;
}

export interface ScreenshotRecord {
  id: string;
  submissionId: string;
  storageKey: string;
  frameNumber: number;
  capturedAtSeconds: number | null;
  createdAt: Date;
}

export async function insertScreenshots(
  params: Array<{
    submissionId: string;
    storageKey: string;
    frameNumber: number;
    capturedAtSeconds?: number;
  }>,
  client?: Queryable,
): Promise<void> {
  if (params.length === 0) return;

  const values: unknown[] = [];
  const placeholders = params.map((p, i) => {
    const base = i * 4;
    values.push(p.submissionId, p.storageKey, p.frameNumber, p.capturedAtSeconds ?? null);
    return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4})`;
  });

  await db(client).query(
    `INSERT INTO submission_screenshots (submission_id, storage_key, frame_number, captured_at_seconds)
     VALUES ${placeholders.join(', ')}
     ON CONFLICT DO NOTHING`,
    values,
  );
}

export async function findScreenshotsBySubmission(
  submissionId: string,
  client?: Queryable,
): Promise<ScreenshotRecord[]> {
  const result = await db(client).query<ScreenshotRecord>(
    `SELECT
       id,
       submission_id AS "submissionId",
       storage_key AS "storageKey",
       frame_number AS "frameNumber",
       captured_at_seconds::float AS "capturedAtSeconds",
       created_at AS "createdAt"
     FROM submission_screenshots
     WHERE submission_id = $1
     ORDER BY frame_number ASC`,
    [submissionId],
  );

  return result.rows;
}

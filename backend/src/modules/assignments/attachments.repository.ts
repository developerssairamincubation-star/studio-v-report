import { pool } from '../../db/pool';

export interface AttachmentRecord {
  id: string;
  assignmentId: string;
  fileName: string;
  storageKey: string;
  fileSizeBytes: string | null;
  mimeType: string | null;
  uploadedBy: string;
  createdAt: Date;
}

export async function listAttachmentsByAssignment(assignmentId: string) {
  const result = await pool.query<AttachmentRecord>(
    `SELECT
       id,
       assignment_id AS "assignmentId",
       file_name AS "fileName",
       storage_key AS "storageKey",
       file_size_bytes AS "fileSizeBytes",
       mime_type AS "mimeType",
       uploaded_by AS "uploadedBy",
       created_at AS "createdAt"
     FROM assignment_attachments
     WHERE assignment_id = $1
     ORDER BY created_at ASC`,
    [assignmentId],
  );

  return result.rows;
}

export async function findAttachmentById(assignmentId: string, attachmentId: string) {
  const result = await pool.query<AttachmentRecord>(
    `SELECT
       id,
       assignment_id AS "assignmentId",
       file_name AS "fileName",
       storage_key AS "storageKey",
       file_size_bytes AS "fileSizeBytes",
       mime_type AS "mimeType",
       uploaded_by AS "uploadedBy",
       created_at AS "createdAt"
     FROM assignment_attachments
     WHERE assignment_id = $1
       AND id = $2`,
    [assignmentId, attachmentId],
  );

  return result.rows[0] ?? null;
}

export async function insertAttachment(params: {
  id: string;
  assignmentId: string;
  fileName: string;
  storageKey: string;
  fileSizeBytes: number | null;
  mimeType: string | null;
  uploadedBy: string;
}) {
  const result = await pool.query<AttachmentRecord>(
    `INSERT INTO assignment_attachments (
       id,
       assignment_id,
       file_name,
       storage_key,
       file_size_bytes,
       mime_type,
       uploaded_by
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING
       id,
       assignment_id AS "assignmentId",
       file_name AS "fileName",
       storage_key AS "storageKey",
       file_size_bytes AS "fileSizeBytes",
       mime_type AS "mimeType",
       uploaded_by AS "uploadedBy",
       created_at AS "createdAt"`,
    [
      params.id,
      params.assignmentId,
      params.fileName,
      params.storageKey,
      params.fileSizeBytes,
      params.mimeType,
      params.uploadedBy,
    ],
  );

  return result.rows[0];
}

export async function deleteAttachment(assignmentId: string, attachmentId: string) {
  const result = await pool.query<{ id: string }>(
    `DELETE FROM assignment_attachments
     WHERE assignment_id = $1
       AND id = $2
     RETURNING id`,
    [assignmentId, attachmentId],
  );

  return result.rows[0] ?? null;
}

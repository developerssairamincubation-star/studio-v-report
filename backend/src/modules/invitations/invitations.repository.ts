import { pool } from '../../db/pool';

export interface InvitationListRecord {
  id: string;
  classroomId: string;
  email: string;
  status: 'pending' | 'accepted' | 'expired' | 'revoked';
  expiresAt: Date;
  acceptedAt: Date | null;
  invitedBy: string;
  createdAt: Date;
  invitedByName: string;
}

export async function findPendingInvitationByHash(classroomId: string, emailHash: string) {
  const result = await pool.query<{ id: string }>(
    `SELECT id
     FROM student_invitations
     WHERE classroom_id = $1
       AND email_hash = $2
       AND status = 'pending'`,
    [classroomId, emailHash],
  );

  return result.rows[0] ?? null;
}

export async function createInvitation(params: {
  classroomId: string;
  email: string;
  emailHash: string;
  token: string;
  invitedBy: string;
  expiresAt: Date;
}) {
  const result = await pool.query<InvitationListRecord>(
    `INSERT INTO student_invitations (
       classroom_id,
       email,
       email_hash,
       token,
       invited_by,
       expires_at
     )
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING
       id,
       classroom_id AS "classroomId",
       email,
       status,
       expires_at AS "expiresAt",
       accepted_at AS "acceptedAt",
       invited_by AS "invitedBy",
       created_at AS "createdAt",
       ''::text AS "invitedByName"`,
    [params.classroomId, params.email, params.emailHash, params.token, params.invitedBy, params.expiresAt],
  );

  return result.rows[0];
}

export async function listInvitationsByClassroom(classroomId: string) {
  const result = await pool.query<InvitationListRecord>(
    `SELECT
       si.id,
       si.classroom_id AS "classroomId",
       si.email,
       si.status,
       si.expires_at AS "expiresAt",
       si.accepted_at AS "acceptedAt",
       si.invited_by AS "invitedBy",
       si.created_at AS "createdAt",
       u.full_name AS "invitedByName"
     FROM student_invitations si
     JOIN users u ON u.id = si.invited_by
     WHERE si.classroom_id = $1
     ORDER BY si.created_at DESC`,
    [classroomId],
  );

  return result.rows;
}

export async function findInvitationById(id: string) {
  const result = await pool.query<InvitationListRecord & { token: string }>(
    `SELECT
       si.id,
       si.classroom_id AS "classroomId",
       si.email,
       si.status,
       si.expires_at AS "expiresAt",
       si.accepted_at AS "acceptedAt",
       si.invited_by AS "invitedBy",
       si.created_at AS "createdAt",
       si.token,
       u.full_name AS "invitedByName"
     FROM student_invitations si
     JOIN users u ON u.id = si.invited_by
     WHERE si.id = $1`,
    [id],
  );

  return result.rows[0] ?? null;
}

export async function revokeInvitation(id: string) {
  const result = await pool.query<InvitationListRecord>(
    `UPDATE student_invitations
     SET status = 'revoked'
     WHERE id = $1
       AND status = 'pending'
     RETURNING
       id,
       classroom_id AS "classroomId",
       email,
       status,
       expires_at AS "expiresAt",
       accepted_at AS "acceptedAt",
       invited_by AS "invitedBy",
       created_at AS "createdAt",
       ''::text AS "invitedByName"`,
    [id],
  );

  return result.rows[0] ?? null;
}

export async function findInvitationByToken(token: string) {
  const result = await pool.query<InvitationListRecord>(
    `SELECT
       si.id,
       si.classroom_id AS "classroomId",
       si.email,
       si.status,
       si.expires_at AS "expiresAt",
       si.accepted_at AS "acceptedAt",
       si.invited_by AS "invitedBy",
       si.created_at AS "createdAt",
       u.full_name AS "invitedByName"
     FROM student_invitations si
     JOIN users u ON u.id = si.invited_by
     WHERE si.token = $1`,
    [token],
  );

  return result.rows[0] ?? null;
}

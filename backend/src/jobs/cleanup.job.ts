import { pool } from '../db/pool';
import { logger } from '../config/logger';

export async function closePublishedAssignmentsPastDeadline() {
  const result = await pool.query(
    `UPDATE assignments
     SET status = 'closed'
     WHERE status = 'published'
       AND deadline < NOW()`,
  );

  return result.rowCount ?? 0;
}

export async function runNightlyCleanup(): Promise<void> {
  logger.info('Starting nightly cleanup job');

  await pool.query(
    `UPDATE student_invitations
     SET status = 'expired'
     WHERE status = 'pending'
       AND expires_at < NOW()`,
  );

  await pool.query(
    `DELETE FROM refresh_tokens
     WHERE expires_at < NOW() - INTERVAL '30 days'`,
  );

  await pool.query(
    `UPDATE users
     SET email = 'deleted_' || id || '@deleted.videoeval.com',
         full_name = 'Deleted User',
         password_hash = NULL,
         oauth_subject = NULL,
         last_login_at = NULL
     WHERE deleted_at < NOW() - INTERVAL '30 days'
       AND email NOT LIKE 'deleted_%@deleted.videoeval.com'`,
  );

  await closePublishedAssignmentsPastDeadline();
  logger.info('Nightly cleanup complete');
}

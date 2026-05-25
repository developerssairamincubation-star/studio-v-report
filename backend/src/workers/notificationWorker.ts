import { Worker, type Job } from 'bullmq';

import { config } from '../config/app.config';
import { logger } from '../config/logger';
import { bullMqConnection } from '../config/redis.config';
import { pool } from '../db/pool';
import { findAssignmentById } from '../modules/assignments/assignments.repository';
import { insertNotification } from '../modules/notifications/notifications.repository';
import { findSubmissionById } from '../modules/submissions/submissions.repository';
import type { NotificationJobData } from '../queues/notification.queue';
import { sendEmail } from '../shared/email/email.service';
import {
  buildEvaluationCompleteEmail,
  buildGradePublishedEmail,
  buildSubmissionReceivedEmail,
} from '../shared/email/email.templates';

async function sendEmailSafely(message: Parameters<typeof sendEmail>[0]) {
  try {
    await sendEmail(message);
  } catch (err) {
    logger.warn({ err, to: message.to }, 'Notification email delivery failed');
  }
}

const worker = new Worker<NotificationJobData>(
  'notifications',
  async (job: Job<NotificationJobData>) => {
    const { type, submissionId, assignmentId, studentId } = job.data;
    const submission = await findSubmissionById(submissionId);
    if (!submission) {
      return;
    }

    const assignment = await findAssignmentById(assignmentId);
    if (!assignment) {
      return;
    }

    const studentResult = await pool.query<{
      full_name: string;
      email: string;
    }>(
      `SELECT full_name, email
       FROM users
       WHERE id = $1`,
      [studentId],
    );
    const student = studentResult.rows[0];
    if (!student) {
      return;
    }

    if (type === 'submission_received') {
      await insertNotification({
        userId: studentId,
        type,
        title: 'Submission received',
        body: `Your video for "${assignment.title}" has been received and is queued for evaluation.`,
        metadata: { submissionId, assignmentId, classroomId: assignment.classroomId },
      });
      await sendEmailSafely({
        to: student.email,
        ...buildSubmissionReceivedEmail({
          fullName: student.full_name,
          assignmentTitle: assignment.title,
        }),
      });
      return;
    }

    if (type === 'evaluation_complete') {
      const teachersResult = await pool.query<{
        id: string;
        full_name: string;
        email: string;
      }>(
        `SELECT u.id, u.full_name, u.email
         FROM classroom_members cm
         JOIN users u ON u.id = cm.user_id
         WHERE cm.classroom_id = $1
           AND cm.role = 'teacher'
           AND cm.removed_at IS NULL
         UNION
         SELECT u.id, u.full_name, u.email
         FROM classrooms c
         JOIN users u ON u.id = c.coordinator_id
         WHERE c.id = $1`,
        [assignment.classroomId],
      );

      for (const teacher of teachersResult.rows) {
        await insertNotification({
          userId: teacher.id,
          type,
          title: 'AI evaluation ready',
          body: `AI has evaluated ${student.full_name}'s submission for "${assignment.title}". Review it now.`,
          metadata: { submissionId, assignmentId, studentId, classroomId: assignment.classroomId },
        });
        await sendEmailSafely({
          to: teacher.email,
          ...buildEvaluationCompleteEmail({
            teacherName: teacher.full_name,
            studentName: student.full_name,
            assignmentTitle: assignment.title,
          }),
        });
      }
      return;
    }

    if (type === 'grade_published') {
      await insertNotification({
        userId: studentId,
        type,
        title: 'Your grade is available',
        body: `Your final mark for "${assignment.title}" has been published.`,
        metadata: { submissionId, assignmentId, classroomId: assignment.classroomId },
      });
      await sendEmailSafely({
        to: student.email,
        ...buildGradePublishedEmail({
          fullName: student.full_name,
          assignmentTitle: assignment.title,
        }),
      });
    }
  },
  {
    connection: bullMqConnection,
    concurrency: config.NOTIFY_QUEUE_CONCURRENCY,
  },
);

worker.on('failed', (job, err) => {
  logger.error({ jobId: job?.id, err }, 'Notification job failed');
});

export { worker as notificationWorker };

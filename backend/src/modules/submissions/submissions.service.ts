import { config } from '../../config/app.config';
import { buildSubmissionStorageKey, createUploadUrl, createDownloadUrl, deleteFromS3 } from '../../config/s3.config';
import { withTransaction } from '../../db/transaction';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../shared/errors';
import { sanitizeFileName } from '../../shared/utils/crypto.util';
import type { AuthenticatedUser, SubmissionStatus } from '../../shared/types/common.types';
import { findAssignmentById } from '../assignments/assignments.repository';
import { getClassroomAccessContext } from '../classrooms/classrooms.service';
import { evaluationQueue } from '../../queues/evaluation.queue';
import { notificationQueue } from '../../queues/notification.queue';
import {
  deleteOldSubmissions,
  findActiveSubmissionByStudent,
  findSubmissionById,
  insertSubmission,
  listSubmissionsByAssignment,
  updateSubmissionStatus,
} from './submissions.repository';

async function getAssignmentContext(assignmentId: string, actor: AuthenticatedUser) {
  const assignment = await findAssignmentById(assignmentId);

  if (!assignment) {
    throw new NotFoundError('Assignment not found');
  }

  const classroomContext = await getClassroomAccessContext(assignment.classroomId, actor);
  if (!classroomContext.canView) {
    throw new ForbiddenError('You are not allowed to access this assignment');
  }

  return { assignment, classroomContext };
}

function assertStudentCanSubmit(
  actor: AuthenticatedUser,
  context: Awaited<ReturnType<typeof getAssignmentContext>>,
) {
  if (actor.role !== 'student' || !context.classroomContext.isStudent) {
    throw new ForbiddenError('Only enrolled students can submit videos');
  }
}

function assertStaffCanReview(context: Awaited<ReturnType<typeof getAssignmentContext>>) {
  if (
    !context.classroomContext.isSuperAdmin &&
    !context.classroomContext.isInstitutionAdmin &&
    !context.classroomContext.isCoordinator &&
    !context.classroomContext.isTeacher
  ) {
    throw new ForbiddenError('Staff access required');
  }
}

export async function requestSubmissionUploadUrl(
  actor: AuthenticatedUser,
  assignmentId: string,
  payload: { fileName: string; mimeType: string; fileSizeBytes: number },
) {
  const context = await getAssignmentContext(assignmentId, actor);
  assertStudentCanSubmit(actor, context);

  if (context.assignment.status !== 'published') {
    throw new BadRequestError('Assignment is not accepting submissions');
  }

  if (Date.now() > new Date(context.assignment.deadline).getTime()) {
    throw new BadRequestError('The submission deadline has passed');
  }

  const existing = await findActiveSubmissionByStudent(assignmentId, actor.id);

  if (existing?.status === 'graded') {
    throw new BadRequestError('Your submission has been graded. No further uploads are permitted.');
  }

  if (existing && !context.assignment.allowResubmission) {
    throw new BadRequestError('You have already submitted for this assignment');
  }

  let oldS3Keys: string[] = [];

  const result = await withTransaction(async (client) => {
    if (existing && context.assignment.allowResubmission) {
      oldS3Keys = await deleteOldSubmissions(assignmentId, actor.id, client);
    }

    const s3Key = buildSubmissionStorageKey({
      institutionId: context.classroomContext.classroom.institutionId,
      assignmentId,
      studentId: actor.id,
      fileName: sanitizeFileName(payload.fileName),
    });

    const submission = await insertSubmission(
      {
        assignmentId,
        studentId: actor.id,
        s3Key,
        mimeType: payload.mimeType,
        fileSizeBytes: payload.fileSizeBytes,
      },
      client,
    );

    if (!submission) {
      throw new Error('Unable to create submission');
    }

    const uploadUrl = await createUploadUrl({
      bucket: config.AWS_S3_BUCKET,
      key: s3Key,
      mimeType: payload.mimeType,
    });

    return {
      submissionId: submission.id,
      uploadUrl,
      s3Key,
      expiresIn: config.PRESIGNED_UPLOAD_EXPIRY_SECONDS,
    };
  });

  // Best-effort S3 cleanup after the DB transaction has committed.
  // Failures here are non-fatal — the student's new submission is already recorded.
  await Promise.allSettled(
    oldS3Keys.map((key) => deleteFromS3({ bucket: config.AWS_S3_BUCKET, key })),
  );

  return result;
}

export async function confirmSubmissionUpload(
  actor: AuthenticatedUser,
  assignmentId: string,
  submissionId: string,
) {
  const context = await getAssignmentContext(assignmentId, actor);
  assertStudentCanSubmit(actor, context);

  const submission = await findSubmissionById(submissionId);
  if (!submission || submission.assignmentId !== assignmentId) {
    throw new NotFoundError('Submission not found');
  }

  if (submission.studentId !== actor.id) {
    throw new ForbiddenError('Access denied');
  }

  if (submission.status !== 'pending') {
    throw new BadRequestError('Submission has already been confirmed');
  }

  const updated = await updateSubmissionStatus(submissionId, 'queued');

  await evaluationQueue.add('evaluate', { submissionId });
  await notificationQueue.add('submission_received', {
    type: 'submission_received',
    submissionId,
    assignmentId,
    studentId: actor.id,
  });

  return updated;
}

export async function getSubmissionDetail(actor: AuthenticatedUser, submissionId: string) {
  const submission = await findSubmissionById(submissionId);
  if (!submission) {
    throw new NotFoundError('Submission not found');
  }

  const context = await getAssignmentContext(submission.assignmentId, actor);

  if (actor.role === 'student') {
    if (submission.studentId !== actor.id || !context.classroomContext.isStudent) {
      throw new ForbiddenError('Access denied');
    }
  } else {
    assertStaffCanReview(context);
  }

  return submission;
}

export async function listAssignmentSubmissions(
  actor: AuthenticatedUser,
  assignmentId: string,
  params: { limit: number; offset: number; status?: SubmissionStatus },
) {
  const context = await getAssignmentContext(assignmentId, actor);
  assertStaffCanReview(context);

  return listSubmissionsByAssignment(assignmentId, params);
}

export async function getMySubmission(actor: AuthenticatedUser, assignmentId: string) {
  const context = await getAssignmentContext(assignmentId, actor);
  assertStudentCanSubmit(actor, context);

  return findActiveSubmissionByStudent(assignmentId, actor.id);
}

export async function getSubmissionVideoUrl(actor: AuthenticatedUser, submissionId: string) {
  const submission = await findSubmissionById(submissionId);
  if (!submission) {
    throw new NotFoundError('Submission not found');
  }

  const context = await getAssignmentContext(submission.assignmentId, actor);

  if (actor.role === 'student') {
    if (submission.studentId !== actor.id || !context.classroomContext.isStudent) {
      throw new ForbiddenError('Access denied');
    }
  } else {
    assertStaffCanReview(context);
  }

  const videoUrl = await createDownloadUrl({
    bucket: config.AWS_S3_BUCKET,
    key: submission.s3Key,
  });

  return {
    videoUrl,
    expiresIn: config.PRESIGNED_DOWNLOAD_EXPIRY_SECONDS,
  };
}

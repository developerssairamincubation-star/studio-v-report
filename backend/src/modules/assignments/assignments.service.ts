import crypto from 'crypto';

import { config } from '../../config/app.config';
import {
  buildAttachmentStorageKey,
  createDownloadUrl,
  createUploadUrl,
} from '../../config/s3.config';
import { withTransaction } from '../../db/transaction';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../shared/errors';
import { sanitizeFileName, sanitizeText } from '../../shared/utils/crypto.util';
import type { AssignmentStatus, AuthenticatedUser } from '../../shared/types/common.types';
import { countActiveStudents, listActiveMembers } from '../classroom-members/members.repository';
import { sendEmail } from '../../shared/email/email.service';
import { buildAssignmentPublishedEmail } from '../../shared/email/email.templates';
import { logger } from '../../config/logger';
import { getClassroomAccessContext, assertTeacherOrCoordinatorAccess } from '../classrooms/classrooms.service';
import { findInstitutionById } from '../institutions/institutions.repository';
import { findUserById } from '../users/users.repository';
import { countSubmissionStatsByAssignment } from '../submissions/submissions.repository';
import {
  deleteAttachment,
  findAttachmentById,
  insertAttachment,
  listAttachmentsByAssignment,
} from './attachments.repository';
import {
  createAssignment,
  deleteAssignment,
  findAssignmentById,
  listAssignmentsByClassroom,
  updateAssignmentDeadline,
  updateAssignmentMetadata,
  updateAssignmentStatus,
} from './assignments.repository';
import {
  deleteRubricByAssignment,
  deleteRubricCriterion,
  findRubricCriterion,
  insertRubricCriterion,
  listRubricCriteria,
  updateRubricCriterion,
} from './rubric.repository';

const VALID_TRANSITIONS: Record<AssignmentStatus, AssignmentStatus[]> = {
  draft: ['published'],
  published: ['draft', 'closed', 'archived'],
  closed: ['archived'],
  archived: [],
};

export function buildGeminiRubricJson(
  criteria: Array<{
    id: string;
    name: string;
    description: string | null;
    weightPercentage: string | number;
    sortOrder: number;
  }>,
) {
  return JSON.stringify(
    criteria
      .slice()
      .sort((left, right) => left.sortOrder - right.sortOrder)
      .map((criterion) => ({
        criterion_id: criterion.id,
        name: criterion.name,
        weight: Number(criterion.weightPercentage),
        instructions:
          criterion.description ?? `Evaluate the student's coverage of: ${criterion.name}`,
      })),
  );
}

async function getAssignmentContext(assignmentId: string, actor: AuthenticatedUser) {
  const assignment = await findAssignmentById(assignmentId);

  if (!assignment) {
    throw new NotFoundError('Assignment not found');
  }

  const classroomContext = await getClassroomAccessContext(assignment.classroomId, actor);
  if (!classroomContext.canView) {
    throw new ForbiddenError('You are not allowed to access this assignment');
  }

  if (actor.role === 'student' && assignment.status !== 'published') {
    throw new ForbiddenError('Students can only access published assignments');
  }

  return {
    assignment,
    classroomContext,
  };
}

function ensureAssignmentEditor(
  actor: AuthenticatedUser,
  context: Awaited<ReturnType<typeof getAssignmentContext>>,
) {
  const { assignment, classroomContext } = context;

  if (
    !classroomContext.isSuperAdmin &&
    !classroomContext.isCoordinator &&
    assignment.createdBy !== actor.id
  ) {
    throw new ForbiddenError('Only the assignment creator or classroom coordinator can edit this assignment');
  }
}

function ensureAssignmentTeacherAccess(context: Awaited<ReturnType<typeof getAssignmentContext>>) {
  if (
    !context.classroomContext.isSuperAdmin &&
    !context.classroomContext.isCoordinator &&
    !context.classroomContext.isTeacher
  ) {
    throw new ForbiddenError('Teacher or coordinator access required');
  }
}

function ensureDraftAssignment(assignmentStatus: AssignmentStatus) {
  if (assignmentStatus !== 'draft') {
    throw new ConflictError('Rubric can only be modified while assignment is in draft state');
  }
}

function ensureValidTransition(current: AssignmentStatus, next: AssignmentStatus) {
  if (!VALID_TRANSITIONS[current]?.includes(next)) {
    throw new BadRequestError(`Cannot transition assignment from '${current}' to '${next}'`);
  }
}

export async function listAssignments(actor: AuthenticatedUser, classroomId: string) {
  const classroomContext = await getClassroomAccessContext(classroomId, actor);

  if (!classroomContext.canView) {
    throw new ForbiddenError('You are not allowed to access this classroom');
  }

  const publishedOnly = actor.role === 'student';
  return listAssignmentsByClassroom({
    classroomId,
    publishedOnly,
  });
}

export async function createAssignmentRecord(
  actor: AuthenticatedUser,
  classroomId: string,
  body: {
    title: string;
    description: string;
    totalMarks: number;
    deadline: string;
    allowResubmission: boolean;
    weightContentRelevance: number;
    weightFactualAccuracy: number;
    weightVisualRelevance: number;
    rubricCriteria: Array<{
      name: string;
      description?: string | null;
      weightPercentage: number;
      sortOrder: number;
    }>;
  },
) {
  const classroomContext = await assertTeacherOrCoordinatorAccess(classroomId, actor);

  if (classroomContext.classroom.status !== 'active') {
    throw new BadRequestError('Assignments can only be created in active classrooms');
  }

  return withTransaction(async (client) => {
    const assignment = await createAssignment(
      {
        classroomId,
        createdBy: actor.id,
        title: body.title,
        description: sanitizeText(body.description),
        totalMarks: body.totalMarks,
        deadline: new Date(body.deadline),
        allowResubmission: body.allowResubmission,
        weightContentRelevance: body.weightContentRelevance,
        weightFactualAccuracy: body.weightFactualAccuracy,
        weightVisualRelevance: body.weightVisualRelevance,
      },
      client,
    );

    for (const criterion of body.rubricCriteria) {
      await insertRubricCriterion(
        {
          assignmentId: assignment.id,
          name: criterion.name,
          description: criterion.description ?? null,
          weightPercentage: criterion.weightPercentage,
          sortOrder: criterion.sortOrder,
        },
        client,
      );
    }

    return findAssignmentById(assignment.id, client);
  });
}

export async function getAssignmentDetail(actor: AuthenticatedUser, assignmentId: string) {
  const context = await getAssignmentContext(assignmentId, actor);
  const rubricCriteria = await listRubricCriteria(assignmentId);
  const attachments = await listAttachmentsByAssignment(assignmentId);

  const response: Record<string, unknown> = {
    ...context.assignment,
    weights: {
      contentRelevance: Number(context.assignment.weightContentRelevance),
      factualAccuracy: Number(context.assignment.weightFactualAccuracy),
      visualRelevance: Number(context.assignment.weightVisualRelevance),
    },
    rubricCriteria,
    attachments,
    geminiRubricJson: buildGeminiRubricJson(rubricCriteria),
  };

  if (actor.role !== 'student') {
    const totalStudents = await countActiveStudents(context.assignment.classroomId);
    const stats = await countSubmissionStatsByAssignment(assignmentId);
    response.submissionStats = {
      total: totalStudents,
      submitted: stats.submitted,
      evaluated: stats.evaluated,
      pending: stats.pending,
      notSubmitted: Math.max(0, totalStudents - stats.submitted),
    };
  }

  return response;
}

export async function patchAssignment(
  actor: AuthenticatedUser,
  assignmentId: string,
  body: {
    title?: string;
    description?: string;
    totalMarks?: number;
    allowResubmission?: boolean;
    weightContentRelevance?: number;
    weightFactualAccuracy?: number;
    weightVisualRelevance?: number;
  },
) {
  const context = await getAssignmentContext(assignmentId, actor);
  ensureAssignmentEditor(actor, context);

  const assignment = await updateAssignmentMetadata(assignmentId, {
    ...body,
    description: body.description ? sanitizeText(body.description) : undefined,
    actorId: actor.id,
  });

  if (!assignment) {
    throw new NotFoundError('Assignment not found');
  }

  return assignment;
}

export async function transitionAssignmentStatus(
  actor: AuthenticatedUser,
  assignmentId: string,
  status: AssignmentStatus,
) {
  const context = await getAssignmentContext(assignmentId, actor);
  ensureAssignmentEditor(actor, context);
  ensureValidTransition(context.assignment.status, status);

  const assignment = await updateAssignmentStatus(assignmentId, status, actor.id);
  if (!assignment) {
    throw new NotFoundError('Assignment not found');
  }

  if (status === 'published') {
    const members = await listActiveMembers(context.assignment.classroomId);
    const students = members.filter((member) => member.role === 'student' && member.isActive);
    const teacher = await findUserById(actor.id);
    const deadlineLabel = new Date(assignment.deadline).toUTCString();

    await Promise.all(
      students.map(async (student) => {
        try {
          const template = buildAssignmentPublishedEmail({
            fullName: student.fullName,
            assignmentTitle: assignment.title,
            teacherName: teacher?.fullName ?? 'Your teacher',
            classroomName: context.classroomContext.classroom.name,
            deadline: deadlineLabel,
          });
          await sendEmail({
            to: student.email,
            subject: template.subject,
            text: template.text,
            html: template.html,
          });
        } catch (error) {
          logger.error(
            { err: error, studentId: student.userId, assignmentId },
            'Failed to send assignment published email',
          );
        }
      }),
    );
  }

  return assignment;
}

export async function extendAssignmentDeadline(
  actor: AuthenticatedUser,
  assignmentId: string,
  deadline: string,
) {
  const context = await getAssignmentContext(assignmentId, actor);
  ensureAssignmentTeacherAccess(context);

  const assignment = await updateAssignmentDeadline(assignmentId, new Date(deadline), actor.id);

  if (!assignment) {
    throw new NotFoundError('Assignment not found');
  }

  return assignment;
}

export async function removeAssignment(actor: AuthenticatedUser, assignmentId: string) {
  const context = await getAssignmentContext(assignmentId, actor);

  if (!context.classroomContext.isCoordinator && !context.classroomContext.isSuperAdmin) {
    throw new ForbiddenError('Only the classroom coordinator can delete assignments');
  }

  const deleted = await deleteAssignment(assignmentId);

  if (!deleted) {
    throw new NotFoundError('Assignment not found');
  }

  return { deleted: true };
}

export async function listRubric(actor: AuthenticatedUser, assignmentId: string) {
  await getAssignmentContext(assignmentId, actor);
  return listRubricCriteria(assignmentId);
}

export async function addRubricCriterionRecord(
  actor: AuthenticatedUser,
  assignmentId: string,
  body: {
    name: string;
    description?: string | null;
    weightPercentage: number;
    sortOrder: number;
  },
) {
  const context = await getAssignmentContext(assignmentId, actor);
  ensureAssignmentTeacherAccess(context);
  ensureDraftAssignment(context.assignment.status);

  return withTransaction(async (client) =>
    insertRubricCriterion(
      {
        assignmentId,
        name: body.name,
        description: body.description ?? null,
        weightPercentage: body.weightPercentage,
        sortOrder: body.sortOrder,
      },
      client,
    ),
  );
}

export async function patchRubricCriterionRecord(
  actor: AuthenticatedUser,
  assignmentId: string,
  criterionId: string,
  body: {
    name?: string;
    description?: string | null;
    weightPercentage?: number;
    sortOrder?: number;
  },
) {
  const context = await getAssignmentContext(assignmentId, actor);
  ensureAssignmentTeacherAccess(context);
  ensureDraftAssignment(context.assignment.status);

  const existing = await findRubricCriterion(assignmentId, criterionId);
  if (!existing) {
    throw new NotFoundError('Rubric criterion not found');
  }

  const updated = await updateRubricCriterion(assignmentId, criterionId, body);
  if (!updated) {
    throw new NotFoundError('Rubric criterion not found');
  }

  return updated;
}

export async function removeRubricCriterionRecord(
  actor: AuthenticatedUser,
  assignmentId: string,
  criterionId: string,
) {
  const context = await getAssignmentContext(assignmentId, actor);
  ensureAssignmentTeacherAccess(context);
  ensureDraftAssignment(context.assignment.status);

  const deleted = await deleteRubricCriterion(assignmentId, criterionId);
  if (!deleted) {
    throw new NotFoundError('Rubric criterion not found');
  }

  return { deleted: true };
}

export async function replaceRubric(
  actor: AuthenticatedUser,
  assignmentId: string,
  criteria: Array<{
    name: string;
    description?: string | null;
    weightPercentage: number;
    sortOrder: number;
  }>,
) {
  const context = await getAssignmentContext(assignmentId, actor);
  ensureAssignmentTeacherAccess(context);
  ensureDraftAssignment(context.assignment.status);

  return withTransaction(async (client) => {
    await deleteRubricByAssignment(assignmentId, client);

    for (const criterion of criteria) {
      await insertRubricCriterion(
        {
          assignmentId,
          name: criterion.name,
          description: criterion.description ?? null,
          weightPercentage: criterion.weightPercentage,
          sortOrder: criterion.sortOrder,
        },
        client,
      );
    }

    return listRubricCriteria(assignmentId, client);
  });
}

async function resolveStorageBucket(institutionId: string) {
  const institution = await findInstitutionById(institutionId);
  if (!institution) {
    throw new NotFoundError('Institution not found');
  }

  return institution.storageBucketName ?? config.AWS_S3_BUCKET;
}

export async function listAttachments(actor: AuthenticatedUser, assignmentId: string) {
  await getAssignmentContext(assignmentId, actor);
  return listAttachmentsByAssignment(assignmentId);
}

export async function createAttachmentUploadUrl(
  actor: AuthenticatedUser,
  assignmentId: string,
  body: {
    fileName: string;
    mimeType?: string | null;
    fileSizeBytes?: number | null;
  },
) {
  const context = await getAssignmentContext(assignmentId, actor);
  ensureAssignmentTeacherAccess(context);

  const attachmentId = crypto.randomUUID();
  const fileName = sanitizeFileName(body.fileName);
  const bucket = await resolveStorageBucket(context.classroomContext.classroom.institutionId);
  const storageKey = buildAttachmentStorageKey({
    institutionId: context.classroomContext.classroom.institutionId,
    assignmentId,
    attachmentId,
    fileName,
  });

  const uploadUrl = await createUploadUrl({
    bucket,
    key: storageKey,
    mimeType: body.mimeType ?? null,
  });

  return {
    attachmentId,
    uploadUrl,
    storageKey,
    expiresIn: config.PRESIGNED_UPLOAD_EXPIRY_SECONDS,
    fileSizeBytes: body.fileSizeBytes ?? null,
  };
}

export async function confirmAttachmentUpload(
  actor: AuthenticatedUser,
  assignmentId: string,
  attachmentId: string,
  body: {
    fileName: string;
    storageKey: string;
    mimeType?: string | null;
    fileSizeBytes?: number | null;
  },
) {
  const context = await getAssignmentContext(assignmentId, actor);
  ensureAssignmentTeacherAccess(context);

  return insertAttachment({
    id: attachmentId,
    assignmentId,
    fileName: sanitizeFileName(body.fileName),
    storageKey: body.storageKey,
    fileSizeBytes: body.fileSizeBytes ?? null,
    mimeType: body.mimeType ?? null,
    uploadedBy: actor.id,
  });
}

export async function createAttachmentDownloadUrl(
  actor: AuthenticatedUser,
  assignmentId: string,
  attachmentId: string,
) {
  const context = await getAssignmentContext(assignmentId, actor);
  const attachment = await findAttachmentById(assignmentId, attachmentId);

  if (!attachment) {
    throw new NotFoundError('Attachment not found');
  }

  const bucket = await resolveStorageBucket(context.classroomContext.classroom.institutionId);
  const downloadUrl = await createDownloadUrl({
    bucket,
    key: attachment.storageKey,
  });

  return {
    id: attachment.id,
    fileName: attachment.fileName,
    downloadUrl,
    expiresIn: config.PRESIGNED_DOWNLOAD_EXPIRY_SECONDS,
  };
}

export async function removeAttachment(
  actor: AuthenticatedUser,
  assignmentId: string,
  attachmentId: string,
) {
  const context = await getAssignmentContext(assignmentId, actor);
  ensureAssignmentTeacherAccess(context);

  const deleted = await deleteAttachment(assignmentId, attachmentId);
  if (!deleted) {
    throw new NotFoundError('Attachment not found');
  }

  return { deleted: true };
}

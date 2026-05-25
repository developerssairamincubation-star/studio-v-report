import { notificationQueue } from '../../queues/notification.queue';
import { withTransaction } from '../../db/transaction';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../shared/errors';
import type { AuthenticatedUser } from '../../shared/types/common.types';
import { findAssignmentById } from '../assignments/assignments.repository';
import { getClassroomAccessContext } from '../classrooms/classrooms.service';
import { findEvaluationBySubmission } from '../evaluations/evaluations.repository';
import { findSubmissionById, updateSubmissionStatus } from '../submissions/submissions.repository';
import {
  findGradeBySubmission,
  findGradesByClassroom,
  insertGrade,
} from './grades.repository';

function assertStaffCanGrade(context: Awaited<ReturnType<typeof getClassroomAccessContext>>) {
  if (
    !context.isSuperAdmin &&
    !context.isInstitutionAdmin &&
    !context.isCoordinator &&
    !context.isTeacher
  ) {
    throw new ForbiddenError('Staff access required');
  }
}

export async function gradeSubmission(
  actor: AuthenticatedUser,
  submissionId: string,
  payload: {
    isAiApproved: boolean;
    finalMarks?: number;
    teacherNotes?: string;
    overrideReason?: string;
  },
) {
  if (actor.role === 'student') {
    throw new ForbiddenError('Students cannot grade submissions');
  }

  const submission = await findSubmissionById(submissionId);
  if (!submission) {
    throw new NotFoundError('Submission not found');
  }

  if (submission.status !== 'evaluated') {
    throw new BadRequestError('Submission has not been evaluated yet');
  }

  const assignment = await findAssignmentById(submission.assignmentId);
  if (!assignment) {
    throw new NotFoundError('Assignment not found');
  }

  const classroomContext = await getClassroomAccessContext(assignment.classroomId, actor);
  assertStaffCanGrade(classroomContext);

  const existing = await findGradeBySubmission(submissionId);
  if (existing) {
    throw new ConflictError('This submission has already been graded');
  }

  const evaluation = await findEvaluationBySubmission(submissionId);
  if (!evaluation) {
    throw new NotFoundError('Evaluation not found');
  }

  // Clamp against totalMarks so that evaluations stored before score-clamping
  // was enforced in the worker do not block grade creation.
  const aiMarks = Math.min(Number(evaluation.finalMarks), Number(assignment.totalMarks));
  const finalMarks = payload.isAiApproved ? aiMarks : payload.finalMarks;

  if (finalMarks === undefined) {
    throw new BadRequestError('Final marks are required');
  }

  if (finalMarks > Number(assignment.totalMarks)) {
    throw new BadRequestError('Final marks cannot exceed assignment total marks');
  }

  if (!payload.isAiApproved) {
    const deviation = Math.abs(finalMarks - aiMarks) / Number(assignment.totalMarks);
    if (deviation > 0.2 && !payload.overrideReason?.trim()) {
      throw new BadRequestError(
        'An override reason is required when the grade deviates more than 20% from the AI score',
      );
    }
  }

  const grade = await withTransaction(async (client) => {
    const saved = await insertGrade(
      {
        submissionId,
        teacherId: actor.id,
        finalMarks,
        teacherNotes: payload.teacherNotes,
        overrideReason: payload.overrideReason,
        isAiApproved: payload.isAiApproved,
      },
      client,
    );

    await updateSubmissionStatus(submissionId, 'graded', { gradedAt: new Date() }, client);
    return saved;
  });

  await notificationQueue.add('grade_published', {
    type: 'grade_published',
    submissionId,
    studentId: submission.studentId,
    assignmentId: submission.assignmentId,
  });

  return grade;
}

export async function getGradeForSubmission(actor: AuthenticatedUser, submissionId: string) {
  const submission = await findSubmissionById(submissionId);
  if (!submission) {
    throw new NotFoundError('Submission not found');
  }

  const assignment = await findAssignmentById(submission.assignmentId);
  if (!assignment) {
    throw new NotFoundError('Assignment not found');
  }

  const classroomContext = await getClassroomAccessContext(assignment.classroomId, actor);
  if (!classroomContext.canView) {
    throw new ForbiddenError('Access denied');
  }

  if (actor.role === 'student' && submission.studentId !== actor.id) {
    throw new ForbiddenError('Access denied');
  }

  return findGradeBySubmission(submissionId);
}

export async function getClassroomGrades(
  actor: AuthenticatedUser,
  classroomId: string,
  params: { limit: number; offset: number },
) {
  if (actor.role === 'student') {
    throw new ForbiddenError('Access denied');
  }

  const classroomContext = await getClassroomAccessContext(classroomId, actor);
  assertStaffCanGrade(classroomContext);

  return findGradesByClassroom(classroomId, params);
}

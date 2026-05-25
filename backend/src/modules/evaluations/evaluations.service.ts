import { ForbiddenError, NotFoundError } from '../../shared/errors';
import type { AuthenticatedUser } from '../../shared/types/common.types';
import { findAssignmentById } from '../assignments/assignments.repository';
import { getClassroomAccessContext } from '../classrooms/classrooms.service';
import { findSubmissionById } from '../submissions/submissions.repository';
import { findEvaluationBySubmission } from './evaluations.repository';

export async function getEvaluationForSubmission(
  actor: AuthenticatedUser,
  submissionId: string,
) {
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

  const evaluation = await findEvaluationBySubmission(submissionId);
  if (!evaluation) {
    throw new NotFoundError('Evaluation not yet available');
  }

  return { submission, evaluation };
}

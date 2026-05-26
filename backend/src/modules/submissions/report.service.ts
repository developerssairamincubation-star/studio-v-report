import { config } from '../../config/app.config';
import { createDownloadUrl } from '../../config/s3.config';
import { ForbiddenError, NotFoundError } from '../../shared/errors';
import type { AuthenticatedUser } from '../../shared/types/common.types';
import { findAssignmentById } from '../assignments/assignments.repository';
import { listRubricCriteria } from '../assignments/rubric.repository';
import { findClassroomById } from '../classrooms/classrooms.repository';
import { getClassroomAccessContext } from '../classrooms/classrooms.service';
import { findEvaluationBySubmission } from '../evaluations/evaluations.repository';
import { findGradeBySubmission } from '../grades/grades.repository';
import { findInstitutionById } from '../institutions/institutions.repository';
import { findSubmissionById } from './submissions.repository';
import { findScreenshotsBySubmission } from './screenshots.repository';

export async function getSubmissionReport(actor: AuthenticatedUser, submissionId: string) {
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

  if (actor.role === 'student') {
    if (submission.studentId !== actor.id) {
      throw new ForbiddenError('Access denied');
    }
    // Students can only view the report once graded
    if (submission.status !== 'graded') {
      throw new ForbiddenError('Report is not available until the grade is published');
    }
  }

  const classroom = await findClassroomById(assignment.classroomId);
  const institution = classroom ? await findInstitutionById(classroom.institutionId) : null;
  const rubricCriteria = await listRubricCriteria(assignment.id);
  const evaluation = await findEvaluationBySubmission(submissionId);
  const grade = await findGradeBySubmission(submissionId);

  // Build signed screenshot URLs
  const rawScreenshots = await findScreenshotsBySubmission(submissionId);
  const screenshots = await Promise.all(
    rawScreenshots.map(async (s) => ({
      frameNumber: s.frameNumber,
      capturedAtSeconds: s.capturedAtSeconds,
      url: await createDownloadUrl({
        bucket: config.AWS_S3_BUCKET,
        key: s.storageKey,
      }),
    })),
  );

  return {
    submission: {
      id: submission.id,
      status: submission.status,
      submittedAt: submission.submittedAt,
      evaluatedAt: submission.evaluatedAt,
      gradedAt: submission.gradedAt,
      durationSeconds: submission.durationSeconds,
      studentId: submission.studentId,
      studentName: submission.studentName ?? null,
      studentEmail: submission.studentEmail ?? null,
    },
    assignment: {
      id: assignment.id,
      title: assignment.title,
      description: assignment.description,
      totalMarks: Number(assignment.totalMarks),
      deadline: assignment.deadline,
      weights: {
        contentRelevance: Number(assignment.weightContentRelevance),
        factualAccuracy: Number(assignment.weightFactualAccuracy),
        visualRelevance: Number(assignment.weightVisualRelevance),
      },
    },
    classroom: classroom
      ? {
          id: classroom.id,
          name: classroom.name,
          subjectCode: classroom.subjectCode ?? null,
          academicYear: classroom.academicYear ?? null,
        }
      : null,
    institution: institution
      ? {
          id: institution.id,
          name: institution.name,
          currentAcademicYear: institution.currentAcademicYear ?? null,
        }
      : null,
    rubricCriteria: rubricCriteria.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      weightPercentage: Number(c.weightPercentage),
    })),
    evaluation: evaluation
      ? {
          transcript: evaluation.transcript,
          contentRelevanceScore: Number(evaluation.contentRelevanceScore),
          factualAccuracyScore: Number(evaluation.factualAccuracyScore),
          visualRelevanceScore: Number(evaluation.visualRelevanceScore),
          compositeScore: Number(evaluation.compositeScore),
          aiMarks: Number(evaluation.finalMarks),
          rubricBreakdown: evaluation.rubricBreakdown,
          aiFeedback: evaluation.aiFeedback,
          modelUsed: evaluation.modelUsed,
          evaluatedAt: evaluation.evaluatedAt,
        }
      : null,
    grade: grade
      ? {
          finalMarks: Number(grade.finalMarks),
          teacherNotes: grade.teacherNotes,
          overrideReason: grade.overrideReason,
          isAiApproved: grade.isAiApproved,
          teacherName: grade.teacherName ?? null,
          gradedAt: grade.gradedAt,
        }
      : null,
    screenshots,
  };
}

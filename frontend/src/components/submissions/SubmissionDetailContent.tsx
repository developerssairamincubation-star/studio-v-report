'use client';

import Link from 'next/link';

import { EvaluationPanel } from '@/components/evaluations/EvaluationPanel';
import { RubricScoreTable } from '@/components/evaluations/RubricScoreTable';
import { TranscriptViewer } from '@/components/evaluations/TranscriptViewer';
import { GradeForm } from '@/components/grades/GradeForm';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useAssignment } from '@/lib/hooks/useAssignments';
import { useEvaluation } from '@/lib/hooks/useEvaluation';
import { useGrade } from '@/lib/hooks/useGrades';
import { useSubmissionDetail } from '@/lib/hooks/useSubmissions';
import { formatDateTime } from '@/lib/utils/formatDate';
import { SubmissionStatusBadge } from './SubmissionStatusBadge';
import { VideoPlayerModal } from './VideoPlayerModal';
import { ReportCardButton } from './ReportCardModal';

export function SubmissionDetailContent({
  classroomId,
  assignmentId,
  submissionId,
}: {
  classroomId: string;
  assignmentId: string;
  submissionId: string;
}) {
  const assignmentQuery = useAssignment(assignmentId);
  const submissionQuery = useSubmissionDetail(submissionId);
  const submission = submissionQuery.data;
  const shouldFetchEvaluation = submission?.status === 'evaluated' || submission?.status === 'graded';
  const evaluationQuery = useEvaluation(submissionId, shouldFetchEvaluation);
  const gradeQuery = useGrade(submissionId, shouldFetchEvaluation);

  if (assignmentQuery.isLoading || submissionQuery.isLoading) {
    return (
      <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-white p-4 text-sm text-slate-600">
        <LoadingSpinner />
        Loading submission...
      </div>
    );
  }

  if (!assignmentQuery.data || !submission) {
    return (
      <Card>
        <CardContent className="py-8 text-sm text-slate-600">Submission not found.</CardContent>
      </Card>
    );
  }

  const assignment = assignmentQuery.data;
  const evaluation = evaluationQuery.data?.evaluation;
  const grade = gradeQuery.data;

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <CardTitle>{submission.studentName ?? 'Student Submission'}</CardTitle>
              <CardDescription>
                {assignment.title} · Submitted {formatDateTime(submission.submittedAt)}
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <VideoPlayerModal
                submissionId={submission.id}
                studentName={submission.studentName ?? undefined}
                triggerLabel="Watch Video"
                triggerVariant="soft"
              />
              {(submission.status === 'evaluated' || submission.status === 'graded') ? (
                <ReportCardButton
                  submissionId={submission.id}
                  label={submission.status === 'graded' ? 'Report Card' : 'AI Report'}
                />
              ) : null}
              <SubmissionStatusBadge status={submission.status} />
            </div>
          </div>
        </CardHeader>
      </Card>

      {submission.status === 'failed' ? (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="py-4 text-sm text-red-700">
            {submission.errorMessage ?? 'Evaluation failed for this submission.'}
          </CardContent>
        </Card>
      ) : null}

      {!shouldFetchEvaluation ? (
        <Card>
          <CardHeader>
            <CardTitle>Evaluation Pending</CardTitle>
            <CardDescription>The AI worker has not finished processing this video yet.</CardDescription>
          </CardHeader>
          <CardContent>
            <Link href={`/classrooms/${classroomId}/assignments/${assignmentId}`}>
              <Button variant="outline">Back to Assignment</Button>
            </Link>
          </CardContent>
        </Card>
      ) : null}

      {evaluationQuery.isLoading && shouldFetchEvaluation ? (
        <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-white p-4 text-sm text-slate-600">
          <LoadingSpinner />
          Loading AI evaluation...
        </div>
      ) : null}

      {evaluation ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-5">
            <TranscriptViewer transcript={evaluation.transcript} />
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-900">Rubric Breakdown</h3>
              <RubricScoreTable criteria={evaluation.rubricBreakdown} />
            </div>
          </div>

          <div className="space-y-5">
            <EvaluationPanel evaluation={evaluation} totalMarks={assignment.totalMarks} />
            {grade ? (
              <Card>
                <CardHeader>
                  <CardTitle>Published Grade</CardTitle>
                  <CardDescription>
                    {Math.min(Number(grade.finalMarks), assignment.totalMarks).toFixed(1)} / {assignment.totalMarks} ·{' '}
                    {grade.isAiApproved ? 'AI approved' : 'Overridden'}
                  </CardDescription>
                </CardHeader>
                {grade.teacherNotes ? (
                  <CardContent className="text-sm leading-relaxed text-slate-700">
                    {grade.teacherNotes}
                  </CardContent>
                ) : null}
              </Card>
            ) : submission.status === 'evaluated' ? (
              <GradeForm
                submissionId={submission.id}
                evaluation={evaluation}
                totalMarks={assignment.totalMarks}
              />
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

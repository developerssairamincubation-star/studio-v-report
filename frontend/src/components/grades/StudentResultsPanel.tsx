'use client';

import { RubricScoreTable } from '@/components/evaluations/RubricScoreTable';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { useEvaluation } from '@/lib/hooks/useEvaluation';
import { useGrade } from '@/lib/hooks/useGrades';

export function StudentResultsPanel({
  submissionId,
  totalMarks,
}: {
  submissionId: string;
  totalMarks?: number;
}) {
  const evaluationQuery = useEvaluation(submissionId);
  const gradeQuery = useGrade(submissionId);

  if (evaluationQuery.isLoading || gradeQuery.isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-600">
        <LoadingSpinner />
        Loading results...
      </div>
    );
  }

  const grade = gradeQuery.data;
  const evaluation = evaluationQuery.data?.evaluation;
  if (!grade) {
    return null;
  }

  return (
    <div className="space-y-5">
      <div className="rounded-md border border-brand-100 bg-brand-50 p-5 text-center">
        <p className="text-sm font-medium text-brand-700">Final Mark</p>
        <p className="mt-1 text-4xl font-semibold text-brand-900">
          {(totalMarks ? Math.min(Number(grade.finalMarks), totalMarks) : Number(grade.finalMarks)).toFixed(1)}
          {totalMarks ? <span className="text-lg text-brand-700"> / {totalMarks}</span> : null}
        </p>
        <p className="mt-1 text-xs text-brand-700">
          {grade.isAiApproved ? 'AI score approved by teacher' : 'Adjusted by teacher'}
        </p>
      </div>

      {grade.teacherNotes ? (
        <div className="rounded-md border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Teacher Feedback</p>
          <p className="mt-1 text-sm leading-relaxed text-slate-700">{grade.teacherNotes}</p>
        </div>
      ) : null}

      {evaluation?.aiFeedback ? (
        <div className="rounded-md border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">AI Feedback</p>
          <p className="mt-1 text-sm leading-relaxed text-slate-700">{evaluation.aiFeedback}</p>
        </div>
      ) : null}

      {evaluation?.rubricBreakdown?.length ? (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-slate-900">Rubric Breakdown</p>
          <RubricScoreTable criteria={evaluation.rubricBreakdown} />
        </div>
      ) : null}
    </div>
  );
}

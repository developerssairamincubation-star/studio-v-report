'use client';

import { CheckCircle2, Circle, LoaderCircle, XCircle } from 'lucide-react';

import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { useSubmissionDetail } from '@/lib/hooks/useSubmissions';
import type { SubmissionStatus } from '@/lib/types/submission.types';
import { cn } from '@/lib/utils/cn';

const STEPS: Array<{ status: SubmissionStatus; label: string }> = [
  { status: 'queued', label: 'Queued for AI evaluation' },
  { status: 'transcribing', label: 'Transcribing audio' },
  { status: 'analyzing', label: 'Analyzing video frames' },
  { status: 'scoring', label: 'Scoring against rubric' },
  { status: 'evaluated', label: 'Evaluation complete' },
];

const STATUS_ORDER: SubmissionStatus[] = [
  'pending',
  'queued',
  'transcribing',
  'analyzing',
  'scoring',
  'evaluated',
  'graded',
];

export function SubmissionStatusTracker({ submissionId }: { submissionId: string }) {
  const submissionQuery = useSubmissionDetail(submissionId);

  if (submissionQuery.isLoading) {
    return (
      <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-white p-4 text-sm text-slate-600">
        <LoadingSpinner />
        Loading submission status...
      </div>
    );
  }

  const submission = submissionQuery.data;
  if (!submission) {
    return null;
  }

  const isFailed = submission.status === 'failed';
  const currentIndex = STATUS_ORDER.indexOf(submission.status);

  return (
    <div className="rounded-md border border-slate-200 bg-white p-4">
      <p className="text-sm font-semibold text-slate-900">Evaluation Progress</p>
      <ol className="mt-4 space-y-3">
        {STEPS.map((step) => {
          const stepIndex = STATUS_ORDER.indexOf(step.status);
          const complete = !isFailed && currentIndex > stepIndex;
          const active = !isFailed && currentIndex === stepIndex;
          const pending = !isFailed && currentIndex < stepIndex;

          return (
            <li key={step.status} className="flex items-center gap-3">
              {complete ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" /> : null}
              {active ? <LoaderCircle className="h-5 w-5 shrink-0 animate-spin text-brand-600" /> : null}
              {pending ? <Circle className="h-5 w-5 shrink-0 text-slate-300" /> : null}
              {isFailed ? <XCircle className="h-5 w-5 shrink-0 text-red-500" /> : null}
              <span
                className={cn(
                  'text-sm',
                  active && 'font-medium text-brand-700',
                  complete && 'text-slate-700',
                  pending && 'text-slate-400',
                  isFailed && 'text-red-600',
                )}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>

      {isFailed ? (
        <p className="mt-4 text-sm text-red-600">{submission.errorMessage ?? 'Evaluation failed.'}</p>
      ) : null}
      {submission.status === 'evaluated' || submission.status === 'graded' ? (
        <p className="mt-4 text-sm font-medium text-emerald-700">Evaluation complete.</p>
      ) : null}
    </div>
  );
}

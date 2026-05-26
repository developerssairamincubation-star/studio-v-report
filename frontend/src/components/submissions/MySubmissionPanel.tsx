'use client';

import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StudentResultsPanel } from '@/components/grades/StudentResultsPanel';
import { useMySubmission } from '@/lib/hooks/useSubmissions';
import type { SubmissionStatus } from '@/lib/types/submission.types';
import { VideoUploader } from './VideoUploader';
import { SubmissionStatusTracker } from './SubmissionStatusTracker';
import { VideoPlayerModal } from './VideoPlayerModal';
import { ReportCardButton } from './ReportCardModal';

const IN_FLIGHT: SubmissionStatus[] = ['pending', 'queued', 'transcribing', 'analyzing', 'scoring'];

export function MySubmissionPanel({
  assignmentId,
  allowResubmission,
  totalMarks,
}: {
  assignmentId: string;
  allowResubmission: boolean;
  totalMarks?: number;
}) {
  const submissionQuery = useMySubmission(assignmentId);

  if (submissionQuery.isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-600">
        <LoadingSpinner />
        Loading your submission...
      </div>
    );
  }

  const submission = submissionQuery.data;
  if (!submission) {
    return <VideoUploader assignmentId={assignmentId} label="Upload Your Video" />;
  }

  if (IN_FLIGHT.includes(submission.status)) {
    return <SubmissionStatusTracker submissionId={submission.id} />;
  }

  if (submission.status === 'failed') {
    return (
      <div className="space-y-4">
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {submission.errorMessage ?? 'Your submission encountered an error during processing.'}
        </div>
        {allowResubmission && submission.status !== 'graded' ? (
          <VideoUploader assignmentId={assignmentId} label="Re-submit Video" />
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <SubmissionStatusTracker submissionId={submission.id} />
        <VideoPlayerModal
          submissionId={submission.id}
          triggerLabel="Watch My Video"
          triggerVariant="outline"
        />
      </div>
      {submission.status === 'graded' ? (
        <div className="space-y-4">
          <StudentResultsPanel submissionId={submission.id} totalMarks={totalMarks} />
          <ReportCardButton
            submissionId={submission.id}
            label="View Full Report Card"
            variant="secondary"
          />
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Awaiting Teacher Review</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600">
            Your AI evaluation is ready and will be published after your teacher reviews it.
          </CardContent>
        </Card>
      )}
      {allowResubmission && submission.status !== 'graded' ? (
        <VideoUploader assignmentId={assignmentId} label="Re-submit Video" compact />
      ) : null}
    </div>
  );
}

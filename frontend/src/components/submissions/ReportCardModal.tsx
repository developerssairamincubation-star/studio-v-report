'use client';

import { useState } from 'react';
import { FileText, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { useSubmissionReport } from '@/lib/hooks/useSubmissions';
import { SubmissionReportCard } from './SubmissionReportCard';

export function ReportCardButton({
  submissionId,
  label = 'View Report Card',
  variant = 'outline',
}: {
  submissionId: string;
  label?: string;
  variant?: 'outline' | 'secondary' | 'soft';
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant={variant} type="button" onClick={() => setOpen(true)} className="gap-1.5">
        <FileText className="h-4 w-4" />
        {label}
      </Button>

      {open ? (
        <ReportCardOverlay submissionId={submissionId} onClose={() => setOpen(false)} />
      ) : null}
    </>
  );
}

function ReportCardOverlay({
  submissionId,
  onClose,
}: {
  submissionId: string;
  onClose: () => void;
}) {
  const reportQuery = useSubmissionReport(submissionId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/50 p-4 py-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-4xl rounded-[1.75rem] border border-white/80 bg-white shadow-card">
        <button
          type="button"
          onClick={onClose}
          className="no-print absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-100"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="p-6 pt-10">
          {reportQuery.isLoading ? (
            <div className="flex items-center gap-3 py-12 text-sm text-slate-500">
              <LoadingSpinner />
              Loading report card…
            </div>
          ) : reportQuery.isError ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
              Unable to load report card. The grade may not have been published yet.
            </div>
          ) : reportQuery.data ? (
            <SubmissionReportCard report={reportQuery.data} />
          ) : null}
        </div>
      </div>
    </div>
  );
}

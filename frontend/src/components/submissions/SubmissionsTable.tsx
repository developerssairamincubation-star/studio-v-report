'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye } from 'lucide-react';
import { type ColumnDef } from '@tanstack/react-table';

import { DataTable } from '@/components/shared/DataTable';
import { Button } from '@/components/ui/button';
import { useSubmissions } from '@/lib/hooks/useSubmissions';
import type { Submission } from '@/lib/types/submission.types';
import { formatDateTime } from '@/lib/utils/formatDate';
import { SubmissionStatusBadge } from './SubmissionStatusBadge';
import { VideoPlayerModal } from './VideoPlayerModal';

export function SubmissionsTable({
  classroomId,
  assignmentId,
}: {
  classroomId: string;
  assignmentId: string;
}) {
  const router = useRouter();
  const submissionsQuery = useSubmissions(assignmentId);
  const submissions = submissionsQuery.data?.data ?? [];

  const columns: ColumnDef<Submission>[] = [
    {
      header: 'Student',
      accessorKey: 'studentName',
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-slate-900">{row.original.studentName ?? 'Student'}</p>
          <p className="text-xs text-slate-500">{row.original.studentEmail}</p>
        </div>
      ),
    },
    {
      header: 'Status',
      accessorKey: 'status',
      cell: ({ row }) => <SubmissionStatusBadge status={row.original.status} />,
    },
    {
      header: 'Submitted',
      accessorKey: 'submittedAt',
      cell: ({ row }) => formatDateTime(row.original.submittedAt),
    },
    {
      header: 'Grade',
      id: 'grade',
      cell: ({ row }) =>
        row.original.finalMarks != null ? (
          <span className="font-medium text-surface-ink">{Number(row.original.finalMarks).toFixed(1)}</span>
        ) : (
          <span className="text-surface-subtle">Pending</span>
        ),
    },
    {
      header: 'Actions',
      id: 'actions',
      cell: ({ row }) => (
        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
          <VideoPlayerModal
            submissionId={row.original.id}
            studentName={row.original.studentName ?? undefined}
            triggerLabel="Watch Video"
            triggerVariant="soft"
          />
          <Link href={`/classrooms/${classroomId}/assignments/${assignmentId}/submissions/${row.original.id}`}>
            <Button variant="ghost" size="sm">
              <Eye className="h-3.5 w-3.5" />
              Review
            </Button>
          </Link>
        </div>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={submissions}
      loading={submissionsQuery.isLoading}
      emptyTitle="No submissions yet"
      emptyDescription="Students have not submitted videos for this assignment."
      onRowClick={(row) =>
        router.push(`/classrooms/${classroomId}/assignments/${assignmentId}/submissions/${row.id}`)
      }
    />
  );
}

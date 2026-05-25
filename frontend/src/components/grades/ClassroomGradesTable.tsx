'use client';

import Link from 'next/link';
import { type ColumnDef } from '@tanstack/react-table';

import { DataTable } from '@/components/shared/DataTable';
import { useClassroomGrades } from '@/lib/hooks/useGrades';
import type { ClassroomGradeRow } from '@/lib/types/grade.types';
import { formatDateTime } from '@/lib/utils/formatDate';

export function ClassroomGradesTable({ classroomId }: { classroomId: string }) {
  const gradesQuery = useClassroomGrades(classroomId);
  const rows = gradesQuery.data?.data ?? [];

  const columns: ColumnDef<ClassroomGradeRow>[] = [
    {
      header: 'Student',
      accessorKey: 'studentName',
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-slate-900">{row.original.studentName}</p>
          <p className="text-xs text-slate-500">{row.original.studentEmail}</p>
        </div>
      ),
    },
    {
      header: 'Assignment',
      accessorKey: 'assignmentTitle',
      cell: ({ row }) => (
        <Link
          className="font-medium text-brand-700 hover:text-brand-800"
          href={`/classrooms/${classroomId}/assignments/${row.original.assignmentId}`}
        >
          {row.original.assignmentTitle}
        </Link>
      ),
    },
    {
      header: 'AI Score',
      accessorKey: 'aiScore',
      cell: ({ row }) => (row.original.aiScore ? Number(row.original.aiScore).toFixed(1) : '-'),
    },
    {
      header: 'Final Mark',
      accessorKey: 'finalMarks',
      cell: ({ row }) =>
        row.original.finalMarks ? (
          `${Math.min(Number(row.original.finalMarks), row.original.totalMarks).toFixed(1)} / ${row.original.totalMarks}`
        ) : (
          <span className="text-slate-400">Not graded</span>
        ),
    },
    {
      header: 'Graded',
      accessorKey: 'gradedAt',
      cell: ({ row }) => (row.original.gradedAt ? formatDateTime(row.original.gradedAt) : '-'),
    },
    {
      header: 'Type',
      accessorKey: 'isAiApproved',
      cell: ({ row }) => {
        if (row.original.isAiApproved === null) {
          return '-';
        }

        return row.original.isAiApproved ? (
          <span className="text-xs font-medium text-emerald-700">AI approved</span>
        ) : (
          <span className="text-xs font-medium text-amber-700">Overridden</span>
        );
      },
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={rows}
      loading={gradesQuery.isLoading}
      emptyTitle="No grades yet"
      emptyDescription="No evaluated submissions are available in this classroom."
    />
  );
}

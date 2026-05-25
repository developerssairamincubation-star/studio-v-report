'use client';

import { type ColumnDef } from '@tanstack/react-table';

import { DataTable } from '@/components/shared/DataTable';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import type { ClassroomMember } from '@/lib/types/classroom.types';
import { formatDate } from '@/lib/utils/formatDate';

export function MembersTable({
  title,
  members,
  loading,
  canRemove,
  onRemove,
}: {
  title: string;
  members: ClassroomMember[];
  loading?: boolean;
  canRemove?: boolean;
  onRemove?: (memberId: string) => Promise<unknown> | unknown;
}) {
  const columns: ColumnDef<ClassroomMember>[] = [
    {
      header: 'Name',
      accessorKey: 'fullName',
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-surface-ink">{row.original.fullName}</p>
          <p className="text-sm text-surface-subtle">{row.original.email}</p>
        </div>
      ),
    },
    {
      header: 'Email',
      accessorKey: 'email',
    },
    {
      header: 'Joined',
      accessorKey: 'joinedAt',
      cell: ({ row }) => formatDate(row.original.joinedAt),
    },
    ...(canRemove && onRemove
      ? [
          {
            header: 'Actions',
            id: 'actions',
            cell: ({ row }: { row: { original: ClassroomMember } }) => (
              <ConfirmDialog
                trigger={<span className="cursor-pointer text-sm font-semibold text-red-600">Remove</span>}
                title={`Remove ${row.original.fullName}?`}
                description="Their participation history is preserved, but they lose active membership."
                confirmLabel="Remove"
                onConfirm={() => onRemove(row.original.id)}
              />
            ),
          } satisfies ColumnDef<ClassroomMember>,
        ]
      : []),
  ];

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-lg font-semibold text-surface-ink">{title}</h3>
        <p className="text-sm text-surface-subtle">{members.length} current members</p>
      </div>
      <DataTable
        columns={columns}
        data={members}
        loading={loading}
        emptyTitle={`No ${title.toLowerCase()} yet`}
        emptyDescription={`This classroom does not currently have any ${title.toLowerCase()} entries.`}
      />
    </div>
  );
}

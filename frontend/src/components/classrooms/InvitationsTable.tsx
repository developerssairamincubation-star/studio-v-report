'use client';

import { type ColumnDef } from '@tanstack/react-table';

import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { DataTable } from '@/components/shared/DataTable';
import { Badge } from '@/components/ui/badge';
import type { ClassroomInvitation } from '@/lib/types/classroom.types';
import { formatDate, formatDateTime } from '@/lib/utils/formatDate';

const invitationVariantMap: Record<ClassroomInvitation['status'], 'default' | 'success' | 'muted' | 'danger'> = {
  pending: 'default',
  accepted: 'success',
  expired: 'muted',
  revoked: 'danger',
};

export function InvitationsTable({
  invitations,
  loading,
  onRevoke,
}: {
  invitations: ClassroomInvitation[];
  loading?: boolean;
  onRevoke?: (invitationId: string) => Promise<unknown> | unknown;
}) {
  const columns: ColumnDef<ClassroomInvitation>[] = [
    {
      header: 'Email',
      accessorKey: 'email',
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-surface-ink">{row.original.email}</p>
          <p className="text-sm text-surface-subtle">Sent by {row.original.invitedByName || 'staff'}</p>
        </div>
      ),
    },
    {
      header: 'Status',
      accessorKey: 'status',
      cell: ({ row }) => (
        <Badge variant={invitationVariantMap[row.original.status]}>{row.original.status}</Badge>
      ),
    },
    {
      header: 'Sent',
      accessorKey: 'createdAt',
      cell: ({ row }) => formatDateTime(row.original.createdAt),
    },
    {
      header: 'Expires',
      accessorKey: 'expiresAt',
      cell: ({ row }) => formatDate(row.original.expiresAt),
    },
    {
      header: 'Actions',
      id: 'actions',
      cell: ({ row }) =>
        row.original.status === 'pending' && onRevoke ? (
          <ConfirmDialog
            trigger={<span className="cursor-pointer text-sm font-semibold text-red-600">Revoke</span>}
            title="Revoke invitation?"
            description="The student will need a fresh invite link after revocation."
            confirmLabel="Revoke"
            onConfirm={() => onRevoke(row.original.id)}
          />
        ) : (
          <span className="text-sm text-surface-subtle">—</span>
        ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={invitations}
      loading={loading}
      emptyTitle="No invitations yet"
      emptyDescription="Send invitation links to students to create accounts and join this classroom."
    />
  );
}

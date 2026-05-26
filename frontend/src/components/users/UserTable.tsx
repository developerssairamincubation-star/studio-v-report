'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ColumnDef } from '@tanstack/react-table';

import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { DataTable } from '@/components/shared/DataTable';
import { Button } from '@/components/ui/button';
import type { User } from '@/lib/types/user.types';
import { formatDate } from '@/lib/utils/formatDate';
import { UserRoleBadge } from './UserRoleBadge';

export function UserTable({
  users,
  loading,
  onDeactivate,
  onToggleStatus,
  currentUserId,
  addUserHref,
}: {
  users: User[];
  loading?: boolean;
  onDeactivate: (userId: string) => Promise<unknown> | unknown;
  onToggleStatus: (userId: string, isActive: boolean) => Promise<unknown> | unknown;
  currentUserId?: string;
  addUserHref?: string;
}) {
  const router = useRouter();

  const columns: ColumnDef<User>[] = [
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
      header: 'Role',
      accessorKey: 'role',
      cell: ({ row }) => <UserRoleBadge role={row.original.role} />,
    },
    {
      header: 'Status',
      accessorKey: 'isActive',
      cell: ({ row }) => (
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
            row.original.isActive
              ? 'bg-green-50 text-green-700'
              : 'bg-slate-100 text-slate-500'
          }`}
        >
          {row.original.isActive ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      header: 'Last Login',
      accessorKey: 'lastLoginAt',
      cell: ({ row }) => formatDate(row.original.lastLoginAt),
    },
    {
      header: 'Actions',
      id: 'actions',
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
          <Link href={`/users/${row.original.id}`}>
            <Button variant="soft" size="sm">View</Button>
          </Link>
          <Link href={`/users/${row.original.id}/edit`}>
            <Button variant="outline" size="sm">Edit</Button>
          </Link>
          {row.original.isActive && row.original.id !== currentUserId ? (
            <ConfirmDialog
              trigger={<Button variant="soft-danger" size="sm">Deactivate</Button>}
              title="Deactivate user?"
              description="The user will no longer be able to log in, but their data and history are preserved. You can reactivate them at any time."
              confirmLabel="Deactivate"
              onConfirm={() => onDeactivate(row.original.id)}
            />
          ) : !row.original.isActive ? (
            <ConfirmDialog
              trigger={<Button variant="soft" size="sm">Reactivate</Button>}
              title="Reactivate user?"
              description="The user will regain access to the platform."
              confirmLabel="Reactivate"
              onConfirm={() => onToggleStatus(row.original.id, true)}
            />
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={users}
      loading={loading}
      emptyTitle="No users found"
      emptyDescription="Use the filters or add a new institution user."
      emptyAction={
        addUserHref ? (
          <Link href={addUserHref}>
            <Button>Add First User</Button>
          </Link>
        ) : undefined
      }
      onRowClick={(row) => router.push(`/users/${row.id}`)}
    />
  );
}

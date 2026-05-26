'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ColumnDef } from '@tanstack/react-table';

import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { DataTable } from '@/components/shared/DataTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Institution } from '@/lib/types/institution.types';
import { formatDate } from '@/lib/utils/formatDate';

export function InstitutionTable({
  institutions,
  loading,
  onDeactivate,
}: {
  institutions: Institution[];
  loading?: boolean;
  onDeactivate: (id: string) => Promise<unknown> | unknown;
}) {
  const router = useRouter();

  const columns: ColumnDef<Institution>[] = [
    {
      header: 'Name',
      accessorKey: 'name',
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-surface-ink">{row.original.name}</p>
          <p className="text-sm text-surface-subtle">{row.original.domain || 'No domain configured'}</p>
        </div>
      ),
    },
    {
      header: 'Domain',
      accessorKey: 'domain',
      cell: ({ row }) => row.original.domain || '—',
    },
    {
      header: 'Status',
      accessorKey: 'isActive',
      cell: ({ row }) => (
        <Badge variant={row.original.isActive ? 'success' : 'muted'}>
          {row.original.isActive ? 'active' : 'inactive'}
        </Badge>
      ),
    },
    {
      header: 'Users',
      id: 'users',
      cell: () => <span className="text-surface-subtle">Scoped in users view</span>,
    },
    {
      header: 'Created',
      accessorKey: 'createdAt',
      cell: ({ row }) => formatDate(row.original.createdAt),
    },
    {
      header: 'Actions',
      id: 'actions',
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
          <Link className="text-sm font-semibold text-brand-600" href={`/institutions/${row.original.id}`}>
            View
          </Link>
          <Link className="text-sm font-semibold text-brand-600" href={`/institutions/${row.original.id}/edit`}>
            Edit
          </Link>
          {row.original.isActive ? (
            <ConfirmDialog
              trigger={<span className="cursor-pointer text-sm font-semibold text-red-600">Deactivate</span>}
              title="Deactivate institution?"
              description="Users can no longer authenticate after deactivation."
              confirmLabel="Deactivate"
              onConfirm={() => onDeactivate(row.original.id)}
            />
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={institutions}
      loading={loading}
      emptyTitle="No institutions yet"
      emptyDescription="Create the first institution to start onboarding schools or departments."
      emptyAction={
        <Link href="/institutions/new">
          <Button>Create First Institution</Button>
        </Link>
      }
      onRowClick={(row) => router.push(`/institutions/${row.id}`)}
    />
  );
}

'use client';

import type { ReactNode } from 'react';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table';

import { EmptyState } from '@/components/shared/EmptyState';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export interface DataTableProps<TData> {
  columns: ColumnDef<TData>[];
  data: TData[];
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  /** Prepend an S.No column. Defaults to true. */
  showIndex?: boolean;
  onRowClick?: (row: TData) => void;
}

const serialColumn = <TData,>(): ColumnDef<TData> => ({
  id: '_sno',
  header: 'S.No',
  cell: ({ row }) => (
    <span className="tabular-nums text-surface-subtle">{row.index + 1}</span>
  ),
  size: 56,
});

export function DataTable<TData>({
  columns,
  data,
  loading,
  emptyTitle = 'No results',
  emptyDescription = 'Nothing to display for this view yet.',
  emptyAction,
  showIndex = true,
  onRowClick,
}: DataTableProps<TData>) {
  const allColumns: ColumnDef<TData>[] = showIndex
    ? [serialColumn<TData>(), ...columns]
    : columns;

  const table = useReactTable({
    columns: allColumns,
    data,
    getCoreRowModel: getCoreRowModel(),
  });

  if (loading) {
    return (
      <div className="rounded-md border border-slate-200 bg-white p-3 shadow-xs">
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="h-8 animate-pulse rounded-md bg-slate-100" />
          ))}
        </div>
      </div>
    );
  }

  if (!data.length) {
    return <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />;
  }

  return (
    <div className="overflow-hidden rounded-md border border-slate-200 bg-white shadow-xs">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => (
              <TableRow
                key={row.id}
                className={onRowClick ? 'cursor-pointer hover:bg-slate-50' : undefined}
                onClick={onRowClick ? () => onRowClick(row.original) : undefined}
              >
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

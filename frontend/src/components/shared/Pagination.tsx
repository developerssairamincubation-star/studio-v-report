'use client';

import { Button } from '@/components/ui/button';
import type { PaginationMeta } from '@/lib/types/api.types';

export function Pagination({
  meta,
  onPageChange,
}: {
  meta?: PaginationMeta;
  onPageChange: (offset: number) => void;
}) {
  if (!meta) {
    return null;
  }

  const previousOffset = Math.max(0, meta.offset - meta.limit);
  const nextOffset = meta.offset + meta.limit;

  return (
    <div className="flex items-center justify-between rounded-[1.25rem] border border-white/70 bg-white/90 px-4 py-3 shadow-sm">
      <p className="text-sm text-surface-subtle">
        Showing {meta.offset + 1}-{Math.min(meta.offset + meta.limit, meta.total)} of {meta.total}
      </p>
      <div className="flex gap-2">
        <Button variant="outline" onClick={() => onPageChange(previousOffset)} disabled={meta.offset === 0}>
          Previous
        </Button>
        <Button variant="outline" onClick={() => onPageChange(nextOffset)} disabled={!meta.hasMore}>
          Next
        </Button>
      </div>
    </div>
  );
}

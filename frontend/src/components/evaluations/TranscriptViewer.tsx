'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp, FileText } from 'lucide-react';

import { Button } from '@/components/ui/button';

export function TranscriptViewer({ transcript }: { transcript: string | null }) {
  const [expanded, setExpanded] = useState(false);

  if (!transcript) {
    return (
      <div className="rounded-md border border-slate-200 bg-white p-4 text-sm text-slate-500">
        No transcript available.
      </div>
    );
  }

  const hasMore = transcript.length > 360;
  const visibleText = expanded || !hasMore ? transcript : `${transcript.slice(0, 360)}...`;

  return (
    <div className="rounded-md border border-slate-200 bg-white p-4">
      <div className="flex items-center gap-2">
        <FileText className="h-4 w-4 text-slate-500" />
        <h3 className="text-sm font-semibold text-slate-900">Transcript</h3>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{visibleText}</p>
      {hasMore ? (
        <Button type="button" variant="ghost" size="sm" className="mt-3" onClick={() => setExpanded((value) => !value)}>
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          {expanded ? 'Show less' : 'Show full transcript'}
        </Button>
      ) : null}
    </div>
  );
}

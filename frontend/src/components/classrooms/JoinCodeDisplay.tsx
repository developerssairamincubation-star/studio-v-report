'use client';

import { useState } from 'react';
import { Copy, Eye, EyeOff, RefreshCcw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { toast } from '@/lib/stores/toast.store';

export function JoinCodeDisplay({
  joinCode,
  canReset,
  onReset,
}: {
  joinCode: string;
  canReset?: boolean;
  onReset?: () => Promise<unknown> | unknown;
}) {
  const [revealed, setRevealed] = useState(false);

  const copyCode = async () => {
    await navigator.clipboard.writeText(joinCode);
    toast.success('Join code copied.');
  };

  return (
    <div className="rounded-[1.5rem] border border-white/70 bg-white/90 p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-surface-subtle">Join Code</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <code className="rounded-2xl bg-slate-950 px-4 py-3 text-lg font-semibold tracking-[0.3em] text-white">
          {revealed ? joinCode : joinCode.replace(/./g, '•')}
        </code>
        <Button variant="outline" size="sm" onClick={() => setRevealed((value) => !value)}>
          {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          {revealed ? 'Hide' : 'Reveal'}
        </Button>
        <Button variant="outline" size="sm" onClick={() => void copyCode()}>
          <Copy className="h-4 w-4" />
          Copy
        </Button>
        {canReset && onReset ? (
          <Button variant="ghost" size="sm" onClick={() => void onReset()}>
            <RefreshCcw className="h-4 w-4" />
            Reset
          </Button>
        ) : null}
      </div>
      <p className="mt-3 text-xs text-surface-subtle">
        Share this code with students. They go to <strong>Classrooms → Join with Code</strong> and enter this code to enroll. Only student accounts can use join codes.
      </p>
    </div>
  );
}

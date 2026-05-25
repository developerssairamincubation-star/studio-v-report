'use client';

import { useState } from 'react';
import { Play, X, Loader2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

import { Button } from '@/components/ui/button';
import { submissionsApi } from '@/lib/api/submissions.api';

export function VideoPlayerModal({
  submissionId,
  studentName,
  triggerLabel = 'Watch Video',
  triggerVariant = 'soft' as const,
}: {
  submissionId: string;
  studentName?: string;
  triggerLabel?: string;
  triggerVariant?: 'soft' | 'outline' | 'secondary';
}) {
  const [open, setOpen] = useState(false);

  const urlQuery = useQuery({
    queryKey: ['submission-video-url', submissionId],
    queryFn: () => submissionsApi.getVideoUrl(submissionId),
    enabled: open,
    staleTime: 5 * 60 * 1000,
  });

  return (
    <>
      <Button
        type="button"
        variant={triggerVariant}
        size="sm"
        onClick={() => setOpen(true)}
      >
        <Play className="h-3.5 w-3.5" />
        {triggerLabel}
      </Button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="w-full max-w-3xl rounded-2xl bg-slate-900 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700">
              <div>
                <p className="text-sm font-semibold text-white">
                  {studentName ? `${studentName}'s submission` : 'Submission video'}
                </p>
                <p className="text-xs text-slate-400">
                  {urlQuery.data
                    ? `Link expires in ${Math.floor(urlQuery.data.expiresIn / 60)} min`
                    : 'Loading secure link…'}
                </p>
              </div>
              <button
                type="button"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-700 hover:text-white transition"
                onClick={() => setOpen(false)}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative aspect-video bg-black flex items-center justify-center">
              {urlQuery.isLoading ? (
                <div className="flex flex-col items-center gap-2 text-slate-400">
                  <Loader2 className="h-8 w-8 animate-spin" />
                  <p className="text-xs">Generating secure link…</p>
                </div>
              ) : urlQuery.isError ? (
                <div className="text-center px-6">
                  <p className="text-sm text-red-400 font-medium">Failed to load video</p>
                  <p className="text-xs text-slate-500 mt-1">The video may have been removed or access was denied.</p>
                </div>
              ) : urlQuery.data ? (
                <video
                  key={urlQuery.data.videoUrl}
                  className="w-full h-full object-contain"
                  controls
                  autoPlay={false}
                  preload="metadata"
                  src={urlQuery.data.videoUrl}
                >
                  <p className="text-slate-400 text-sm">Your browser does not support video playback.</p>
                </video>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

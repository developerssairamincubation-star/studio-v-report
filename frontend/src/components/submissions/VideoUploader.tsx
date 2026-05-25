'use client';

import { useCallback, useRef, useState } from 'react';
import { Upload, Video, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useVideoUpload } from '@/lib/hooks/useSubmissions';
import { formatFileSize } from '@/lib/utils/formatFileSize';

const ALLOWED_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
const MAX_SIZE_MB = 500;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

export function VideoUploader({
  assignmentId,
  label = 'Upload Video',
  compact = false,
}: {
  assignmentId: string;
  label?: string;
  compact?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [fileError, setFileError] = useState<string | null>(null);
  const uploadMutation = useVideoUpload(assignmentId);

  const validateFile = (file: File) => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return 'Only MP4, WebM, and MOV files are accepted.';
    }

    if (file.size > MAX_SIZE_BYTES) {
      return `File must be smaller than ${MAX_SIZE_MB}MB.`;
    }

    return null;
  };

  const handleFileSelect = useCallback((file: File) => {
    const error = validateFile(file);
    setFileError(error);
    setSelectedFile(error ? null : file);
    setProgress(0);
  }, []);

  const handleDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      const file = event.dataTransfer.files[0];
      if (file) {
        handleFileSelect(file);
      }
    },
    [handleFileSelect],
  );

  return (
    <div className="space-y-4">
      <div
        role="button"
        tabIndex={0}
        onDrop={handleDrop}
        onDragOver={(event) => event.preventDefault()}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
        className="cursor-pointer rounded-md border border-dashed border-slate-300 bg-white p-6 text-center transition hover:border-brand-400 hover:bg-brand-50"
      >
        <Video className="mx-auto h-8 w-8 text-slate-400" />
        <p className="mt-3 text-sm font-medium text-slate-800">
          {selectedFile ? selectedFile.name : 'Drop your video here or click to browse'}
        </p>
        {selectedFile ? (
          <p className="mt-1 text-xs text-slate-500">{formatFileSize(selectedFile.size)}</p>
        ) : (
          <p className="mt-1 text-xs text-slate-500">MP4, WebM, or MOV up to {MAX_SIZE_MB}MB</p>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={ALLOWED_TYPES.join(',')}
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) {
              handleFileSelect(file);
            }
          }}
        />
      </div>

      {selectedFile ? (
        <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-slate-800">{selectedFile.name}</p>
            <p className="text-xs text-slate-500">{formatFileSize(selectedFile.size)}</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setSelectedFile(null)}
            disabled={uploadMutation.isPending}
          >
            <X className="h-3.5 w-3.5" />
            Remove
          </Button>
        </div>
      ) : null}

      {fileError ? <p className="text-sm text-red-600">{fileError}</p> : null}

      {uploadMutation.isPending ? (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-slate-500">
            <span>Uploading</span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      ) : null}

      <Button
        type="button"
        fullWidth={!compact}
        loading={uploadMutation.isPending}
        disabled={!selectedFile}
        onClick={() => {
          if (selectedFile) {
            uploadMutation.mutate({ file: selectedFile, onProgress: setProgress });
          }
        }}
      >
        <Upload className="h-3.5 w-3.5" />
        {label}
      </Button>
    </div>
  );
}

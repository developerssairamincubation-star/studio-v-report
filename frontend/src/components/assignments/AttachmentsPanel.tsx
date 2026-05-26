'use client';

import axios from 'axios';
import { useState } from 'react';
import { Download, Eye, FileText, Trash2, UploadCloud, X } from 'lucide-react';

import { assignmentsApi } from '@/lib/api/assignments.api';
import { toast } from '@/lib/stores/toast.store';
import type { Attachment } from '@/lib/types/assignment.types';
import { formatDateTime } from '@/lib/utils/formatDate';
import { formatFileSize } from '@/lib/utils/formatFileSize';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';

type ViewerState = {
  fileName: string;
  url: string;
  mimeType: string | null;
} | null;

type ViewerType = 'image' | 'pdf' | 'video' | 'audio' | null;

const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'avif', 'bmp']);
const VIDEO_EXTS = new Set(['mp4', 'webm', 'ogv', 'mov']);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'aac', 'flac', 'm4a']);

function resolveViewerType(mimeType: string | null, fileName: string): ViewerType {
  if (mimeType) {
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType === 'application/pdf') return 'pdf';
    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType.startsWith('audio/')) return 'audio';
  }
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  if (IMAGE_EXTS.has(ext)) return 'image';
  if (ext === 'pdf') return 'pdf';
  if (VIDEO_EXTS.has(ext)) return 'video';
  if (AUDIO_EXTS.has(ext)) return 'audio';
  return null;
}

function AttachmentViewer({ viewer, onClose }: { viewer: ViewerState; onClose: () => void }) {
  if (!viewer) return null;
  const type = resolveViewerType(viewer.mimeType, viewer.fileName);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/60 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-[1.75rem] border border-white/80 bg-white shadow-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-6 py-4">
          <p className="truncate pr-4 font-semibold text-surface-ink">{viewer.fileName}</p>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-surface-subtle transition-colors hover:bg-slate-100 hover:text-surface-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-slate-50 p-4">
          {type === 'image' && (
            <img
              src={viewer.url}
              alt={viewer.fileName}
              className="max-h-full max-w-full rounded-lg object-contain"
            />
          )}
          {type === 'pdf' && (
            <iframe
              src={viewer.url}
              title={viewer.fileName}
              className="h-[75vh] w-full rounded-lg border-0"
            />
          )}
          {type === 'video' && (
            <video controls className="max-h-[75vh] max-w-full rounded-lg">
              <source src={viewer.url} type={viewer.mimeType ?? undefined} />
              Your browser does not support this video format.
            </video>
          )}
          {type === 'audio' && (
            <div className="w-full max-w-lg">
              <audio controls className="w-full">
                <source src={viewer.url} type={viewer.mimeType ?? undefined} />
                Your browser does not support this audio format.
              </audio>
            </div>
          )}
          {type === null && (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <FileText className="h-12 w-12 text-slate-300" />
              <p className="text-sm text-surface-subtle">This file type cannot be previewed in the browser.</p>
              <a
                href={viewer.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-semibold text-brand-700 underline underline-offset-2"
              >
                Download to view
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function AttachmentsPanel({
  assignmentId,
  attachments,
  readOnly,
  onRefresh,
}: {
  assignmentId: string;
  attachments: Attachment[];
  readOnly?: boolean;
  onRefresh: () => Promise<unknown> | unknown;
}) {
  const [isUploading, setIsUploading] = useState(false);
  const [viewer, setViewer] = useState<ViewerState>(null);

  const uploadFile = async (file: File) => {
    setIsUploading(true);
    let uploadTicket: Awaited<ReturnType<typeof assignmentsApi.createUploadUrl>> | null = null;

    try {
      uploadTicket = await assignmentsApi.createUploadUrl(assignmentId, {
        fileName: file.name,
        mimeType: file.type,
        fileSizeBytes: file.size,
      });
    } catch {
      toast.error('Unable to prepare upload for this attachment.');
      setIsUploading(false);
      return;
    }

    try {
      await axios.put(uploadTicket.uploadUrl, file, {
        headers: {
          'Content-Type': file.type || 'application/octet-stream',
        },
        validateStatus: (status) => status >= 200 && status < 300,
      });
    } catch {
      toast.error('Unable to upload file to storage. The attachment was not saved.');
      setIsUploading(false);
      return;
    }

    try {
      await assignmentsApi.confirmUpload(assignmentId, uploadTicket.attachmentId, {
        fileName: file.name,
        storageKey: uploadTicket.storageKey,
        mimeType: file.type,
        fileSizeBytes: file.size,
      });
      toast.success('Attachment uploaded.');
      await onRefresh();
    } catch {
      toast.error('File uploaded but failed to confirm. Refresh the page to verify.');
      await onRefresh();
    } finally {
      setIsUploading(false);
    }
  };

  const openViewer = async (attachment: Attachment) => {
    try {
      const result = await assignmentsApi.createDownloadUrl(assignmentId, attachment.id);
      setViewer({ fileName: attachment.fileName, url: result.downloadUrl, mimeType: attachment.mimeType });
    } catch {
      toast.error('Unable to open this attachment.');
    }
  };

  const downloadFile = async (attachmentId: string) => {
    try {
      const result = await assignmentsApi.createDownloadUrl(assignmentId, attachmentId);
      window.open(result.downloadUrl, '_blank', 'noopener,noreferrer');
    } catch {
      toast.error('Unable to create a download link.');
    }
  };

  const deleteFile = async (attachmentId: string) => {
    await assignmentsApi.removeAttachment(assignmentId, attachmentId);
    toast.success('Attachment deleted.');
    await onRefresh();
  };

  return (
    <>
      <AttachmentViewer viewer={viewer} onClose={() => setViewer(null)} />

      <div className="space-y-4">
        {!readOnly ? (
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-[1.75rem] border border-dashed border-brand-200 bg-brand-50/70 px-6 py-8 text-center">
            <UploadCloud className="h-7 w-7 text-brand-700" />
            <span className="mt-3 text-sm font-semibold text-brand-900">Upload teacher attachment</span>
            <span className="mt-1 text-sm text-brand-800/70">PDFs, video samples, or supporting files</span>
            <input
              type="file"
              className="hidden"
              disabled={isUploading}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) {
                  return;
                }
                void uploadFile(file);
                event.target.value = '';
              }}
            />
            {isUploading ? <span className="mt-3 text-sm text-brand-700">Uploading...</span> : null}
          </label>
        ) : null}

        <div className="space-y-3">
          {attachments.length ? (
            attachments.map((attachment) => (
              <div
                key={attachment.id}
                className="flex flex-col gap-3 rounded-[1.5rem] border border-white/70 bg-white/90 p-4 shadow-sm md:flex-row md:items-center md:justify-between"
              >
                <div>
                  <p className="font-semibold text-surface-ink">{attachment.fileName}</p>
                  <p className="text-sm text-surface-subtle">
                    {formatFileSize(attachment.fileSizeBytes)} · Uploaded {formatDateTime(attachment.createdAt)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => void openViewer(attachment)}>
                    <Eye className="h-4 w-4" />
                    View
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => void downloadFile(attachment.id)}>
                    <Download className="h-4 w-4" />
                    Download
                  </Button>
                  {!readOnly ? (
                    <ConfirmDialog
                      trigger={
                        <Button type="button" variant="ghost" size="sm">
                          <Trash2 className="h-4 w-4" />
                          Delete
                        </Button>
                      }
                      title="Delete attachment?"
                      description="This removes the record from the assignment and invalidates the attachment download link."
                      confirmLabel="Delete"
                      onConfirm={() => deleteFile(attachment.id)}
                    />
                  ) : null}
                </div>
              </div>
            ))
          ) : (
            <div className="rounded-[1.5rem] border border-dashed border-slate-200 bg-white/80 p-6 text-sm text-surface-subtle">
              No attachments yet.
            </div>
          )}
        </div>
      </div>
    </>
  );
}

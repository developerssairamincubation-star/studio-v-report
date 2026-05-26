'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { submissionsApi } from '../api/submissions.api';
import { toast } from '../stores/toast.store';
import type { Submission } from '../types/submission.types';
import { handleApiError } from '../utils/handleApiError';
import { queryKeys } from '../utils/queryKeys';

const IN_FLIGHT_STATUSES: Submission['status'][] = [
  'pending',
  'queued',
  'transcribing',
  'analyzing',
  'scoring',
];

export function useMySubmission(assignmentId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.submissions.mine(assignmentId),
    queryFn: () => submissionsApi.getMySubmission(assignmentId),
    enabled: enabled && Boolean(assignmentId),
    refetchInterval: (query) => {
      const submission = query.state.data;
      return submission && IN_FLIGHT_STATUSES.includes(submission.status) ? 10_000 : false;
    },
  });
}

export function useSubmissions(
  assignmentId: string,
  params?: { limit?: number; offset?: number; status?: string },
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.submissions.list(assignmentId, params),
    queryFn: () => submissionsApi.list(assignmentId, params),
    enabled: enabled && Boolean(assignmentId),
  });
}

export function useSubmissionDetail(submissionId: string | null, enabled = true) {
  return useQuery({
    queryKey: queryKeys.submissions.detail(submissionId ?? ''),
    queryFn: () => submissionsApi.getById(submissionId!),
    enabled: enabled && Boolean(submissionId),
    refetchInterval: (query) => {
      const submission = query.state.data;
      return submission && IN_FLIGHT_STATUSES.includes(submission.status) ? 10_000 : false;
    },
  });
}

export function useSubmissionReport(submissionId: string, enabled = true) {
  return useQuery({
    queryKey: [...queryKeys.submissions.detail(submissionId), 'report'],
    queryFn: () => submissionsApi.getReport(submissionId),
    enabled: enabled && Boolean(submissionId),
  });
}

export function useVideoUpload(assignmentId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      file,
      onProgress,
    }: {
      file: File;
      onProgress?: (percentage: number) => void;
    }) => {
      const upload = await submissionsApi.requestUploadUrl(assignmentId, {
        fileName: file.name,
        mimeType: file.type,
        fileSizeBytes: file.size,
      });

      await submissionsApi.uploadToS3(upload.uploadUrl, file, onProgress);
      return submissionsApi.confirmUpload(assignmentId, upload.submissionId);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.submissions.mine(assignmentId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.submissions.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.assignments.detail(assignmentId) }),
      ]);
      toast.success('Video submitted. AI evaluation is queued.');
    },
    onError: (error) => handleApiError(error),
  });
}

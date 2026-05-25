'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FieldValues, UseFormSetError } from 'react-hook-form';

import { gradesApi } from '../api/grades.api';
import { toast } from '../stores/toast.store';
import { handleApiError } from '../utils/handleApiError';
import { queryKeys } from '../utils/queryKeys';

export function useGrade(submissionId: string | null, enabled = true) {
  return useQuery({
    queryKey: queryKeys.grades.detail(submissionId ?? ''),
    queryFn: () => gradesApi.getBySubmission(submissionId!),
    enabled: enabled && Boolean(submissionId),
  });
}

export function useClassroomGrades(
  classroomId: string,
  params?: { limit?: number; offset?: number },
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.grades.list(classroomId, params),
    queryFn: () => gradesApi.listByClassroom(classroomId, params),
    enabled: enabled && Boolean(classroomId),
  });
}

export function useCreateGrade<TFieldValues extends FieldValues>(
  submissionId: string,
  setError?: UseFormSetError<TFieldValues>,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: {
      isAiApproved: boolean;
      finalMarks?: number;
      teacherNotes?: string;
      overrideReason?: string;
    }) => gradesApi.create(submissionId, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.grades.detail(submissionId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.submissions.detail(submissionId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.grades.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.submissions.all }),
      ]);
      toast.success('Grade published to student.');
    },
    onError: (error) => handleApiError(error, setError),
  });
}

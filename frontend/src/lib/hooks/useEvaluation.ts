'use client';

import { useQuery } from '@tanstack/react-query';

import { evaluationsApi } from '../api/evaluations.api';
import { queryKeys } from '../utils/queryKeys';

export function useEvaluation(submissionId: string | null, enabled = true) {
  return useQuery({
    queryKey: queryKeys.evaluations.detail(submissionId ?? ''),
    queryFn: () => evaluationsApi.getBySubmission(submissionId!),
    enabled: enabled && Boolean(submissionId),
    staleTime: 5 * 60 * 1000,
  });
}

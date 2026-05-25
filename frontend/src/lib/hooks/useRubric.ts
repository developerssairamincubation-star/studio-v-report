'use client';

import { useQuery } from '@tanstack/react-query';

import { assignmentsApi } from '../api/assignments.api';
import { queryKeys } from '../utils/queryKeys';

export function useRubric(assignmentId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.assignments.rubric(assignmentId),
    queryFn: () => assignmentsApi.rubric(assignmentId),
    enabled: enabled && Boolean(assignmentId),
  });
}

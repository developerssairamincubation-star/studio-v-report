'use client';

import { useQuery } from '@tanstack/react-query';

import { assignmentsApi } from '../api/assignments.api';
import { queryKeys } from '../utils/queryKeys';

export function useAttachments(assignmentId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.assignments.attachments(assignmentId),
    queryFn: () => assignmentsApi.attachments(assignmentId),
    enabled: enabled && Boolean(assignmentId),
  });
}

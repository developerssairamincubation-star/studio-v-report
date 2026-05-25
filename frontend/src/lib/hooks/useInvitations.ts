'use client';

import { useQuery } from '@tanstack/react-query';

import { invitationsApi } from '../api/invitations.api';
import { queryKeys } from '../utils/queryKeys';

export function useInvitations(classroomId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.classrooms.invitations(classroomId),
    queryFn: () => invitationsApi.list(classroomId),
    enabled: enabled && Boolean(classroomId),
  });
}

'use client';

import { useQuery } from '@tanstack/react-query';

import { membersApi } from '../api/members.api';
import { queryKeys } from '../utils/queryKeys';

export function useClassroomMembers(classroomId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.classrooms.members(classroomId),
    queryFn: () => membersApi.list(classroomId),
    enabled: enabled && Boolean(classroomId),
  });
}

'use client';

import { useQuery } from '@tanstack/react-query';

import { assignmentsApi } from '../api/assignments.api';
import { queryKeys } from '../utils/queryKeys';

export function useAssignments(classroomId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.classrooms.assignments(classroomId),
    queryFn: () => assignmentsApi.list(classroomId),
    enabled: enabled && Boolean(classroomId),
  });
}

export function useAssignment(id: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.assignments.detail(id),
    queryFn: () => assignmentsApi.getById(id),
    enabled: enabled && Boolean(id),
  });
}

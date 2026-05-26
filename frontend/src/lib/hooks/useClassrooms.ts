'use client';

import { useQuery } from '@tanstack/react-query';

import { assignmentsApi } from '../api/assignments.api';
import { classroomsApi } from '../api/classrooms.api';
import { queryKeys } from '../utils/queryKeys';

export function useClassrooms(params?: {
  limit?: number;
  offset?: number;
  status?: string;
  institutionId?: string;
  academicYear?: string;
  sortBy?: 'name' | 'created' | 'academicYear';
}) {
  return useQuery({
    queryKey: queryKeys.classrooms.list(params),
    queryFn: () => classroomsApi.list(params),
  });
}

export function useClassroom(id: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.classrooms.detail(id),
    queryFn: () => classroomsApi.getById(id),
    enabled: enabled && Boolean(id),
  });
}

export function useClassroomAssignments(classroomId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.classrooms.assignments(classroomId),
    queryFn: () => assignmentsApi.list(classroomId),
    enabled: enabled && Boolean(classroomId),
  });
}

export function useAvailableTeachers(classroomId: string, enabled = true) {
  return useQuery({
    queryKey: [...queryKeys.classrooms.detail(classroomId), 'available-teachers'],
    queryFn: () => classroomsApi.getAvailableTeachers(classroomId),
    enabled: enabled && Boolean(classroomId),
  });
}

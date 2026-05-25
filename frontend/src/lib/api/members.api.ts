import { apiClient } from './axios';
import type { ApiResponse } from '../types/api.types';
import type { ClassroomMembersResponse } from '../types/classroom.types';

export const membersApi = {
  list: (classroomId: string) =>
    apiClient
      .get<ApiResponse<ClassroomMembersResponse>>(`/classrooms/${classroomId}/members`)
      .then((response) => response.data.data),

  addTeacher: (classroomId: string, userId: string) =>
    apiClient
      .post<ApiResponse<{ id: string }>>(`/classrooms/${classroomId}/teachers`, { userId })
      .then((response) => response.data.data),

  removeTeacher: (classroomId: string, userId: string) =>
    apiClient.delete<ApiResponse<{ removed: true }>>(`/classrooms/${classroomId}/teachers/${userId}`),

  removeStudent: (classroomId: string, userId: string) =>
    apiClient.delete<ApiResponse<{ removed: true }>>(`/classrooms/${classroomId}/students/${userId}`),
};

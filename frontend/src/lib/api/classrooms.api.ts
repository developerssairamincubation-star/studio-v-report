import { apiClient } from './axios';
import type { ApiResponse, PaginatedResponse } from '../types/api.types';
import type {
  Classroom,
  AvailableTeacher,
  CreateClassroomPayload,
  JoinClassroomResult,
  UpdateClassroomPayload,
} from '../types/classroom.types';

export const classroomsApi = {
  list: (params?: {
    limit?: number;
    offset?: number;
    status?: string;
    institutionId?: string;
    academicYear?: string;
    sortBy?: 'name' | 'created' | 'academicYear';
  }) =>
    apiClient.get<PaginatedResponse<Classroom>>('/classrooms', { params }).then((response) => response.data),

  create: (payload: CreateClassroomPayload) =>
    apiClient.post<ApiResponse<Classroom>>('/classrooms', payload).then((response) => response.data.data),

  getById: (id: string) =>
    apiClient.get<ApiResponse<Classroom>>(`/classrooms/${id}`).then((response) => response.data.data),

  update: (id: string, payload: UpdateClassroomPayload) =>
    apiClient.patch<ApiResponse<Classroom>>(`/classrooms/${id}`, payload).then((response) => response.data.data),

  updateStatus: (id: string, status: 'active' | 'archived' | 'deleted') =>
    apiClient
      .patch<ApiResponse<Classroom>>(`/classrooms/${id}/status`, { status })
      .then((response) => response.data.data),

  resetJoinCode: (id: string) =>
    apiClient.post<ApiResponse<Classroom>>(`/classrooms/${id}/join-code/reset`).then((response) => response.data.data),

  join: (joinCode: string) =>
    apiClient
      .post<ApiResponse<JoinClassroomResult>>('/classrooms/join', { joinCode })
      .then((response) => response.data.data),

  remove: (id: string) =>
    apiClient.delete<ApiResponse<Classroom>>(`/classrooms/${id}`).then((response) => response.data.data),

  getAvailableTeachers: (id: string) =>
    apiClient.get<ApiResponse<AvailableTeacher[]>>(`/classrooms/${id}/available-teachers`).then((response) => response.data.data),
};

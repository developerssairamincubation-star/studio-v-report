import { apiClient } from './axios';
import type { ApiResponse, PaginatedResponse } from '../types/api.types';
import type { ClassroomGradeRow, Grade } from '../types/grade.types';

export const gradesApi = {
  create: (
    submissionId: string,
    payload: {
      isAiApproved: boolean;
      finalMarks?: number;
      teacherNotes?: string;
      overrideReason?: string;
    },
  ) =>
    apiClient
      .post<ApiResponse<Grade>>(`/submissions/${submissionId}/grade`, payload)
      .then((response) => response.data.data),

  getBySubmission: (submissionId: string) =>
    apiClient
      .get<ApiResponse<Grade | null>>(`/submissions/${submissionId}/grade`)
      .then((response) => response.data.data),

  listByClassroom: (classroomId: string, params?: { limit?: number; offset?: number }) =>
    apiClient
      .get<PaginatedResponse<ClassroomGradeRow>>(`/classrooms/${classroomId}/grades`, {
        params,
      })
      .then((response) => response.data),
};

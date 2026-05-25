import { apiClient } from './axios';
import type { ApiResponse } from '../types/api.types';
import type { ClassroomInvitation, SendInvitationsResult } from '../types/classroom.types';

export const invitationsApi = {
  list: (classroomId: string) =>
    apiClient
      .get<ApiResponse<ClassroomInvitation[]>>(`/classrooms/${classroomId}/invitations`)
      .then((response) => response.data.data),

  send: (classroomId: string, emails: string[]) =>
    apiClient
      .post<ApiResponse<SendInvitationsResult>>(`/classrooms/${classroomId}/invitations`, { emails })
      .then((response) => response.data.data),

  revoke: (invitationId: string) =>
    apiClient
      .delete<ApiResponse<ClassroomInvitation>>(`/invitations/${invitationId}`)
      .then((response) => response.data.data),
};

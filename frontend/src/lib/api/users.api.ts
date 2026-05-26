import { apiClient } from './axios';
import type { ApiResponse, PaginatedResponse } from '../types/api.types';
import type { CreateUserPayload, UpdateProfilePayload, UpdateUserPayload, User } from '../types/user.types';

export const usersApi = {
  me: () => apiClient.get<ApiResponse<User>>('/users/me').then((response) => response.data.data),

  updateMe: (payload: UpdateProfilePayload) =>
    apiClient.patch<ApiResponse<User>>('/users/me', payload).then((response) => response.data.data),

  listByInstitution: (
    institutionId: string,
    params?: { role?: 'admin' | 'staff' | 'student'; limit?: number; offset?: number },
  ) =>
    apiClient
      .get<PaginatedResponse<User>>(`/institutions/${institutionId}/users`, { params })
      .then((response) => response.data),

  create: (institutionId: string, payload: CreateUserPayload) =>
    apiClient
      .post<ApiResponse<User>>(`/institutions/${institutionId}/users`, payload)
      .then((response) => response.data.data),

  getById: (id: string) =>
    apiClient.get<ApiResponse<User>>(`/users/${id}`).then((response) => response.data.data),

  update: (id: string, payload: UpdateUserPayload) =>
    apiClient.patch<ApiResponse<User>>(`/users/${id}`, payload).then((response) => response.data.data),

  remove: (id: string) =>
    apiClient.delete<ApiResponse<User>>(`/users/${id}`).then((response) => response.data.data),

  sendPasswordReset: (id: string) =>
    apiClient
      .post<ApiResponse<{ sent: boolean }>>(`/users/${id}/reset-password`)
      .then((response) => response.data.data),
};

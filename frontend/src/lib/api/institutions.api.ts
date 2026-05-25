import { apiClient } from './axios';
import type { ApiResponse, PaginatedResponse } from '../types/api.types';
import type {
  CreateInstitutionPayload,
  Institution,
  UpdateInstitutionPayload,
} from '../types/institution.types';

export const institutionsApi = {
  list: (params?: { limit?: number; offset?: number; isActive?: boolean }) =>
    apiClient
      .get<PaginatedResponse<Institution>>('/institutions', {
        params: {
          ...params,
          isActive: params?.isActive === undefined ? undefined : String(params.isActive),
        },
      })
      .then((response) => response.data),

  getById: (id: string) =>
    apiClient.get<ApiResponse<Institution>>(`/institutions/${id}`).then((response) => response.data.data),

  create: (payload: CreateInstitutionPayload) =>
    apiClient.post<ApiResponse<Institution>>('/institutions', payload).then((response) => response.data.data),

  update: (id: string, payload: UpdateInstitutionPayload) =>
    apiClient
      .patch<ApiResponse<Institution>>(`/institutions/${id}`, payload)
      .then((response) => response.data.data),

  deactivate: (id: string) =>
    apiClient.delete<ApiResponse<Institution>>(`/institutions/${id}`).then((response) => response.data.data),
};

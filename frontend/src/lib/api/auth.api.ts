import { apiClient } from './axios';
import type { ApiResponse } from '../types/api.types';
import type {
  AuthResult,
  InvitationValidationResponse,
  LoginPayload,
  RegisterPayload,
} from '../types/auth.types';

export const authApi = {
  login: (payload: LoginPayload) =>
    apiClient.post<ApiResponse<AuthResult>>('/auth/login', payload).then((response) => response.data.data),

  register: (payload: RegisterPayload) =>
    apiClient
      .post<ApiResponse<AuthResult>>('/auth/register', payload)
      .then((response) => response.data.data),

  refresh: () =>
    apiClient.post<ApiResponse<AuthResult>>('/auth/refresh').then((response) => response.data.data),

  logout: () => apiClient.post('/auth/logout'),

  logoutAll: () => apiClient.post('/auth/logout-all'),

  forgotPassword: (email: string) => apiClient.post('/auth/forgot-password', { email }),

  resetPassword: (token: string, password: string) =>
    apiClient.post('/auth/reset-password', { token, password }),

  loginWithGoogle: (idToken: string) =>
    apiClient.post<ApiResponse<AuthResult>>('/auth/google', { idToken }).then((response) => response.data.data),

  validateInvitation: (token: string) =>
    apiClient
      .get<ApiResponse<InvitationValidationResponse>>('/invitations/validate', { params: { token } })
      .then((response) => response.data.data),
};

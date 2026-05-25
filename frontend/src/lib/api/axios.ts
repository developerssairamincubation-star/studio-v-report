'use client';

import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';

import { useAuthStore } from '../stores/auth.store';
import type { ApiErrorEnvelope, ApiResponse } from '../types/api.types';
import type { AuthResult } from '../types/auth.types';

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let isRefreshing = false;
let refreshQueue: Array<(token: string) => void> = [];

const DEFAULT_API_BASE_URL = 'http://localhost:3000/api/v1';

function resolveApiBaseUrl() {
  const rawBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();

  if (!rawBaseUrl) {
    return DEFAULT_API_BASE_URL;
  }

  return rawBaseUrl.replace(/\/+$/, '');
}

export const apiClient = axios.create({
  baseURL: resolveApiBaseUrl(),
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorEnvelope>) => {
    const original = error.config as RetryableConfig | undefined;
    const isRefreshEndpoint = original?.url?.includes('/auth/refresh');

    if (!original || isRefreshEndpoint) {
      return Promise.reject(error);
    }

    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;

      if (isRefreshing) {
        return new Promise((resolve) => {
          refreshQueue.push((token) => {
            original.headers.set('Authorization', `Bearer ${token}`);
            resolve(apiClient(original));
          });
        });
      }

      isRefreshing = true;
      try {
        const response = await apiClient.post<ApiResponse<AuthResult>>('/auth/refresh');
        const { user, accessToken } = response.data.data;
        useAuthStore.getState().setSession(user, accessToken);
        refreshQueue.forEach((callback) => callback(accessToken));
        refreshQueue = [];
        original.headers.set('Authorization', `Bearer ${accessToken}`);
        return apiClient(original);
      } catch (refreshError) {
        useAuthStore.getState().clearSession();
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

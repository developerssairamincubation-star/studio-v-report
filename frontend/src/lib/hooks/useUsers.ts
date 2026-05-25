'use client';

import { useQuery } from '@tanstack/react-query';

import { usersApi } from '../api/users.api';
import { queryKeys } from '../utils/queryKeys';

export function useUsers(
  institutionId: string,
  params?: { role?: 'admin' | 'staff' | 'student'; limit?: number; offset?: number },
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.users.list(institutionId, params),
    queryFn: () => usersApi.listByInstitution(institutionId, params),
    enabled: enabled && Boolean(institutionId),
  });
}

export function useUser(id: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.users.detail(id),
    queryFn: () => usersApi.getById(id),
    enabled: enabled && Boolean(id),
  });
}

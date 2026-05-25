'use client';

import { useQuery } from '@tanstack/react-query';

import { usersApi } from '../api/users.api';
import { queryKeys } from '../utils/queryKeys';

export function useCurrentUser(enabled = true) {
  return useQuery({
    queryKey: queryKeys.auth.me,
    queryFn: usersApi.me,
    enabled,
  });
}

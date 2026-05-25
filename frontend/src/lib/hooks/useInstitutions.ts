'use client';

import { useQuery } from '@tanstack/react-query';

import { institutionsApi } from '../api/institutions.api';
import { queryKeys } from '../utils/queryKeys';

export function useInstitutions(params?: { limit?: number; offset?: number; isActive?: boolean }) {
  return useQuery({
    queryKey: queryKeys.institutions.list(params),
    queryFn: () => institutionsApi.list(params),
  });
}

export function useInstitution(id: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.institutions.detail(id),
    queryFn: () => institutionsApi.getById(id),
    enabled,
  });
}

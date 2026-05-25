'use client';

import type { UserRole } from '@/lib/types/auth.types';
import { useAuthStore } from '@/lib/stores/auth.store';

export function RoleBoundary({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const user = useAuthStore((state) => state.user);

  if (!user || !allowedRoles.includes(user.role)) {
    return null;
  }

  return <>{children}</>;
}

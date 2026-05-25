import { Badge } from '@/components/ui/badge';
import type { User } from '@/lib/types/user.types';

const variantMap: Record<User['role'], 'default' | 'success' | 'warning' | 'muted'> = {
  super_admin: 'default',
  admin: 'success',
  staff: 'warning',
  student: 'muted',
};

export function UserRoleBadge({ role }: { role: User['role'] }) {
  return <Badge variant={variantMap[role]}>{role.replace('_', ' ')}</Badge>;
}

import { Badge } from '@/components/ui/badge';
import type { ClassroomStatus } from '@/lib/types/classroom.types';

const variantMap: Record<ClassroomStatus, 'default' | 'warning' | 'danger'> = {
  active: 'default',
  archived: 'warning',
  deleted: 'danger',
};

export function ClassroomStatusBadge({ status }: { status: ClassroomStatus }) {
  return <Badge variant={variantMap[status]}>{status}</Badge>;
}

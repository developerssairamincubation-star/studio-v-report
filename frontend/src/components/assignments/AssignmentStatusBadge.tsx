import { Badge } from '@/components/ui/badge';
import type { AssignmentStatus } from '@/lib/types/assignment.types';

const variantMap: Record<AssignmentStatus, 'muted' | 'default' | 'warning' | 'danger'> = {
  draft: 'muted',
  published: 'default',
  closed: 'warning',
  archived: 'danger',
};

export function AssignmentStatusBadge({ status }: { status: AssignmentStatus }) {
  return <Badge variant={variantMap[status]}>{status}</Badge>;
}

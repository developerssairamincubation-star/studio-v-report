import Link from 'next/link';
import { Gauge, Clock3 } from 'lucide-react';

import { AssignmentStatusBadge } from './AssignmentStatusBadge';
import { DeadlineCountdown } from './DeadlineCountdown';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import type { Assignment } from '@/lib/types/assignment.types';
import { formatDateTime } from '@/lib/utils/formatDate';

export function AssignmentCard({
  assignment,
  classroomId,
  canEdit,
}: {
  assignment: Assignment;
  classroomId: string;
  canEdit?: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle>{assignment.title}</CardTitle>
            <CardDescription>{assignment.description}</CardDescription>
          </div>
          <AssignmentStatusBadge status={assignment.status} />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {assignment.creatorName ? (
          <p className="text-sm text-surface-subtle">
            Created by <span className="font-medium text-surface-ink">{assignment.creatorName}</span>
          </p>
        ) : null}

        <div className="flex flex-wrap gap-3 text-sm text-surface-subtle">
          <span className="flex items-center gap-2 rounded-2xl bg-slate-50 px-3 py-2">
            <Clock3 className="h-4 w-4 text-brand-600" />
            Due {formatDateTime(assignment.deadline)} · <DeadlineCountdown deadline={assignment.deadline} status={assignment.status} />
          </span>
          <span className="flex items-center gap-2 rounded-2xl bg-slate-50 px-3 py-2">
            <Gauge className="h-4 w-4 text-brand-600" />
            {assignment.totalMarks} marks
          </span>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link href={`/classrooms/${classroomId}/assignments/${assignment.id}`}>
            <Button variant="outline">View</Button>
          </Link>
          {canEdit ? (
            <Link href={`/classrooms/${classroomId}/assignments/${assignment.id}/edit`}>
              <Button variant="ghost">Edit</Button>
            </Link>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

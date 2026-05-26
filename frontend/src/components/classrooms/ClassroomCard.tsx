'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BookOpenText, Users } from 'lucide-react';

import { ClassroomStatusBadge } from './ClassroomStatusBadge';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import type { Classroom } from '@/lib/types/classroom.types';

export function ClassroomCard({
  classroom,
  onReactivate,
  showGrades,
}: {
  classroom: Classroom;
  onReactivate?: () => void;
  showGrades?: boolean;
}) {
  const router = useRouter();

  return (
    <Card
      className="h-full cursor-pointer transition-shadow hover:shadow-md"
      onClick={() => router.push(`/classrooms/${classroom.id}`)}
    >
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle>{classroom.name}</CardTitle>
            <CardDescription>{classroom.subjectCode || 'No subject code'}</CardDescription>
          </div>
          <ClassroomStatusBadge status={classroom.status} />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-surface-subtle">
          {classroom.description || 'This classroom is ready for enrollment, assignment publishing, and student participation.'}
        </p>

        <div className="grid gap-3 text-sm text-surface-subtle sm:grid-cols-2">
          <div className="flex items-center gap-2 rounded-2xl bg-slate-50 px-3 py-2">
            <Users className="h-4 w-4 text-brand-600" />
            <span>{classroom.coordinatorName}</span>
          </div>
          <div className="flex items-center gap-2 rounded-2xl bg-slate-50 px-3 py-2">
            <BookOpenText className="h-4 w-4 text-brand-600" />
            <span>
              {classroom.metrics?.activeStudentCount ?? 'Live'} students
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-3" onClick={(e) => e.stopPropagation()}>
          <Link href={`/classrooms/${classroom.id}`}>
            <Button variant="secondary" type="button">View</Button>
          </Link>
          <Link href={`/classrooms/${classroom.id}/assignments`}>
            <Button variant="outline" type="button">Assignments</Button>
          </Link>
          {showGrades ? (
            <Link href={`/classrooms/${classroom.id}/grades`}>
              <Button variant="outline" type="button">Grades</Button>
            </Link>
          ) : null}
          {classroom.status === 'archived' && onReactivate ? (
            <ConfirmDialog
              trigger={<Button variant="secondary" type="button">Reactivate</Button>}
              title="Reactivate classroom?"
              description="The classroom will be restored to active status. Students and teachers will regain access."
              confirmLabel="Reactivate"
              onConfirm={onReactivate}
            />
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

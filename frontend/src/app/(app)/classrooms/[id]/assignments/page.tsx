'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useParams } from 'next/navigation';

import { AssignmentCard } from '@/components/assignments/AssignmentCard';
import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAssignments } from '@/lib/hooks/useAssignments';
import { useClassroom } from '@/lib/hooks/useClassrooms';
import { useAuthStore } from '@/lib/stores/auth.store';

export default function AssignmentsPage() {
  const params = useParams<{ id: string }>();
  const user = useAuthStore((state) => state.user);
  const classroomQuery = useClassroom(params.id);
  const assignmentsQuery = useAssignments(params.id);
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'published' | 'closed' | 'archived'>('all');

  const assignments = useMemo(() => {
    const data = assignmentsQuery.data ?? [];
    if (statusFilter === 'all') {
      return data;
    }

    return data.filter((assignment) => assignment.status === statusFilter);
  }, [assignmentsQuery.data, statusFilter]);

  const canCreate = user?.role === 'staff' || user?.role === 'super_admin';

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: 'Classrooms', href: '/classrooms' },
          { label: classroomQuery.data?.name ?? 'Classroom', href: `/classrooms/${params.id}` },
          { label: 'Assignments' },
        ]}
      />
      <PageHeader
        title="Assignments"
        description="Browse assignment briefs, status transitions, deadlines, and linked teacher resources."
        action={
          canCreate ? (
            <Link href={`/classrooms/${params.id}/assignments/new`}>
              <Button>+ New Assignment</Button>
            </Link>
          ) : null
        }
      />

      <Tabs value={statusFilter} onValueChange={(value) => setStatusFilter(value as typeof statusFilter)}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          {user?.role !== 'student' ? <TabsTrigger value="draft">Draft</TabsTrigger> : null}
          <TabsTrigger value="published">Published</TabsTrigger>
          {user?.role !== 'student' ? <TabsTrigger value="closed">Closed</TabsTrigger> : null}
          {user?.role !== 'student' ? <TabsTrigger value="archived">Archived</TabsTrigger> : null}
        </TabsList>
      </Tabs>

      {assignments.length ? (
        <div className="grid gap-5 xl:grid-cols-2">
          {assignments.map((assignment) => (
            <AssignmentCard
              key={assignment.id}
              assignment={assignment}
              classroomId={params.id}
              canEdit={canCreate}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          title={user?.role === 'student' ? 'No published assignments in this classroom yet.' : 'No assignments yet.'}
          description={
            user?.role === 'student'
              ? 'Published assignments will appear here after your teacher releases them.'
              : 'Create the first assignment for this classroom and save it as a draft.'
          }
          action={
            canCreate ? (
              <Link href={`/classrooms/${params.id}/assignments/new`}>
                <Button>Create Assignment</Button>
              </Link>
            ) : undefined
          }
        />
      )}
    </div>
  );
}

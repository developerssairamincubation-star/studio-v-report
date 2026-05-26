'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { useQueries } from '@tanstack/react-query';

import { AssignmentCard } from '@/components/assignments/AssignmentCard';
import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { submissionsApi } from '@/lib/api/submissions.api';
import { useAssignments } from '@/lib/hooks/useAssignments';
import { useClassroom } from '@/lib/hooks/useClassrooms';
import { useAuthStore } from '@/lib/stores/auth.store';
import { queryKeys } from '@/lib/utils/queryKeys';

type StaffStatusFilter = 'all' | 'draft' | 'published' | 'closed' | 'archived';
type StudentTab = 'active' | 'completed' | 'expired';

export default function AssignmentsPage() {
  const params = useParams<{ id: string }>();
  const user = useAuthStore((state) => state.user);
  const classroomQuery = useClassroom(params.id);
  const assignmentsQuery = useAssignments(params.id);
  const [statusFilter, setStatusFilter] = useState<StaffStatusFilter>('all');
  const [studentTab, setStudentTab] = useState<StudentTab>('active');
  const isStudent = user?.role === 'student';

  const publishedAssignments = useMemo(
    () => (assignmentsQuery.data ?? []).filter((assignment) => assignment.status === 'published'),
    [assignmentsQuery.data],
  );

  const mineQueries = useQueries({
    queries: publishedAssignments.map((assignment) => ({
      queryKey: queryKeys.submissions.mine(assignment.id),
      queryFn: () => submissionsApi.getMySubmission(assignment.id),
      enabled: isStudent,
    })),
  });

  const submissionByAssignmentId = useMemo(() => {
    const map = new Map<string, boolean>();
    publishedAssignments.forEach((assignment, index) => {
      map.set(assignment.id, Boolean(mineQueries[index]?.data));
    });
    return map;
  }, [publishedAssignments, mineQueries]);

  const assignments = useMemo(() => {
    const data = assignmentsQuery.data ?? [];

    if (isStudent) {
      const now = Date.now();
      return publishedAssignments.filter((assignment) => {
        const hasSubmission = submissionByAssignmentId.get(assignment.id) ?? false;
        const expired = new Date(assignment.deadline).getTime() < now;

        if (studentTab === 'active') {
          return !expired && !hasSubmission;
        }
        if (studentTab === 'completed') {
          return hasSubmission;
        }
        return expired && !hasSubmission;
      });
    }

    if (statusFilter === 'all') {
      return data;
    }

    return data.filter((assignment) => assignment.status === statusFilter);
  }, [
    assignmentsQuery.data,
    isStudent,
    publishedAssignments,
    statusFilter,
    studentTab,
    submissionByAssignmentId,
  ]);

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

      {isStudent ? (
        <Tabs value={studentTab} onValueChange={(value) => setStudentTab(value as StudentTab)}>
          <TabsList>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="completed">Completed</TabsTrigger>
            <TabsTrigger value="expired">Expired</TabsTrigger>
          </TabsList>
        </Tabs>
      ) : (
        <Tabs value={statusFilter} onValueChange={(value) => setStatusFilter(value as StaffStatusFilter)}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="draft">Draft</TabsTrigger>
            <TabsTrigger value="published">Published</TabsTrigger>
            <TabsTrigger value="closed">Closed</TabsTrigger>
            <TabsTrigger value="archived">Archived</TabsTrigger>
          </TabsList>
        </Tabs>
      )}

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
          title={
            isStudent
              ? studentTab === 'active'
                ? 'No active assignments right now.'
                : studentTab === 'completed'
                  ? 'No completed assignments yet.'
                  : 'No missed assignments.'
              : 'No assignments yet.'
          }
          description={
            isStudent
              ? studentTab === 'active'
                ? 'Published assignments with upcoming deadlines will appear here.'
                : studentTab === 'completed'
                  ? 'Assignments you have submitted will appear here.'
                  : 'Assignments past deadline without a submission appear here.'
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

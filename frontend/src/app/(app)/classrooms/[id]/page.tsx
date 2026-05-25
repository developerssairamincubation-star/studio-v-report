'use client';

import Link from 'next/link';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'next/navigation';

import { AssignmentCard } from '@/components/assignments/AssignmentCard';
import { ClassroomStatusBadge } from '@/components/classrooms/ClassroomStatusBadge';
import { JoinCodeDisplay } from '@/components/classrooms/JoinCodeDisplay';
import { InvitationsTable } from '@/components/classrooms/InvitationsTable';
import { MembersTable } from '@/components/classrooms/MembersTable';
import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { assignmentsApi } from '@/lib/api/assignments.api';
import { classroomsApi } from '@/lib/api/classrooms.api';
import { useAssignments } from '@/lib/hooks/useAssignments';
import { useClassroom } from '@/lib/hooks/useClassrooms';
import { useClassroomMembers } from '@/lib/hooks/useClassroomMembers';
import { useInvitations } from '@/lib/hooks/useInvitations';
import { useAuthStore } from '@/lib/stores/auth.store';
import { toast } from '@/lib/stores/toast.store';
import { queryKeys } from '@/lib/utils/queryKeys';

export default function ClassroomDetailPage() {
  const params = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const classroomQuery = useClassroom(params.id);
  const membersQuery = useClassroomMembers(params.id);
  const invitationsQuery = useInvitations(params.id, user?.role !== 'student');
  const assignmentsQuery = useAssignments(params.id);

  const refreshClassroom = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.classrooms.detail(params.id) }),
    queryClient.invalidateQueries({ queryKey: queryKeys.classrooms.members(params.id) }),
    queryClient.invalidateQueries({ queryKey: queryKeys.classrooms.invitations(params.id) }),
    queryClient.invalidateQueries({ queryKey: queryKeys.classrooms.assignments(params.id) }),
  ]);

  const resetJoinCode = useMutation({
    mutationFn: () => classroomsApi.resetJoinCode(params.id),
    onSuccess: async () => {
      toast.success('Join code reset.');
      await refreshClassroom();
    },
    onError: () => toast.error('Unable to reset the join code.'),
  });

  const updateStatus = useMutation({
    mutationFn: (status: 'active' | 'archived' | 'deleted') => classroomsApi.updateStatus(params.id, status),
    onSuccess: async (_, status) => {
      const messages: Record<string, string> = {
        active: 'Classroom reactivated.',
        archived: 'Classroom archived.',
        deleted: 'Classroom deleted.',
      };
      toast.success(messages[status] ?? 'Status updated.');
      await refreshClassroom();
    },
    onError: () => toast.error('Unable to update classroom status.'),
  });

  if (classroomQuery.isLoading || !user) {
    return <div className="rounded-[1.5rem] border border-white/70 bg-white/90 p-6 shadow-card">Loading classroom...</div>;
  }

  if (!classroomQuery.data) {
    return <div className="rounded-[1.5rem] border border-red-200 bg-red-50 p-6 text-red-700">Classroom not found.</div>;
  }

  const classroom = classroomQuery.data;
  const isCoordinator = user.id === classroom.coordinatorId || user.role === 'super_admin';
  const isStaff = user.role === 'staff' || user.role === 'admin' || user.role === 'super_admin';
  const canManageAssignments = user.role === 'staff' || user.role === 'super_admin';
  const canViewInvitations = user.role !== 'student';

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Classrooms', href: '/classrooms' }, { label: classroom.name }]} />
      <PageHeader
        title={classroom.name}
        description={classroom.description || 'Classroom overview, assignment activity, and enrollment surfaces.'}
        action={<ClassroomStatusBadge status={classroom.status} />}
      />

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardHeader>
            <CardTitle>{classroom.subjectCode || 'General classroom'}</CardTitle>
            <CardDescription>Coordinator: {classroom.coordinatorName}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-3">
              <Link href={`/classrooms/${classroom.id}/members`}>
                <Button variant="outline">Members</Button>
              </Link>
              <Link href={`/classrooms/${classroom.id}/invitations`}>
                <Button variant="outline">Invitations</Button>
              </Link>
              <Link href={`/classrooms/${classroom.id}/assignments`}>
                <Button variant="outline">Assignments</Button>
              </Link>
              {isStaff ? (
                <Link href={`/classrooms/${classroom.id}/grades`}>
                  <Button variant="outline">Grades</Button>
                </Link>
              ) : null}
            </div>

            {isCoordinator ? (
              <div className="flex flex-wrap gap-3">
                {classroom.status === 'active' ? (
                  <>
                    <Button variant="ghost" loading={resetJoinCode.isPending} onClick={() => resetJoinCode.mutate()}>
                      Reset Join Code
                    </Button>
                    <ConfirmDialog
                      trigger={<Button variant="outline">Archive Classroom</Button>}
                      title="Archive classroom?"
                      description="Students lose active access while historical data stays in place. You can reactivate it later."
                      confirmLabel="Archive"
                      onConfirm={() => updateStatus.mutateAsync('archived')}
                    />
                    <ConfirmDialog
                      trigger={<Button variant="danger">Delete Classroom</Button>}
                      title="Delete classroom?"
                      description="This marks the classroom as deleted. This action cannot be undone."
                      confirmLabel="Delete"
                      onConfirm={() => updateStatus.mutateAsync('deleted')}
                    />
                  </>
                ) : classroom.status === 'archived' ? (
                  <>
                    <ConfirmDialog
                      trigger={<Button variant="secondary">Reactivate Classroom</Button>}
                      title="Reactivate classroom?"
                      description="The classroom will be restored to active status. Students and teachers will regain access."
                      confirmLabel="Reactivate"
                      onConfirm={() => updateStatus.mutateAsync('active')}
                    />
                    <ConfirmDialog
                      trigger={<Button variant="danger">Delete Classroom</Button>}
                      title="Delete classroom?"
                      description="This marks the classroom as deleted. This action cannot be undone."
                      confirmLabel="Delete"
                      onConfirm={() => updateStatus.mutateAsync('deleted')}
                    />
                  </>
                ) : null}
              </div>
            ) : null}
          </CardContent>
        </Card>

        {isStaff ? (
          <JoinCodeDisplay
            joinCode={classroom.joinCode}
            canReset={isCoordinator}
            onReset={isCoordinator ? () => resetJoinCode.mutateAsync() : undefined}
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Classroom Info</CardTitle>
              <CardDescription>Your enrollment details for this classroom.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-surface-subtle">
              <p>Coordinator: {classroom.coordinatorName}</p>
              <p>Active students: {classroom.metrics?.activeStudentCount ?? 'Unavailable'}</p>
            </CardContent>
          </Card>
        )}
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="assignments">Assignments</TabsTrigger>
          <TabsTrigger value="members">Members</TabsTrigger>
          {canViewInvitations ? <TabsTrigger value="invitations">Invitations</TabsTrigger> : null}
        </TabsList>

        <TabsContent value="overview" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Overview</CardTitle>
              <CardDescription>Role-aware summary of the classroom state.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-surface-subtle">Students</p>
                <p className="mt-2 text-2xl font-semibold text-surface-ink">{classroom.metrics?.activeStudentCount ?? membersQuery.data?.students.length ?? 0}</p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-surface-subtle">Assignments</p>
                <p className="mt-2 text-2xl font-semibold text-surface-ink">{assignmentsQuery.data?.length ?? 0}</p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-surface-subtle">Invitations</p>
                <p className="mt-2 text-2xl font-semibold text-surface-ink">{invitationsQuery.data?.length ?? 0}</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="assignments" className="mt-6">
          {assignmentsQuery.data?.length ? (
            <div className="grid gap-5 xl:grid-cols-2">
              {assignmentsQuery.data.slice(0, 4).map((assignment) => (
                <AssignmentCard
                  key={assignment.id}
                  assignment={assignment}
                  classroomId={classroom.id}
                  canEdit={canManageAssignments}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No assignments yet"
              description="Create the first assignment or return later after your teacher publishes one."
              action={
                canManageAssignments ? (
                  <Link href={`/classrooms/${classroom.id}/assignments/new`}>
                    <Button>Create Assignment</Button>
                  </Link>
                ) : undefined
              }
            />
          )}
        </TabsContent>

        <TabsContent value="members" className="mt-6">
          <div className="space-y-6">
            <MembersTable title="Teachers" members={membersQuery.data?.teachers ?? []} loading={membersQuery.isLoading} />
            <MembersTable title="Students" members={membersQuery.data?.students ?? []} loading={membersQuery.isLoading} />
          </div>
        </TabsContent>

        {canViewInvitations ? (
          <TabsContent value="invitations" className="mt-6">
            <InvitationsTable invitations={invitationsQuery.data?.slice(0, 5) ?? []} loading={invitationsQuery.isLoading} />
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}

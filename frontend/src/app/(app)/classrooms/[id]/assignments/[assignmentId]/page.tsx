'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams } from 'next/navigation';

import { AssignmentStatusBadge } from '@/components/assignments/AssignmentStatusBadge';
import { AttachmentsPanel } from '@/components/assignments/AttachmentsPanel';
import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { PageHeader } from '@/components/shared/PageHeader';
import { MySubmissionPanel } from '@/components/submissions/MySubmissionPanel';
import { SubmissionsTable } from '@/components/submissions/SubmissionsTable';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { assignmentsApi } from '@/lib/api/assignments.api';
import { useAssignment } from '@/lib/hooks/useAssignments';
import { useMySubmission } from '@/lib/hooks/useSubmissions';
import { useAuthStore } from '@/lib/stores/auth.store';
import { toast } from '@/lib/stores/toast.store';
import { toDateTimeLocal, formatDateTime } from '@/lib/utils/formatDate';
import { queryKeys } from '@/lib/utils/queryKeys';

export default function AssignmentDetailPage() {
  const params = useParams<{ id: string; assignmentId: string }>();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const assignmentQuery = useAssignment(params.assignmentId);
  const mySubmissionQuery = useMySubmission(params.assignmentId, user?.role === 'student');
  const [deadlineInput, setDeadlineInput] = useState('');

  const refreshAssignment = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.assignments.detail(params.assignmentId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.classrooms.assignments(params.id) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.assignments.attachments(params.assignmentId) }),
    ]);

  const statusMutation = useMutation({
    mutationFn: (status: string) => assignmentsApi.updateStatus(params.assignmentId, status),
    onSuccess: async (_, status) => {
      toast.success(`Assignment moved to ${status}.`);
      await refreshAssignment();
    },
    onError: () => toast.error('Unable to update assignment status.'),
  });

  const deadlineMutation = useMutation({
    mutationFn: (deadline: string) => assignmentsApi.updateDeadline(params.assignmentId, deadline),
    onSuccess: async () => {
      toast.success('Deadline updated.');
      await refreshAssignment();
    },
    onError: () => toast.error('Unable to update the deadline.'),
  });

  const removeAssignment = useMutation({
    mutationFn: () => assignmentsApi.remove(params.assignmentId),
    onSuccess: async () => {
      toast.success('Assignment deleted.');
      await queryClient.invalidateQueries({ queryKey: queryKeys.classrooms.assignments(params.id) });
    },
    onError: () => toast.error('Unable to delete this assignment.'),
  });

  const canManage = user?.role === 'staff' || user?.role === 'super_admin' || user?.role === 'admin';
  const isStudent = user?.role === 'student';
  const canReviewSubmissions = user ? user.role !== 'student' : false;
  const defaultTab = isStudent ? 'brief' : 'overview';

  const statusActions = useMemo(() => {
    const assignment = assignmentQuery.data;
    if (!assignment || !canManage) {
      return null;
    }

    switch (assignment.status) {
      case 'draft':
        return (
          <Button onClick={() => statusMutation.mutate('published')} loading={statusMutation.isPending}>
            Publish
          </Button>
        );
      case 'published':
        return (
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={() => statusMutation.mutate('draft')} loading={statusMutation.isPending}>
              Unpublish
            </Button>
            <ConfirmDialog
              trigger={<Button variant="outline">Close</Button>}
              title="Close assignment?"
              description="Students keep visibility but can no longer submit once the submissions domain is live."
              confirmLabel="Close"
              onConfirm={() => statusMutation.mutateAsync('closed')}
            />
          </div>
        );
      case 'closed':
        return (
          <ConfirmDialog
            trigger={<Button variant="outline">Archive</Button>}
            title="Archive assignment?"
            description="This is irreversible and removes the assignment from the active teaching workflow."
            confirmLabel="Archive"
            onConfirm={() => statusMutation.mutateAsync('archived')}
          />
        );
      default:
        return null;
    }
  }, [assignmentQuery.data, canManage, statusMutation]);

  if (assignmentQuery.isLoading || !assignmentQuery.data) {
    return <div className="rounded-[1.5rem] border border-white/70 bg-white/90 p-6 shadow-card">Loading assignment...</div>;
  }

  const assignment = assignmentQuery.data;
  const canEdit =
    user?.role === 'super_admin' ||
    user?.id === assignment.createdBy;

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: 'Classrooms', href: '/classrooms' },
          { label: 'Classroom', href: `/classrooms/${params.id}` },
          { label: 'Assignments', href: `/classrooms/${params.id}/assignments` },
          { label: assignment.title },
        ]}
      />
      <PageHeader
        title={assignment.title}
        description={`Created by ${assignment.creatorName} · Deadline: ${formatDateTime(assignment.deadline)} · ${assignment.totalMarks} marks`}
        action={<AssignmentStatusBadge status={assignment.status} />}
      />

      <div className="flex flex-wrap gap-3">
        {statusActions}
        {canEdit ? (
          <Link href={`/classrooms/${params.id}/assignments/${assignment.id}/edit`}>
            <Button variant="outline">Edit</Button>
          </Link>
        ) : null}
        {canEdit ? (
          <ConfirmDialog
            trigger={<Button variant="danger">Delete</Button>}
            title="Delete assignment?"
            description="This removes the assignment record from the backend."
            confirmLabel="Delete"
            onConfirm={() => removeAssignment.mutateAsync()}
          />
        ) : null}
      </div>

      {canManage && (assignment.status === 'published' || assignment.status === 'closed') ? (
        <Card>
          <CardHeader>
            <CardTitle>Extend Deadline</CardTitle>
            <CardDescription>The backend uses a dedicated deadline endpoint after creation.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 md:flex-row md:items-end">
            <div className="flex-1 space-y-2">
              <label className="text-sm font-medium text-surface-ink">New Deadline</label>
              <Input
                type="datetime-local"
                value={deadlineInput || toDateTimeLocal(assignment.deadline)}
                onChange={(event) => setDeadlineInput(event.target.value)}
              />
            </div>
            <Button
              loading={deadlineMutation.isPending}
              onClick={() => deadlineMutation.mutate(new Date(deadlineInput || toDateTimeLocal(assignment.deadline)).toISOString())}
            >
              Update Deadline
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <Tabs defaultValue={defaultTab}>
        <TabsList>
          <TabsTrigger value={isStudent ? 'brief' : 'overview'}>
            {isStudent ? 'Brief' : 'Overview'}
          </TabsTrigger>
          <TabsTrigger value="rubric">Rubric</TabsTrigger>
          <TabsTrigger value="attachments">Attachments</TabsTrigger>
          {isStudent ? <TabsTrigger value="submission">My Submission</TabsTrigger> : null}
          {canReviewSubmissions ? <TabsTrigger value="submissions">Submissions</TabsTrigger> : null}
        </TabsList>

        <TabsContent value="overview" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Description</CardTitle>
              <CardDescription>Assignment brief and AI scoring distribution.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="whitespace-pre-wrap text-sm text-surface-subtle">{assignment.description}</p>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-surface-subtle">Content</p>
                  <p className="mt-2 text-xl font-semibold text-surface-ink">{assignment.weights.contentRelevance}%</p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-surface-subtle">Factual</p>
                  <p className="mt-2 text-xl font-semibold text-surface-ink">{assignment.weights.factualAccuracy}%</p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-surface-subtle">Visual</p>
                  <p className="mt-2 text-xl font-semibold text-surface-ink">{assignment.weights.visualRelevance}%</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {assignment.submissionStats ? (
            <Card>
              <CardHeader>
                <CardTitle>Submission Stats</CardTitle>
                <CardDescription>Live counts from student video submissions and AI evaluation status.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-4">
                {Object.entries(assignment.submissionStats).map(([label, value]) => (
                  <div key={label} className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-surface-subtle">{label}</p>
                    <p className="mt-2 text-2xl font-semibold text-surface-ink">{value}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </TabsContent>

        <TabsContent value="brief" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Brief</CardTitle>
              <CardDescription>Read-only student view of the assignment brief and rubric.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="whitespace-pre-wrap text-sm text-surface-subtle">{assignment.description}</p>
              <div className="space-y-3">
                {assignment.rubricCriteria.map((criterion) => (
                  <div key={criterion.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-semibold text-surface-ink">{criterion.name}</p>
                      <p className="text-sm font-semibold text-brand-700">{criterion.weightPercentage}%</p>
                    </div>
                    {criterion.description ? <p className="mt-2 text-sm text-surface-subtle">{criterion.description}</p> : null}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rubric" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Rubric</CardTitle>
              <CardDescription>Criteria and weights used by the evaluation workflow.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {assignment.rubricCriteria.map((criterion) => (
                <div key={criterion.id} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold text-surface-ink">{criterion.name}</p>
                    <p className="text-sm font-semibold text-brand-700">{criterion.weightPercentage}%</p>
                  </div>
                  {criterion.description ? <p className="mt-2 text-sm text-surface-subtle">{criterion.description}</p> : null}
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="attachments" className="mt-6">
          <AttachmentsPanel
            assignmentId={assignment.id}
            attachments={assignment.attachments}
            readOnly={!canManage}
            onRefresh={refreshAssignment}
          />
        </TabsContent>

        <TabsContent value="submissions" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Submissions</CardTitle>
              <CardDescription>Student videos submitted for this assignment.</CardDescription>
            </CardHeader>
            <CardContent>
              <SubmissionsTable classroomId={params.id} assignmentId={assignment.id} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="submission" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>My Submission</CardTitle>
              <CardDescription>Upload your assignment video and track AI evaluation progress.</CardDescription>
            </CardHeader>
            <CardContent>
              <MySubmissionPanel
                assignmentId={assignment.id}
                allowResubmission={assignment.allowResubmission}
                totalMarks={assignment.totalMarks}
              />
            </CardContent>
          </Card>
        </TabsContent>

      </Tabs>
    </div>
  );
}

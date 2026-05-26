'use client';

import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';

import { AssignmentForm } from '@/components/assignments/AssignmentForm';
import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { assignmentsApi } from '@/lib/api/assignments.api';
import { useAssignment } from '@/lib/hooks/useAssignments';
import { useAuthStore } from '@/lib/stores/auth.store';
import { toast } from '@/lib/stores/toast.store';
import { toDateTimeLocal } from '@/lib/utils/formatDate';

export default function EditAssignmentPage() {
  const params = useParams<{ id: string; assignmentId: string }>();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const assignmentQuery = useAssignment(params.assignmentId);
  const [deadlineInput, setDeadlineInput] = useState('');

  useEffect(() => {
    const assignment = assignmentQuery.data;
    if (!assignment) return;
    const canEdit = user?.role === 'super_admin' || user?.id === assignment.createdBy;
    if (!canEdit) {
      toast.error('Only the assignment creator can edit this assignment.');
      router.replace(`/classrooms/${params.id}/assignments/${params.assignmentId}`);
    }
  }, [assignmentQuery.data, user, params.id, params.assignmentId, router]);

  const saveAssignment = useMutation({
    mutationFn: async (payload: Parameters<typeof assignmentsApi.create>[1]) => {
      if (!assignmentQuery.data) {
        throw new Error('Assignment not loaded');
      }

      await assignmentsApi.update(params.assignmentId, {
        title: payload.title,
        description: payload.description,
        totalMarks: payload.totalMarks,
        allowResubmission: payload.allowResubmission,
        weightContentRelevance: payload.weightContentRelevance,
        weightFactualAccuracy: payload.weightFactualAccuracy,
        weightVisualRelevance: payload.weightVisualRelevance,
      });

      await assignmentsApi.updateDeadline(params.assignmentId, payload.deadline);
      await assignmentsApi.replaceRubric(params.assignmentId, payload.rubricCriteria);
    },
    onSuccess: () => {
      toast.success('Assignment updated.');
      router.push(`/classrooms/${params.id}/assignments/${params.assignmentId}`);
    },
    onError: () => toast.error('Unable to update this assignment.'),
  });

  const updateDeadlineOnly = useMutation({
    mutationFn: (deadline: string) => assignmentsApi.updateDeadline(params.assignmentId, deadline),
    onSuccess: () => {
      toast.success('Deadline updated.');
      router.push(`/classrooms/${params.id}/assignments/${params.assignmentId}`);
    },
    onError: () => toast.error('Unable to update the deadline.'),
  });

  if (assignmentQuery.isLoading || !assignmentQuery.data) {
    return <div className="rounded-[1.5rem] border border-white/70 bg-white/90 p-6 shadow-card">Loading assignment...</div>;
  }

  const assignment = assignmentQuery.data;
  const isDraft = assignment.status === 'draft';

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: 'Classrooms', href: '/classrooms' },
          { label: 'Classroom', href: `/classrooms/${params.id}` },
          { label: 'Assignments', href: `/classrooms/${params.id}/assignments` },
          { label: assignment.title, href: `/classrooms/${params.id}/assignments/${params.assignmentId}` },
          { label: 'Edit' },
        ]}
      />
      <PageHeader
        title={isDraft ? 'Edit Assignment' : 'Assignment Locked'}
        description={
          isDraft
            ? 'Draft assignments can still update metadata, deadline, and rubric.'
            : 'This assignment is no longer in draft, so the main form is read-only. Use the dedicated deadline action below if needed.'
        }
      />

      <AssignmentForm
        initialValues={assignment}
        readOnly={!isDraft}
        loading={saveAssignment.isPending}
        onSubmit={(payload) => saveAssignment.mutate(payload)}
      />

      {!isDraft ? (
        <Card>
          <CardHeader>
            <CardTitle>Update Deadline</CardTitle>
            <CardDescription>Published and closed assignments continue to use the dedicated deadline mutation.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 md:flex-row md:items-end">
            <div className="flex-1">
              <label className="mb-2 block text-sm font-medium text-surface-ink">Deadline</label>
              <Input
                type="datetime-local"
                value={deadlineInput || toDateTimeLocal(assignment.deadline)}
                onChange={(event) => setDeadlineInput(event.target.value)}
              />
            </div>
            <Button
              loading={updateDeadlineOnly.isPending}
              onClick={() => {
                if (!deadlineInput) {
                  toast.error('Select a valid deadline.');
                  return;
                }
                updateDeadlineOnly.mutate(new Date(deadlineInput).toISOString());
              }}
            >
              Save Deadline
            </Button>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

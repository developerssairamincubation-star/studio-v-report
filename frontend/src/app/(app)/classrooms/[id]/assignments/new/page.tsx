'use client';

import { useMutation } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';

import { AssignmentForm } from '@/components/assignments/AssignmentForm';
import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { PageHeader } from '@/components/shared/PageHeader';
import { assignmentsApi } from '@/lib/api/assignments.api';
import { useClassroom } from '@/lib/hooks/useClassrooms';
import { toast } from '@/lib/stores/toast.store';

export default function NewAssignmentPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const classroomQuery = useClassroom(params.id);

  const createAssignment = useMutation({
    mutationFn: (payload: Parameters<typeof assignmentsApi.create>[1]) => assignmentsApi.create(params.id, payload),
    onSuccess: (assignment) => {
      toast.success('Assignment saved as draft.');
      router.push(`/classrooms/${params.id}/assignments/${assignment.id}`);
    },
    onError: () => toast.error('Unable to create this assignment.'),
  });

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: 'Classrooms', href: '/classrooms' },
          { label: classroomQuery.data?.name ?? 'Classroom', href: `/classrooms/${params.id}` },
          { label: 'Assignments', href: `/classrooms/${params.id}/assignments` },
          { label: 'New Assignment' },
        ]}
      />
      <PageHeader
        title="Create Assignment"
        description="Build the assignment brief, scoring weights, and rubric in one draft workflow."
      />
      <AssignmentForm loading={createAssignment.isPending} onSubmit={(payload) => createAssignment.mutate(payload)} />
    </div>
  );
}

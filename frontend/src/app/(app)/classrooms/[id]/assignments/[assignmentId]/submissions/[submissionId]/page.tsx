'use client';

import { useParams } from 'next/navigation';

import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { PageHeader } from '@/components/shared/PageHeader';
import { SubmissionDetailContent } from '@/components/submissions/SubmissionDetailContent';

export default function SubmissionDetailPage() {
  const params = useParams<{ id: string; assignmentId: string; submissionId: string }>();

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: 'Classrooms', href: '/classrooms' },
          { label: 'Classroom', href: `/classrooms/${params.id}` },
          { label: 'Assignment', href: `/classrooms/${params.id}/assignments/${params.assignmentId}` },
          { label: 'Submission Review' },
        ]}
      />
      <PageHeader variant="violet" title="Submission Review" description="Review AI evaluation and publish the final grade." />
      <SubmissionDetailContent
        classroomId={params.id}
        assignmentId={params.assignmentId}
        submissionId={params.submissionId}
      />
    </div>
  );
}

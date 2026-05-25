'use client';

import { useParams } from 'next/navigation';

import { ClassroomGradesTable } from '@/components/grades/ClassroomGradesTable';
import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { PageHeader } from '@/components/shared/PageHeader';

export default function ClassroomGradesPage() {
  const params = useParams<{ id: string }>();

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: 'Classrooms', href: '/classrooms' },
          { label: 'Classroom', href: `/classrooms/${params.id}` },
          { label: 'Grades' },
        ]}
      />
      <PageHeader variant="amber" title="Class Grades" description="Grade summary across evaluated classroom submissions." />
      <ClassroomGradesTable classroomId={params.id} />
    </div>
  );
}

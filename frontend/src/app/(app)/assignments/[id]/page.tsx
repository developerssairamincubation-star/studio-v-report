'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';

import { useAssignment } from '@/lib/hooks/useAssignments';

export default function DirectAssignmentPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const assignmentQuery = useAssignment(params.id);

  useEffect(() => {
    if (!assignmentQuery.data) {
      return;
    }

    router.replace(`/classrooms/${assignmentQuery.data.classroomId}/assignments/${assignmentQuery.data.id}`);
  }, [assignmentQuery.data, router]);

  return <div className="rounded-[1.5rem] border border-white/70 bg-white/90 p-6 shadow-card">Resolving assignment link...</div>;
}

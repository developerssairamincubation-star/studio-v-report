'use client';

import { useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

import { ClassroomForm } from '@/components/classrooms/ClassroomForm';
import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { classroomsApi } from '@/lib/api/classrooms.api';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { useInstitutions } from '@/lib/hooks/useInstitutions';
import { useUsers } from '@/lib/hooks/useUsers';
import { toast } from '@/lib/stores/toast.store';

export default function NewClassroomPage() {
  const router = useRouter();
  const currentUserQuery = useCurrentUser();
  const institutionsQuery = useInstitutions({ limit: 100, offset: 0 });
  const [selectedInstitutionId, setSelectedInstitutionId] = useState('');
  const isSuperAdmin = currentUserQuery.data?.role === 'super_admin';
  const isAdmin = currentUserQuery.data?.role === 'admin';
  const institutionId = isSuperAdmin ? selectedInstitutionId : currentUserQuery.data?.institutionId ?? '';
  const staffQuery = useUsers(institutionId, { role: 'staff', limit: 100, offset: 0 }, Boolean(institutionId));

  const createClassroom = useMutation({
    mutationFn: classroomsApi.create,
    onSuccess: (classroom) => {
      toast.success('Classroom created.');
      router.push(`/classrooms/${classroom.id}`);
    },
    onError: () => toast.error('Unable to create this classroom.'),
  });

  const institutionOptions = useMemo(
    () => institutionsQuery.data?.data.map((institution) => ({ id: institution.id, name: institution.name })) ?? [],
    [institutionsQuery.data],
  );
  const coordinatorOptions = useMemo(
    () => staffQuery.data?.data.map((staffMember) => ({ id: staffMember.id, fullName: staffMember.fullName })) ?? [],
    [staffQuery.data],
  );

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Classrooms', href: '/classrooms' }, { label: 'New Classroom' }]} />
      <PageHeader
        title="Create Classroom"
        description="Create a classroom, attach a coordinator, and make it ready for enrollment and assignment workflows."
      />
      <Card>
        <CardHeader>
          <CardTitle>Classroom Details</CardTitle>
          <CardDescription>
            Staff users create classrooms and become the coordinator automatically. Admins select a staff coordinator within their institution. Super admins can create classrooms cross-tenant by selecting both institution and coordinator.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ClassroomForm
            loading={createClassroom.isPending}
            showAdminFields={isSuperAdmin}
            showCoordinatorField={isAdmin}
            institutions={institutionOptions}
            coordinators={coordinatorOptions}
            selectedInstitutionId={selectedInstitutionId}
            onInstitutionChange={setSelectedInstitutionId}
            onSubmit={(payload) => {
              if (isSuperAdmin && (!payload.institutionId || !payload.coordinatorId)) {
                toast.error('Select both an institution and a coordinator.');
                return;
              }

              if (isAdmin && !payload.coordinatorId) {
                toast.error('Select a coordinator for this classroom.');
                return;
              }

              createClassroom.mutate(payload);
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}

'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ClassroomCard } from '@/components/classrooms/ClassroomCard';
import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { classroomsApi } from '@/lib/api/classrooms.api';
import { useClassrooms } from '@/lib/hooks/useClassrooms';
import { useInstitutions } from '@/lib/hooks/useInstitutions';
import { useAuthStore } from '@/lib/stores/auth.store';
import { toast } from '@/lib/stores/toast.store';
import { queryKeys } from '@/lib/utils/queryKeys';

export default function ClassroomsPage() {
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'archived' | 'deleted'>('active');
  const [sortBy, setSortBy] = useState<'name' | 'created' | 'academicYear'>('name');
  const [institutionFilter, setInstitutionFilter] = useState('');
  const [academicYearFilter, setAcademicYearFilter] = useState('');
  const institutionsQuery = useInstitutions(
    user?.role === 'super_admin' ? { limit: 50, offset: 0 } : undefined,
  );
  const classroomsQuery = useClassrooms({
    limit: 20,
    offset: 0,
    status: statusFilter === 'all' ? undefined : statusFilter,
    institutionId: user?.role === 'super_admin' ? institutionFilter || undefined : undefined,
    academicYear: academicYearFilter || undefined,
    sortBy,
  });

  const reactivate = useMutation({
    mutationFn: (classroomId: string) => classroomsApi.updateStatus(classroomId, 'active'),
    onSuccess: async () => {
      toast.success('Classroom reactivated.');
      await queryClient.invalidateQueries({ queryKey: queryKeys.classrooms.list() });
    },
    onError: () => toast.error('Unable to reactivate this classroom.'),
  });

  const classrooms = classroomsQuery.data?.data ?? [];

  if (!user) {
    return null;
  }

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Classrooms', href: '/classrooms' }]} />
      <PageHeader
        title="My Classrooms"
        description="Browse classrooms scoped to the current account role and drill into members, invitations, and assignments."
        action={
          <div className="flex flex-wrap gap-3">
            {user.role === 'student' ? (
              <Link href="/classrooms/join">
                <Button variant="outline">Join with Code</Button>
              </Link>
            ) : null}
            {(user.role === 'admin' || user.role === 'staff' || user.role === 'super_admin') ? (
              <Link href="/classrooms/new">
                <Button>+ New Classroom</Button>
              </Link>
            ) : null}
          </div>
        }
      />

      <Card>
        <CardContent className="flex flex-col gap-4 p-4 md:flex-row md:items-end">
          <div className="space-y-2 md:w-60">
            <label className="text-sm font-medium text-surface-ink">Status</label>
            <Select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
              <option value="deleted">Deleted</option>
              <option value="all">All</option>
            </Select>
          </div>

          {user.role === 'super_admin' ? (
            <div className="space-y-2 md:w-60">
              <label className="text-sm font-medium text-surface-ink">Institution</label>
              <Select value={institutionFilter} onChange={(event) => setInstitutionFilter(event.target.value)}>
                <option value="">All institutions</option>
                {institutionsQuery.data?.data.map((institution) => (
                  <option key={institution.id} value={institution.id}>
                    {institution.name}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}

          <div className="space-y-2 md:w-60">
            <label className="text-sm font-medium text-surface-ink">Academic Year</label>
            <Input
              value={academicYearFilter}
              placeholder="e.g. 2025-26"
              onChange={(event) => setAcademicYearFilter(event.target.value)}
            />
          </div>

          <div className="space-y-2 md:w-60">
            <label className="text-sm font-medium text-surface-ink">Sort By</label>
            <Select value={sortBy} onChange={(event) => setSortBy(event.target.value as typeof sortBy)}>
              <option value="name">Name</option>
              <option value="created">Created Date</option>
              <option value="academicYear">Academic Year</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {classrooms.length ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {classrooms.map((classroom) => {
            const isCoordinator =
              user?.id === classroom.coordinatorId || user?.role === 'super_admin';
            return (
              <ClassroomCard
                key={classroom.id}
                classroom={classroom}
                showGrades={user.role !== 'student'}
                onReactivate={
                  isCoordinator && classroom.status === 'archived'
                    ? () => reactivate.mutate(classroom.id)
                    : undefined
                }
              />
            );
          })}
        </div>
      ) : (
        <EmptyState
          title={user.role === 'student' ? "You're not enrolled in any classrooms yet." : "You haven't created any classrooms yet."}
          description={
            user.role === 'student'
              ? 'Use a classroom join code to enroll in your first teaching space.'
              : 'Create a classroom to start inviting students and publishing assignments.'
          }
          action={
            user.role === 'student' ? (
              <Link href="/classrooms/join">
                <Button>Join with Code</Button>
              </Link>
            ) : (
              <Link href="/classrooms/new">
                <Button>Create Classroom</Button>
              </Link>
            )
          }
        />
      )}
    </div>
  );
}

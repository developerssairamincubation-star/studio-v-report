'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { UserCheck } from 'lucide-react';

import { MembersTable } from '@/components/classrooms/MembersTable';
import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { membersApi } from '@/lib/api/members.api';
import { useAvailableTeachers, useClassroom } from '@/lib/hooks/useClassrooms';
import { useClassroomMembers } from '@/lib/hooks/useClassroomMembers';
import { useAuthStore } from '@/lib/stores/auth.store';
import { toast } from '@/lib/stores/toast.store';
import { queryKeys } from '@/lib/utils/queryKeys';

export default function ClassroomMembersPage() {
  const params = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const classroomQuery = useClassroom(params.id);
  const membersQuery = useClassroomMembers(params.id);
  const availableTeachersQuery = useAvailableTeachers(params.id);
  const [selectedTeacherIds, setSelectedTeacherIds] = useState<Set<string>>(new Set());

  const refreshMembers = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.classrooms.members(params.id) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.classrooms.detail(params.id) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.classrooms.list() }),
    ]);

  const addTeachers = useMutation({
    mutationFn: (teacherIds: string[]) =>
      Promise.all(teacherIds.map((id) => membersApi.addTeacher(params.id, id))),
    onSuccess: async (_, teacherIds) => {
      toast.success(`${teacherIds.length === 1 ? 'Teacher' : `${teacherIds.length} teachers`} added to classroom.`);
      setSelectedTeacherIds(new Set());
      await refreshMembers();
    },
    onError: () => toast.error('Unable to add one or more teachers.'),
  });

  function toggleTeacher(teacherId: string) {
    setSelectedTeacherIds((prev) => {
      const next = new Set(prev);
      if (next.has(teacherId)) {
        next.delete(teacherId);
      } else {
        next.add(teacherId);
      }
      return next;
    });
  }

  const removeTeacher = useMutation({
    mutationFn: (teacherId: string) => membersApi.removeTeacher(params.id, teacherId),
    onSuccess: async () => {
      toast.success('Teacher removed.');
      await refreshMembers();
    },
    onError: () => toast.error('Unable to remove this teacher.'),
  });

  const removeStudent = useMutation({
    mutationFn: (studentId: string) => membersApi.removeStudent(params.id, studentId),
    onSuccess: async () => {
      toast.success('Student removed.');
      await refreshMembers();
    },
    onError: () => toast.error('Unable to remove this student.'),
  });

  if (classroomQuery.isLoading || !classroomQuery.data || !user) {
    return <div className="rounded-[1.5rem] border border-white/70 bg-white/90 p-6 shadow-card">Loading members...</div>;
  }

  const isCoordinator = user.id === classroomQuery.data.coordinatorId || user.role === 'super_admin';
  const availableTeachers = availableTeachersQuery.data ?? [];

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: 'Classrooms', href: '/classrooms' },
          { label: classroomQuery.data?.name ?? 'Classroom', href: `/classrooms/${params.id}` },
          { label: 'Members' },
        ]}
      />
      <PageHeader
        title="Classroom Members"
        description="Manage coordinators, teachers, and enrolled students for this classroom."
      />

      <Card>
        <CardHeader>
          <CardTitle>Coordinator</CardTitle>
          <CardDescription>This role is fixed by the classroom record and is not removable from the members endpoint.</CardDescription>
        </CardHeader>
        <CardContent className="rounded-[1.5rem] bg-slate-50 p-4">
          <p className="font-semibold text-surface-ink">{membersQuery.data?.coordinator.fullName ?? classroomQuery.data.coordinatorName}</p>
          <p className="text-sm text-surface-subtle">{membersQuery.data?.coordinator.email ?? classroomQuery.data.coordinatorEmail}</p>
        </CardContent>
      </Card>

      {isCoordinator ? (
        <Card>
          <CardHeader>
            <CardTitle>Add Teachers</CardTitle>
            <CardDescription>Select one or more staff members from the same institution to attach as classroom teachers.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {availableTeachersQuery.isLoading ? (
              <p className="text-sm text-surface-subtle">Loading available staff…</p>
            ) : availableTeachers.length === 0 ? (
              <p className="text-sm text-surface-subtle">All eligible staff are already members of this classroom.</p>
            ) : (
              <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
                {availableTeachers.map((teacher) => {
                  const checked = selectedTeacherIds.has(teacher.id);
                  return (
                    <label
                      key={teacher.id}
                      className={`flex cursor-pointer items-center gap-3 px-4 py-2.5 transition-colors ${checked ? 'bg-brand-50' : 'hover:bg-slate-50'}`}
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                        checked={checked}
                        onChange={() => toggleTeacher(teacher.id)}
                      />
                      <div>
                        <p className="text-sm font-medium text-surface-ink">{teacher.fullName}</p>
                        <p className="text-xs text-surface-subtle">{teacher.email}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
            <div className="flex items-center gap-3">
              <Button
                onClick={() => addTeachers.mutate([...selectedTeacherIds])}
                disabled={selectedTeacherIds.size === 0}
                loading={addTeachers.isPending}
              >
                <UserCheck className="h-3.5 w-3.5" />
                Add {selectedTeacherIds.size > 0 ? `${selectedTeacherIds.size} ` : ''}Teacher{selectedTeacherIds.size !== 1 ? 's' : ''}
              </Button>
              {selectedTeacherIds.size > 0 ? (
                <button
                  type="button"
                  className="text-xs text-surface-subtle hover:text-surface-ink"
                  onClick={() => setSelectedTeacherIds(new Set())}
                >
                  Clear selection
                </button>
              ) : null}
            </div>
          </CardContent>
        </Card>
      ) : null}

      <MembersTable
        title="Teachers"
        members={membersQuery.data?.teachers ?? []}
        loading={membersQuery.isLoading}
        canRemove={isCoordinator}
        onRemove={(memberId) => removeTeacher.mutateAsync(memberId)}
      />

      <MembersTable
        title="Students"
        members={membersQuery.data?.students ?? []}
        loading={membersQuery.isLoading}
        canRemove={user.role === 'staff' || user.role === 'super_admin'}
        onRemove={(memberId) => removeStudent.mutateAsync(memberId)}
      />
    </div>
  );
}

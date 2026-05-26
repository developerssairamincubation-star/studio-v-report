'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';

import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { PageHeader } from '@/components/shared/PageHeader';
import { Pagination } from '@/components/shared/Pagination';
import { UserTable } from '@/components/users/UserTable';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { usersApi } from '@/lib/api/users.api';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { useInstitutions } from '@/lib/hooks/useInstitutions';
import { useUsers } from '@/lib/hooks/useUsers';
import { toast } from '@/lib/stores/toast.store';
import { queryKeys } from '@/lib/utils/queryKeys';

export default function UsersPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const currentUserQuery = useCurrentUser();
  const institutionsQuery = useInstitutions({ limit: 50, offset: 0 });
  const [roleFilter, setRoleFilter] = useState<'admin' | 'staff' | 'student' | ''>('');
  const [offset, setOffset] = useState(0);

  const institutionId = useMemo(() => {
    if (currentUserQuery.data?.role === 'super_admin') {
      return searchParams.get('institutionId') ?? '';
    }

    return currentUserQuery.data?.institutionId ?? '';
  }, [currentUserQuery.data, searchParams]);

  useEffect(() => {
    if (currentUserQuery.data?.role === 'super_admin' && !institutionId && institutionsQuery.data?.data[0]?.id) {
      router.replace(`/users?institutionId=${institutionsQuery.data.data[0].id}`);
    }
  }, [currentUserQuery.data, institutionId, institutionsQuery.data, router]);

  const usersQuery = useUsers(
    institutionId,
    {
      role: roleFilter || undefined,
      limit: 10,
      offset,
    },
    Boolean(institutionId),
  );

  const updateUser = useMutation({
    mutationFn: ({ userId, payload }: { userId: string; payload: { isActive?: boolean } }) => usersApi.update(userId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
      toast.success('User updated.');
    },
    onError: () => toast.error('Unable to update this user.'),
  });

  const deactivateUser = useMutation({
    mutationFn: (userId: string) => usersApi.update(userId, { isActive: false }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
      toast.success('User deactivated.');
    },
    onError: () => toast.error('Unable to deactivate this user.'),
  });

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Users' }]} />
      <PageHeader
        title="Users"
        description="Manage institution-scoped admin and staff accounts. Students remain invitation-driven."
        action={
          <Link href={institutionId ? `/users/new?institutionId=${institutionId}` : '/users/new'}>
            <Button disabled={!institutionId}>+ Add User</Button>
          </Link>
        }
      />

      <Card>
        <CardContent className="flex flex-col gap-4 p-4 md:flex-row md:items-end">
          {currentUserQuery.data?.role === 'super_admin' ? (
            <div className="space-y-2 md:w-80">
              <label className="text-sm font-medium text-surface-ink">Institution</label>
              <Select
                value={institutionId}
                onChange={(event) => router.push(`/users?institutionId=${event.target.value}`)}
              >
                <option value="">Select an institution</option>
                {institutionsQuery.data?.data.map((institution) => (
                  <option key={institution.id} value={institution.id}>
                    {institution.name}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}

          <div className="space-y-2 md:w-60">
            <label className="text-sm font-medium text-surface-ink">Role Filter</label>
            <Select
              value={roleFilter}
              onChange={(event) => {
                setRoleFilter(event.target.value as typeof roleFilter);
                setOffset(0);
              }}
            >
              <option value="">All</option>
              <option value="admin">Admin</option>
              <option value="staff">Staff</option>
              <option value="student">Students</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      <UserTable
        users={usersQuery.data?.data ?? []}
        loading={usersQuery.isLoading}
        currentUserId={currentUserQuery.data?.id}
        addUserHref={institutionId ? `/users/new?institutionId=${institutionId}` : undefined}
        onDeactivate={(userId) => deactivateUser.mutateAsync(userId)}
        onToggleStatus={(userId, isActive) => updateUser.mutateAsync({ userId, payload: { isActive } })}
      />

      <Pagination meta={usersQuery.data?.meta} onPageChange={setOffset} />
    </div>
  );
}

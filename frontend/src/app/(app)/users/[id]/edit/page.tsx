'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';

import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { UserForm } from '@/components/users/UserForm';
import { usersApi } from '@/lib/api/users.api';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { useUser } from '@/lib/hooks/useUsers';
import { toast } from '@/lib/stores/toast.store';
import { queryKeys } from '@/lib/utils/queryKeys';
import type { UpdateUserPayload } from '@/lib/types/user.types';

export default function EditUserPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const currentUserQuery = useCurrentUser();
  const userQuery = useUser(params.id);
  const updateUser = useMutation({
    mutationFn: (payload: Parameters<typeof usersApi.update>[1]) => usersApi.update(params.id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.detail(params.id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
      toast.success('User updated.');
      router.push(`/users/${params.id}`);
    },
    onError: () => toast.error('Unable to update this user.'),
  });

  if (userQuery.isLoading) {
    return <div className="rounded-[1.5rem] border border-white/70 bg-white/90 p-6 shadow-card">Loading user...</div>;
  }

  if (!userQuery.data) {
    return <div className="rounded-[1.5rem] border border-red-200 bg-red-50 p-6 text-red-700">User not found.</div>;
  }

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: 'Users', href: '/users' },
          { label: userQuery.data.fullName, href: `/users/${params.id}` },
          { label: 'Edit' },
        ]}
      />
      <PageHeader variant="rose" title="Edit User" description="Update role, activation state, and profile metadata." />
      <Card>
        <CardHeader>
          <CardTitle>{userQuery.data.fullName}</CardTitle>
          <CardDescription>{userQuery.data.email}</CardDescription>
        </CardHeader>
        <CardContent>
          <UserForm
            mode="edit"
            initialValues={userQuery.data}
            currentUserId={currentUserQuery.data?.id}
            loading={updateUser.isPending}
            onSubmit={(payload) => updateUser.mutate(payload as UpdateUserPayload)}
          />
        </CardContent>
      </Card>
    </div>
  );
}

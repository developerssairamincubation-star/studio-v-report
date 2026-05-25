'use client';

import { useMutation } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';

import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { UserForm } from '@/components/users/UserForm';
import { usersApi } from '@/lib/api/users.api';
import { useUser } from '@/lib/hooks/useUsers';
import { toast } from '@/lib/stores/toast.store';
import type { UpdateUserPayload } from '@/lib/types/user.types';

export default function EditUserPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const userQuery = useUser(params.id);
  const updateUser = useMutation({
    mutationFn: (payload: Parameters<typeof usersApi.update>[1]) => usersApi.update(params.id, payload),
    onSuccess: () => {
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
            loading={updateUser.isPending}
            onSubmit={(payload) => updateUser.mutate(payload as UpdateUserPayload)}
          />
        </CardContent>
      </Card>
    </div>
  );
}

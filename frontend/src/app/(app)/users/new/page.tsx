'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';

import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { UserForm } from '@/components/users/UserForm';
import { usersApi } from '@/lib/api/users.api';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { toast } from '@/lib/stores/toast.store';
import type { CreateUserPayload } from '@/lib/types/user.types';

export default function NewUserPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentUserQuery = useCurrentUser();

  const institutionId =
    currentUserQuery.data?.role === 'super_admin'
      ? searchParams.get('institutionId') ?? ''
      : currentUserQuery.data?.institutionId ?? '';

  const createUser = useMutation({
    mutationFn: (payload: Parameters<typeof usersApi.create>[1]) => usersApi.create(institutionId, payload),
    onSuccess: () => {
      toast.success('User created.');
      router.push(institutionId ? `/users?institutionId=${institutionId}` : '/users');
    },
    onError: () => toast.error('Unable to create this user.'),
  });

  if (!institutionId) {
    return (
      <div className="rounded-[1.5rem] border border-amber-200 bg-amber-50 p-6 text-amber-800">
        Select an institution from the users list before creating a user.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader variant="rose" title="Create User" description="Create an admin or staff account inside the selected institution." />
      <Card>
        <CardHeader>
          <CardTitle>Institution User</CardTitle>
          <CardDescription>Students are created through classroom invitation flows, not from this form.</CardDescription>
        </CardHeader>
        <CardContent>
          <UserForm mode="create" loading={createUser.isPending} onSubmit={(payload) => createUser.mutate(payload as CreateUserPayload)} />
        </CardContent>
      </Card>
    </div>
  );
}

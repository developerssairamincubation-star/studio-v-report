'use client';

import Link from 'next/link';
import { useMutation } from '@tanstack/react-query';
import { useParams } from 'next/navigation';

import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { PageHeader } from '@/components/shared/PageHeader';
import { UserRoleBadge } from '@/components/users/UserRoleBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { usersApi } from '@/lib/api/users.api';
import { useUser } from '@/lib/hooks/useUsers';
import { toast } from '@/lib/stores/toast.store';
import { formatDateTime } from '@/lib/utils/formatDate';

export default function UserDetailPage() {
  const params = useParams<{ id: string }>();
  const userQuery = useUser(params.id);
  const sendReset = useMutation({
    mutationFn: () => usersApi.sendPasswordReset(params.id),
    onSuccess: () => toast.success('Password reset email sent.'),
    onError: () => toast.error('Unable to send password reset email.'),
  });

  if (userQuery.isLoading) {
    return <div className="rounded-[1.5rem] border border-white/70 bg-white/90 p-6 shadow-card">Loading user...</div>;
  }

  if (!userQuery.data) {
    return <div className="rounded-[1.5rem] border border-red-200 bg-red-50 p-6 text-red-700">User not found.</div>;
  }

  const user = userQuery.data;

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: 'Users', href: '/users' },
          { label: user.fullName },
        ]}
      />
      <PageHeader title={user.fullName} description="Read-only user metadata fetched from the institution management endpoints." />
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-3">
            <CardTitle>{user.email}</CardTitle>
            <UserRoleBadge role={user.role} />
            <Badge variant={user.isActive ? 'success' : 'warning'}>{user.isActive ? 'active' : 'inactive'}</Badge>
          </div>
          <CardDescription>Institution ID: {user.institutionId ?? 'Platform'}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <dl className="grid gap-4 md:grid-cols-2">
            <div>
              <dt className="text-sm text-surface-subtle">Last Login</dt>
              <dd className="font-medium text-surface-ink">{formatDateTime(user.lastLoginAt)}</dd>
            </div>
            <div>
              <dt className="text-sm text-surface-subtle">Created</dt>
              <dd className="font-medium text-surface-ink">{formatDateTime(user.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-sm text-surface-subtle">Updated</dt>
              <dd className="font-medium text-surface-ink">{formatDateTime(user.updatedAt)}</dd>
            </div>
            <div>
              <dt className="text-sm text-surface-subtle">Email Verified</dt>
              <dd className="font-medium text-surface-ink">{user.isEmailVerified ? 'Yes' : 'No'}</dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-3">
            <Link href={`/users/${user.id}/edit`}>
              <Button variant="outline">Edit User</Button>
            </Link>
            <Button
              variant="secondary"
              loading={sendReset.isPending}
              onClick={() => sendReset.mutate()}
            >
              Send Password Reset
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

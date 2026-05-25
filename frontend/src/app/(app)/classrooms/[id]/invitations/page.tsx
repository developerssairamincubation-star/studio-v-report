'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'next/navigation';

import { InviteStudentsDialog } from '@/components/classrooms/InviteStudentsDialog';
import { InvitationsTable } from '@/components/classrooms/InvitationsTable';
import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { invitationsApi } from '@/lib/api/invitations.api';
import { useClassroom } from '@/lib/hooks/useClassrooms';
import { useInvitations } from '@/lib/hooks/useInvitations';
import { useAuthStore } from '@/lib/stores/auth.store';
import { toast } from '@/lib/stores/toast.store';
import { queryKeys } from '@/lib/utils/queryKeys';

export default function ClassroomInvitationsPage() {
  const params = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'accepted' | 'expired'>('all');
  const classroomQuery = useClassroom(params.id);
  const invitationsQuery = useInvitations(params.id);
  const canSendInvitations = user?.role !== 'student';

  const refreshInvitations = () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.classrooms.invitations(params.id) });

  const sendInvitations = useMutation({
    mutationFn: (emails: string[]) => invitationsApi.send(params.id, emails),
    onSuccess: async (result) => {
      toast.success(`${result.queued} invitation${result.queued === 1 ? '' : 's'} sent.`);
      const deliveryFailures = result.skippedReasons.filter(
        (item) => item.reason === 'delivery_failed',
      ).length;
      const duplicateSkips = result.skipped - deliveryFailures;

      if (duplicateSkips > 0) {
        toast.info(
          `${duplicateSkips} skipped because accounts or pending invites already exist.`,
        );
      }

      if (deliveryFailures > 0) {
        toast.error(
          `${deliveryFailures} invitation${deliveryFailures === 1 ? '' : 's'} could not be emailed. Check the backend email credentials and try again.`,
        );
      }
      await refreshInvitations();
    },
    onError: () => toast.error('Unable to send invitations.'),
  });

  const revokeInvitation = useMutation({
    mutationFn: (invitationId: string) => invitationsApi.revoke(invitationId),
    onSuccess: async () => {
      toast.success('Invitation revoked.');
      await refreshInvitations();
    },
    onError: () => toast.error('Unable to revoke this invitation.'),
  });

  const filteredInvitations = useMemo(() => {
    const invitations = invitationsQuery.data ?? [];
    if (statusFilter === 'all') {
      return invitations;
    }

    return invitations.filter((invitation) => invitation.status === statusFilter);
  }, [invitationsQuery.data, statusFilter]);

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: 'Classrooms', href: '/classrooms' },
          { label: classroomQuery.data?.name ?? 'Classroom', href: `/classrooms/${params.id}` },
          { label: 'Invitations' },
        ]}
      />
      <PageHeader
        title="Invitations"
        description="Send student invitations in bulk and revoke pending links when needed."
      />

      {canSendInvitations ? (
        <Card>
          <CardHeader>
            <CardTitle>Send Invitations</CardTitle>
            <CardDescription>Enter student email addresses. Existing pending invitations and existing accounts are skipped by the backend.</CardDescription>
          </CardHeader>
          <CardContent>
            <InviteStudentsDialog onSubmit={(emails) => sendInvitations.mutateAsync(emails)} loading={sendInvitations.isPending} />
          </CardContent>
        </Card>
      ) : null}

      <div className="space-y-4">
        <Tabs value={statusFilter} onValueChange={(value) => setStatusFilter(value as typeof statusFilter)}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="pending">Pending</TabsTrigger>
            <TabsTrigger value="accepted">Accepted</TabsTrigger>
            <TabsTrigger value="expired">Expired</TabsTrigger>
          </TabsList>
        </Tabs>

        <InvitationsTable
          invitations={filteredInvitations}
          loading={invitationsQuery.isLoading}
          onRevoke={(invitationId) => revokeInvitation.mutateAsync(invitationId)}
        />
      </div>
    </div>
  );
}

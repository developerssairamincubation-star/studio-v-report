'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

import { InstitutionForm } from '@/components/institutions/InstitutionForm';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { institutionsApi } from '@/lib/api/institutions.api';
import { toast } from '@/lib/stores/toast.store';
import type { CreateInstitutionPayload } from '@/lib/types/institution.types';

export default function NewInstitutionPage() {
  const router = useRouter();
  const createInstitution = useMutation({
    mutationFn: institutionsApi.create,
    onSuccess: (institution) => {
      toast.success('Institution created.');
      router.push(`/institutions/${institution.id}`);
    },
    onError: () => toast.error('Unable to create this institution.'),
  });

  return (
    <div className="space-y-6">
      <PageHeader variant="teal" title="Create Institution" description="Set up a new institution record for onboarding and tenancy." />
      <Card>
        <CardHeader>
          <CardTitle>Institution Details</CardTitle>
          <CardDescription>The backend currently accepts name, domain, and storage bucket metadata.</CardDescription>
        </CardHeader>
        <CardContent>
          <InstitutionForm
            submitLabel="Create Institution"
            loading={createInstitution.isPending}
            onSubmit={(payload) => createInstitution.mutate(payload as CreateInstitutionPayload)}
          />
        </CardContent>
      </Card>
    </div>
  );
}

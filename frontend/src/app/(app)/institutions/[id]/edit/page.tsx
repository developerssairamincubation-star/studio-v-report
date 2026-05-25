'use client';

import { useMutation } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';

import { InstitutionForm } from '@/components/institutions/InstitutionForm';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { institutionsApi } from '@/lib/api/institutions.api';
import { useInstitution } from '@/lib/hooks/useInstitutions';
import { toast } from '@/lib/stores/toast.store';

export default function EditInstitutionPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const institutionQuery = useInstitution(params.id);
  const updateInstitution = useMutation({
    mutationFn: (payload: Parameters<typeof institutionsApi.update>[1]) => institutionsApi.update(params.id, payload),
    onSuccess: () => {
      toast.success('Institution updated.');
      router.push(`/institutions/${params.id}`);
    },
    onError: () => toast.error('Unable to update this institution.'),
  });

  if (institutionQuery.isLoading) {
    return <div className="rounded-[1.5rem] border border-white/70 bg-white/90 p-6 shadow-card">Loading institution...</div>;
  }

  if (!institutionQuery.data) {
    return <div className="rounded-[1.5rem] border border-red-200 bg-red-50 p-6 text-red-700">Institution not found.</div>;
  }

  return (
    <div className="space-y-6">
      <PageHeader variant="teal" title="Edit Institution" description="Update institution metadata and activation status." />
      <Card>
        <CardHeader>
          <CardTitle>{institutionQuery.data.name}</CardTitle>
          <CardDescription>Changes are applied directly to the backend institution record.</CardDescription>
        </CardHeader>
        <CardContent>
          <InstitutionForm
            initialValues={institutionQuery.data}
            includeStatus
            submitLabel="Save Changes"
            loading={updateInstitution.isPending}
            onSubmit={(payload) => updateInstitution.mutate(payload)}
          />
        </CardContent>
      </Card>
    </div>
  );
}

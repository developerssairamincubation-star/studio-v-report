'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { InstitutionTable } from '@/components/institutions/InstitutionTable';
import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { Pagination } from '@/components/shared/Pagination';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { institutionsApi } from '@/lib/api/institutions.api';
import { useInstitutions } from '@/lib/hooks/useInstitutions';
import { toast } from '@/lib/stores/toast.store';
import { queryKeys } from '@/lib/utils/queryKeys';

export default function InstitutionsPage() {
  const queryClient = useQueryClient();
  const [offset, setOffset] = useState(0);
  const institutionsQuery = useInstitutions({ limit: 10, offset });
  const deactivateInstitution = useMutation({
    mutationFn: (institutionId: string) => institutionsApi.deactivate(institutionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.institutions.all });
      toast.success('Institution deactivated.');
    },
    onError: () => toast.error('Unable to deactivate this institution.'),
  });

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Institutions' }]} />
      <PageHeader
        title="Institutions"
        description="Manage the tenancy roots for schools, departments, and rollout environments."
        action={
          <Link href="/institutions/new">
            <Button>+ New Institution</Button>
          </Link>
        }
      />

      <InstitutionTable
        institutions={institutionsQuery.data?.data ?? []}
        loading={institutionsQuery.isLoading}
        onDeactivate={(id) => deactivateInstitution.mutateAsync(id)}
      />

      <Pagination meta={institutionsQuery.data?.meta} onPageChange={setOffset} />
    </div>
  );
}

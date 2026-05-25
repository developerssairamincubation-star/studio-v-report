'use client';

import { useParams } from 'next/navigation';

import { InstitutionCard } from '@/components/institutions/InstitutionCard';
import { PageHeader } from '@/components/shared/PageHeader';
import { useInstitution } from '@/lib/hooks/useInstitutions';

export default function InstitutionDetailPage() {
  const params = useParams<{ id: string }>();
  const institutionQuery = useInstitution(params.id);

  if (institutionQuery.isLoading) {
    return <div className="rounded-[1.5rem] border border-white/70 bg-white/90 p-6 shadow-card">Loading institution...</div>;
  }

  if (!institutionQuery.data) {
    return <div className="rounded-[1.5rem] border border-red-200 bg-red-50 p-6 text-red-700">Institution not found.</div>;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={institutionQuery.data.name}
        description="Institution metadata and quick links for institution-scoped operations."
      />
      <InstitutionCard institution={institutionQuery.data} />
    </div>
  );
}

'use client';

import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BookOpen, ClipboardList, GraduationCap, Users } from 'lucide-react';

import { InstitutionCard } from '@/components/institutions/InstitutionCard';
import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { institutionsApi } from '@/lib/api/institutions.api';
import { useInstitution } from '@/lib/hooks/useInstitutions';
import { toast } from '@/lib/stores/toast.store';
import { queryKeys } from '@/lib/utils/queryKeys';

export default function InstitutionDetailPage() {
  const params = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const institutionQuery = useInstitution(params.id);
  const [academicYearFilter, setAcademicYearFilter] = useState('');
  const [currentAcademicYear, setCurrentAcademicYear] = useState('');

  useEffect(() => {
    if (institutionQuery.data?.currentAcademicYear) {
      setCurrentAcademicYear(institutionQuery.data.currentAcademicYear);
    }
  }, [institutionQuery.data?.currentAcademicYear]);

  const metricsQuery = useQuery({
    queryKey: [...queryKeys.institutions.detail(params.id), 'metrics', academicYearFilter],
    queryFn: () =>
      institutionsApi.getMetrics(params.id, {
        academicYear: academicYearFilter || undefined,
      }),
    enabled: Boolean(params.id),
  });

  const updateInstitution = useMutation({
    mutationFn: () =>
      institutionsApi.update(params.id, {
        currentAcademicYear: currentAcademicYear.trim() || null,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.institutions.detail(params.id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.institutions.all });
      toast.success('Current academic year updated.');
    },
    onError: () => toast.error('Unable to update current academic year.'),
  });

  if (institutionQuery.isLoading) {
    return <div className="rounded-[1.5rem] border border-white/70 bg-white/90 p-6 shadow-card">Loading institution...</div>;
  }

  if (!institutionQuery.data) {
    return <div className="rounded-[1.5rem] border border-red-200 bg-red-50 p-6 text-red-700">Institution not found.</div>;
  }

  const institution = institutionQuery.data;
  const metrics = metricsQuery.data;
  const displayAcademicYear =
    academicYearFilter || institution.currentAcademicYear || currentAcademicYear || 'All years';

  const statCards = [
    { label: 'Students', value: metrics?.students ?? '—', icon: GraduationCap },
    { label: 'Teachers', value: metrics?.teachers ?? '—', icon: Users },
    { label: 'Classrooms', value: metrics?.classrooms ?? '—', icon: BookOpen },
    { label: 'Assignments', value: metrics?.assignments ?? '—', icon: ClipboardList },
  ];

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: 'Institutions', href: '/institutions' },
          { label: institution.name },
        ]}
      />
      <PageHeader
        title={institution.name}
        description="Institution metrics and configuration for the current academic year."
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label}>
              <CardContent className="flex items-center gap-4 p-4">
                <div className="rounded-2xl bg-brand-50 p-3 text-brand-700">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm text-surface-subtle">{stat.label}</p>
                  <p className="text-2xl font-semibold text-surface-ink">{stat.value}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Academic year</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-surface-subtle">
            Metrics scope: <span className="font-medium text-surface-ink">{displayAcademicYear}</span>
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="currentAcademicYear">Set current academic year (platform-wide for this school)</Label>
              <Input
                id="currentAcademicYear"
                value={currentAcademicYear}
                placeholder="2025-26"
                onChange={(event) => setCurrentAcademicYear(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="metricsYearFilter">Filter metrics by academic year</Label>
              <Input
                id="metricsYearFilter"
                value={academicYearFilter}
                placeholder={institution.currentAcademicYear ?? '2025-26'}
                onChange={(event) => setAcademicYearFilter(event.target.value)}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button loading={updateInstitution.isPending} onClick={() => updateInstitution.mutate()}>
              Save Current Academic Year
            </Button>
            <Link href={`/users?institutionId=${institution.id}`}>
              <Button variant="outline">Manage Users</Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      <InstitutionCard institution={institution} />
    </div>
  );
}

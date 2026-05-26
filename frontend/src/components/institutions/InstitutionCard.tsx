import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import type { Institution } from '@/lib/types/institution.types';
import { formatDateTime } from '@/lib/utils/formatDate';

export function InstitutionCard({ institution }: { institution: Institution }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle>{institution.name}</CardTitle>
            <CardDescription>{institution.domain || 'No email domain configured'}</CardDescription>
          </div>
          <Badge variant={institution.isActive ? 'success' : 'muted'}>
            {institution.isActive ? 'active' : 'inactive'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid gap-3 text-sm md:grid-cols-2">
          <div>
            <dt className="text-surface-subtle">Current academic year</dt>
            <dd className="font-medium text-surface-ink">{institution.currentAcademicYear || 'Not set'}</dd>
          </div>
          <div>
            <dt className="text-surface-subtle">Storage bucket</dt>
            <dd className="font-medium text-surface-ink">{institution.storageBucketName || 'Default bucket'}</dd>
          </div>
          <div>
            <dt className="text-surface-subtle">Created</dt>
            <dd className="font-medium text-surface-ink">{formatDateTime(institution.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-surface-subtle">Updated</dt>
            <dd className="font-medium text-surface-ink">{formatDateTime(institution.updatedAt)}</dd>
          </div>
          <div>
            <dt className="text-surface-subtle">Institution ID</dt>
            <dd className="truncate font-mono text-xs text-surface-ink">{institution.id}</dd>
          </div>
        </dl>

        <div className="flex flex-wrap gap-3">
          <Link href={`/institutions/${institution.id}/edit`}>
            <Button variant="outline">Edit</Button>
          </Link>
          <Link href={`/users?institutionId=${institution.id}`}>
            <Button variant="outline">Open Users</Button>
          </Link>
          <Link href="/classrooms">
            <Button variant="ghost">View Classrooms</Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

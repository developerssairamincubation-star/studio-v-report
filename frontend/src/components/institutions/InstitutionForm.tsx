'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { institutionSchema } from '@/lib/schemas/institution.schema';
import type { CreateInstitutionPayload, Institution, UpdateInstitutionPayload } from '@/lib/types/institution.types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';

type InstitutionFormValues = z.infer<typeof institutionSchema> & { isActive?: string };

export function InstitutionForm({
  initialValues,
  onSubmit,
  submitLabel,
  loading,
  includeStatus = false,
}: {
  initialValues?: Partial<Institution>;
  onSubmit: (payload: CreateInstitutionPayload | UpdateInstitutionPayload) => void;
  submitLabel: string;
  loading?: boolean;
  includeStatus?: boolean;
}) {
  const form = useForm<InstitutionFormValues>({
    resolver: zodResolver(institutionSchema.extend({ isActive: z.string().optional() })),
    defaultValues: {
      name: initialValues?.name ?? '',
      domain: initialValues?.domain ?? '',
      storageBucketName: initialValues?.storageBucketName ?? '',
      isActive: initialValues?.isActive === false ? 'false' : 'true',
    },
  });

  return (
    <form
      className="space-y-5"
      onSubmit={form.handleSubmit((values) =>
        onSubmit({
          name: values.name,
          domain: values.domain || null,
          storageBucketName: values.storageBucketName || null,
          ...(includeStatus ? { isActive: values.isActive === 'true' } : {}),
        }),
      )}
    >
      <div className="space-y-2">
        <Label htmlFor="name">Institution Name</Label>
        <Input id="name" placeholder="Springfield Public School" {...form.register('name')} />
        {form.formState.errors.name ? <p className="text-sm text-red-600">{form.formState.errors.name.message}</p> : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="domain">Email Domain</Label>
        <Input id="domain" placeholder="school.edu" {...form.register('domain')} />
        <p className="text-xs text-surface-subtle">Optional. Useful for institution-specific staff onboarding rules later.</p>
        {form.formState.errors.domain ? <p className="text-sm text-red-600">{form.formState.errors.domain.message}</p> : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="storageBucketName">Storage Bucket</Label>
        <Input id="storageBucketName" placeholder="videoeval-school-bucket" {...form.register('storageBucketName')} />
        {form.formState.errors.storageBucketName ? <p className="text-sm text-red-600">{form.formState.errors.storageBucketName.message}</p> : null}
      </div>

      {includeStatus ? (
        <div className="space-y-2">
          <Label htmlFor="isActive">Status</Label>
          <Select id="isActive" {...form.register('isActive')}>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </Select>
        </div>
      ) : null}

      <Button type="submit" loading={loading}>
        {submitLabel}
      </Button>
    </form>
  );
}

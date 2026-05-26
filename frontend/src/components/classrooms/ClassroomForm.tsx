'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { createClassroomSchema } from '@/lib/schemas/classroom.schema';
import type { Classroom } from '@/lib/types/classroom.types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

type ClassroomValues = z.infer<typeof createClassroomSchema> & {
  institutionId?: string;
  coordinatorId?: string;
};

type ClassroomPayload = {
  name: string;
  description?: string | null;
  academicYear?: string | null;
  institutionId?: string;
  coordinatorId?: string;
};

export function ClassroomForm({
  initialValues,
  onSubmit,
  loading,
  institutions,
  coordinators,
  showAdminFields = false,
  showCoordinatorField = false,
  selectedInstitutionId,
  onInstitutionChange,
}: {
  initialValues?: Partial<Classroom>;
  onSubmit: (payload: ClassroomPayload) => void;
  loading?: boolean;
  institutions?: Array<{ id: string; name: string }>;
  coordinators?: Array<{ id: string; fullName: string }>;
  showAdminFields?: boolean;
  showCoordinatorField?: boolean;
  selectedInstitutionId?: string;
  onInstitutionChange?: (institutionId: string) => void;
}) {
  const form = useForm<ClassroomValues>({
    resolver: zodResolver(createClassroomSchema.extend({
      institutionId: z.string().optional(),
      coordinatorId: z.string().optional(),
    })),
    defaultValues: {
      name: initialValues?.name ?? '',
      description: initialValues?.description ?? '',
      academicYear: initialValues?.academicYear ?? '',
      institutionId: selectedInstitutionId ?? initialValues?.institutionId ?? '',
      coordinatorId: initialValues?.coordinatorId ?? '',
    },
  });

  return (
    <form
      className="space-y-5"
      onSubmit={form.handleSubmit((values) =>
        onSubmit({
          name: values.name,
          description: values.description || null,
          academicYear: values.academicYear?.trim() || null,
          institutionId: values.institutionId || undefined,
          coordinatorId: values.coordinatorId || undefined,
        }),
      )}
    >
      {showAdminFields ? (
        <>
          <div className="space-y-2">
            <Label htmlFor="institutionId">Institution</Label>
            <Select
              id="institutionId"
              value={form.watch('institutionId')}
              onChange={(event) => {
                form.setValue('institutionId', event.target.value);
                form.setValue('coordinatorId', '');
                onInstitutionChange?.(event.target.value);
              }}
            >
              <option value="">Select institution</option>
              {institutions?.map((institution) => (
                <option key={institution.id} value={institution.id}>
                  {institution.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="coordinatorId">Coordinator</Label>
            <Select id="coordinatorId" {...form.register('coordinatorId')}>
              <option value="">Select staff coordinator</option>
              {coordinators?.map((coordinator) => (
                <option key={coordinator.id} value={coordinator.id}>
                  {coordinator.fullName}
                </option>
              ))}
            </Select>
          </div>
        </>
      ) : showCoordinatorField ? (
        <div className="space-y-2">
          <Label htmlFor="coordinatorId">Coordinator</Label>
          <Select id="coordinatorId" {...form.register('coordinatorId')}>
            <option value="">Select staff coordinator</option>
            {coordinators?.map((coordinator) => (
              <option key={coordinator.id} value={coordinator.id}>
                {coordinator.fullName}
              </option>
            ))}
          </Select>
        </div>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="name">Classroom Name</Label>
        <Input id="name" placeholder="Class 10-A" {...form.register('name')} />
        {form.formState.errors.name ? <p className="text-sm text-red-600">{form.formState.errors.name.message}</p> : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="academicYear">Academic Year</Label>
        <Input id="academicYear" placeholder="2025-26" {...form.register('academicYear')} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea id="description" placeholder="Add context, schedule, or class expectations." {...form.register('description')} />
      </div>

      <Button type="submit" loading={loading}>
        {initialValues ? 'Save Classroom' : 'Create Classroom'}
      </Button>
    </form>
  );
}

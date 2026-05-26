'use client';

import { useMemo, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { createUserSchema, updateUserSchema } from '@/lib/schemas/user.schema';
import type { CreateUserPayload, UpdateUserPayload, User } from '@/lib/types/user.types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';

export function UserForm({
  mode,
  initialValues,
  onSubmit,
  loading,
  currentUserId,
}: {
  mode: 'create' | 'edit';
  initialValues?: Partial<User>;
  onSubmit: (payload: CreateUserPayload | UpdateUserPayload) => void;
  loading?: boolean;
  currentUserId?: string;
}) {
  const isCreate = mode === 'create';
  const schema = useMemo(() => (isCreate ? createUserSchema : updateUserSchema), [isCreate]);
  const [showPassword, setShowPassword] = useState(false);
  const form = useForm<Record<string, any>>({
    resolver: zodResolver(schema as any),
    defaultValues: isCreate
      ? {
          email: initialValues?.email ?? '',
          fullName: initialValues?.fullName ?? '',
          role: (initialValues?.role as 'admin' | 'staff' | undefined) ?? 'staff',
          password: '',
        }
      : {
          fullName: initialValues?.fullName ?? '',
          role: (initialValues?.role as 'admin' | 'staff' | 'student' | undefined) ?? 'staff',
          isActive: initialValues?.isActive === false ? 'false' : 'true',
        },
  });

  return (
    <form
      className="space-y-5"
      onSubmit={form.handleSubmit((values) => {
        if (isCreate) {
          onSubmit(values as CreateUserPayload);
          return;
        }

        onSubmit({
          fullName: values.fullName,
          role: values.role,
          isActive: values.isActive === 'true',
        });
      })}
    >
      {isCreate ? (
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" placeholder="teacher@school.edu" {...form.register('email')} />
          {form.formState.errors.email ? <p className="text-sm text-red-600">{String(form.formState.errors.email.message)}</p> : null}
        </div>
      ) : (
        <div className="space-y-2">
          <Label>Email</Label>
          <Input value={initialValues?.email ?? ''} disabled readOnly />
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="fullName">Full name</Label>
        <Input id="fullName" placeholder="Full name" {...form.register('fullName')} />
        {form.formState.errors.fullName ? <p className="text-sm text-red-600">{String(form.formState.errors.fullName.message)}</p> : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="role">Role</Label>
        <Select id="role" {...form.register('role')}>
          <option value="admin">Admin</option>
          <option value="staff">Staff</option>
          {!isCreate ? <option value="student">Student</option> : null}
        </Select>
      </div>

      {!isCreate && initialValues?.id !== currentUserId ? (
        <div className="space-y-2">
          <Label htmlFor="isActive">Status</Label>
          <Select id="isActive" {...form.register('isActive')}>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </Select>
        </div>
      ) : !isCreate && initialValues?.id === currentUserId ? (
        <p className="text-sm text-surface-subtle">You cannot change your own activation status here.</p>
      ) : null}

      {isCreate ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <button type="button" className="text-xs font-semibold text-brand-600" onClick={() => setShowPassword((v) => !v)}>
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <Input id="password" type={showPassword ? 'text' : 'password'} placeholder="Strong password" {...form.register('password')} />
          {form.formState.errors.password ? <p className="text-sm text-red-600">{String(form.formState.errors.password.message)}</p> : null}
        </div>
      ) : null}

      <Button type="submit" loading={loading}>
        {isCreate ? 'Create User' : 'Save Changes'}
      </Button>
    </form>
  );
}

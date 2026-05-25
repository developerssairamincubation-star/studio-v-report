'use client';

import { useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { updateProfileSchema } from '@/lib/schemas/auth.schema';
import { toast } from '@/lib/stores/toast.store';
import { usersApi } from '@/lib/api/users.api';
import { handleApiError } from '@/lib/utils/handleApiError';
import { queryKeys } from '@/lib/utils/queryKeys';

type ProfileValues = z.infer<typeof updateProfileSchema>;

export default function ProfilePage() {
  const queryClient = useQueryClient();
  const profileQuery = useCurrentUser();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const form = useForm<ProfileValues>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      fullName: '',
      password: '',
      confirmPassword: '',
    },
  });

  useEffect(() => {
    if (!profileQuery.data) {
      return;
    }

    form.reset({
      fullName: profileQuery.data.fullName,
      password: '',
      confirmPassword: '',
    });
  }, [form, profileQuery.data]);

  const updateProfile = useMutation({
    mutationFn: async (values: ProfileValues) =>
      usersApi.updateMe({
        fullName: values.fullName,
        password: values.password || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.me });
      toast.success('Profile updated.');
      form.setValue('password', '');
      form.setValue('confirmPassword', '');
    },
    onError: (error) => handleApiError(error, form.setError),
  });

  const user = profileQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile"
        description="Update your personal details and rotate your password for the current backend session model."
      />

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardHeader>
            <CardTitle>Personal Information</CardTitle>
            <CardDescription>Your name is editable. Email and role are read-only.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-5" onSubmit={form.handleSubmit((values) => updateProfile.mutate(values))}>
              <div className="space-y-2">
                <Label htmlFor="fullName">Full name</Label>
                <Input id="fullName" placeholder="Full name" {...form.register('fullName')} />
                {form.formState.errors.fullName ? <p className="text-sm text-red-600">{form.formState.errors.fullName.message}</p> : null}
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input value={user?.email ?? ''} readOnly disabled />
                </div>
                <div className="space-y-2">
                  <Label>Institution</Label>
                  <Input value={user?.institutionId ?? 'Platform'} readOnly disabled />
                </div>
              </div>

              <div className="flex gap-2">
                <Badge variant="default">{user?.role.replace('_', ' ')}</Badge>
                <Badge variant={user?.isActive === false ? 'warning' : 'success'}>
                  {user?.isActive === false ? 'inactive' : 'active'}
                </Badge>
              </div>

              <Button type="submit" loading={updateProfile.isPending}>
                Save Changes
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Change Password</CardTitle>
            <CardDescription>
              The current backend only requires a new password; it does not ask for the current password during `/users/me`.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">New password</Label>
                <button type="button" className="text-xs font-semibold text-brand-600" onClick={() => setShowPassword((v) => !v)}>
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <Input id="password" type={showPassword ? 'text' : 'password'} placeholder="Enter a new password" {...form.register('password')} />
              {form.formState.errors.password ? <p className="text-sm text-red-600">{form.formState.errors.password.message}</p> : null}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="confirmPassword">Confirm new password</Label>
                <button type="button" className="text-xs font-semibold text-brand-600" onClick={() => setShowConfirmPassword((v) => !v)}>
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <Input id="confirmPassword" type={showConfirmPassword ? 'text' : 'password'} placeholder="Repeat the new password" {...form.register('confirmPassword')} />
              {form.formState.errors.confirmPassword ? <p className="text-sm text-red-600">{form.formState.errors.confirmPassword.message}</p> : null}
            </div>

            <Button
              type="button"
              variant="outline"
              loading={updateProfile.isPending}
              onClick={form.handleSubmit((values) => updateProfile.mutate(values))}
            >
              Update Password
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

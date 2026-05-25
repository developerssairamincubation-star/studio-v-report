'use client';

import axios from 'axios';
import { useRouter } from 'next/navigation';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { authApi } from '@/lib/api/auth.api';
import { registerSchema } from '@/lib/schemas/auth.schema';
import { useAuthStore } from '@/lib/stores/auth.store';
import { toast } from '@/lib/stores/toast.store';
import { formatDateTime } from '@/lib/utils/formatDate';
import { handleApiError } from '@/lib/utils/handleApiError';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type RegisterValues = z.infer<typeof registerSchema>;

export function RegisterForm({ token }: { token: string }) {
  const router = useRouter();
  const setSession = useAuthStore((state) => state.setSession);
  const validationQuery = useQuery({
    queryKey: ['invitation-validation', token],
    queryFn: () => authApi.validateInvitation(token),
    enabled: Boolean(token),
  });

  const defaultValues = useMemo<RegisterValues>(
    () => ({ token, fullName: '' }),
    [token],
  );

  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues,
  });

  const onSubmit = async (values: RegisterValues) => {
    try {
      const result = await authApi.register({
        token: values.token,
        fullName: values.fullName,
      });
      setSession(result.user, result.accessToken);
      toast.success('Welcome to VideoEval.');
      router.push('/dashboard');
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        form.setError('token', {
          message: 'This invitation link is invalid or has expired. Please contact your teacher.',
        });
        return;
      }

      handleApiError(error, form.setError);
    }
  };

  if (!token) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-700">
        This invitation link is missing a token. Please contact your teacher for a fresh invitation.
      </div>
    );
  }

  if (validationQuery.isLoading) {
    return <div className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-4 text-sm text-surface-subtle">Validating invitation...</div>;
  }

  if (validationQuery.isError || !validationQuery.data?.isValid) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-700">
        This invitation link is invalid or has expired. Please contact your teacher.
      </div>
    );
  }

  return (
    <form className="space-y-5" onSubmit={form.handleSubmit((values) => void onSubmit(values))}>
      <Card className="border-brand-100 bg-brand-50 shadow-none">
        <CardContent className="space-y-2 p-4">
          <p className="text-sm font-semibold text-brand-800">You&apos;ve been invited to join a classroom.</p>
          <p className="text-sm text-brand-700">Invitation email: {validationQuery.data.email}</p>
          <p className="text-xs text-brand-700/80">Expires: {formatDateTime(validationQuery.data.expiresAt)}</p>
        </CardContent>
      </Card>

      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" value={validationQuery.data.email} disabled readOnly />
      </div>

      <div className="space-y-2">
        <Label htmlFor="fullName">Full name</Label>
        <Input id="fullName" placeholder="Your full name" {...form.register('fullName')} />
        {form.formState.errors.fullName ? <p className="text-sm text-red-600">{form.formState.errors.fullName.message}</p> : null}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
        A default password <span className="font-semibold text-slate-800">Welcome@123</span> will be set for your account. You can change it anytime from your profile.
      </div>

      <Button type="submit" fullWidth loading={form.formState.isSubmitting}>
        Create Account
      </Button>
    </form>
  );
}

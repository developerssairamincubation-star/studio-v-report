'use client';

import axios from 'axios';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Eye, EyeOff } from 'lucide-react';

import { authApi } from '@/lib/api/auth.api';
import { resetPasswordSchema } from '@/lib/schemas/auth.schema';
import { toast } from '@/lib/stores/toast.store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const form = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      token,
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: ResetPasswordValues) => {
    setError(null);

    try {
      await authApi.resetPassword(values.token, values.password);
      toast.success('Password updated. Please sign in.');
      router.push('/login');
    } catch (requestError) {
      if (axios.isAxiosError(requestError) && requestError.response?.status === 404) {
        setError('This reset link has expired. Request a new one.');
        return;
      }

      setError('Unable to reset your password right now.');
    }
  };

  if (!token) {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-700">
          This reset link is missing a token.
        </div>
        <Link href="/forgot-password" className="text-sm font-semibold text-brand-600">
          Request a new link
        </Link>
      </div>
    );
  }

  return (
    <form className="space-y-5" onSubmit={form.handleSubmit((values) => void onSubmit(values))}>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">New password</Label>
          <button type="button" className="text-xs font-semibold text-brand-600" onClick={() => setShowPassword((v) => !v)}>
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <Input id="password" type={showPassword ? 'text' : 'password'} {...form.register('password')} />
        {form.formState.errors.password ? <p className="text-sm text-red-600">{form.formState.errors.password.message}</p> : null}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="confirmPassword">Confirm new password</Label>
          <button type="button" className="text-xs font-semibold text-brand-600" onClick={() => setShowConfirmPassword((v) => !v)}>
            {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <Input id="confirmPassword" type={showConfirmPassword ? 'text' : 'password'} {...form.register('confirmPassword')} />
        {form.formState.errors.confirmPassword ? <p className="text-sm text-red-600">{form.formState.errors.confirmPassword.message}</p> : null}
      </div>

      {error ? <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}

      <Button type="submit" fullWidth loading={form.formState.isSubmitting}>
        Set New Password
      </Button>
    </form>
  );
}

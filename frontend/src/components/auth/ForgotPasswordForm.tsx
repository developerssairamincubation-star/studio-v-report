'use client';

import axios from 'axios';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { authApi } from '@/lib/api/auth.api';
import { forgotPasswordSchema } from '@/lib/schemas/auth.schema';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

export function ForgotPasswordForm() {
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: '',
    },
  });

  const onSubmit = async (values: ForgotPasswordValues) => {
    setError(null);

    try {
      await authApi.forgotPassword(values.email);
      setSubmitted(true);
    } catch (requestError) {
      if (axios.isAxiosError(requestError) && requestError.response?.status === 429) {
        setError('Too many reset attempts for this email. Please wait 10 minutes before trying again.');
        return;
      }

      setError('Unable to send a reset link right now. Please try again.');
    }
  };

  if (submitted) {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm text-emerald-800">
          If an account exists for that email, a reset link has been sent.
        </div>
        <Link href="/login" className="text-sm font-semibold text-brand-600">
          Back to login
        </Link>
      </div>
    );
  }

  return (
    <form className="space-y-5" onSubmit={form.handleSubmit((values) => void onSubmit(values))}>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" placeholder="teacher@videoeval.edu" {...form.register('email')} />
        {form.formState.errors.email ? <p className="text-sm text-red-600">{form.formState.errors.email.message}</p> : null}
      </div>

      {error ? <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}

      <Button type="submit" fullWidth loading={form.formState.isSubmitting}>
        Send Reset Link
      </Button>

      <Link href="/login" className="inline-block text-sm font-semibold text-brand-600">
        Back to login
      </Link>
    </form>
  );
}

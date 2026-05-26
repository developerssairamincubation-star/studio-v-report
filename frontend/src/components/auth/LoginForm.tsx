'use client';

import axios from 'axios';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { z } from 'zod';

import { GoogleOAuthButton } from './GoogleOAuthButton';
import { authApi } from '@/lib/api/auth.api';
import { useAuthStore } from '@/lib/stores/auth.store';
import { toast } from '@/lib/stores/toast.store';
import { loginSchema } from '@/lib/schemas/auth.schema';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';

type LoginValues = z.infer<typeof loginSchema>;

export function LoginForm() {
  const router = useRouter();
  const setSession = useAuthStore((state) => state.setSession);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (values: LoginValues) => {
    setAuthError(null);

    try {
      const result = await authApi.login(values);
      setSession(result.user, result.accessToken);
      if (rememberMe) {
        toast.info('Session persistence is controlled by the backend refresh cookie.');
      }
      router.push('/dashboard');
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        const message = error.response?.data?.error?.message;

        if (status === 401) {
          setAuthError('Invalid email or password.');
          return;
        }

        if (status === 429) {
          setAuthError('Too many login attempts. Please slow down.');
          return;
        }

        if (status === 403 && message?.includes('inactive')) {
          setAuthError('Your account has been deactivated. Contact your administrator.');
          return;
        }

        if (status === 403 && message?.toLowerCase().includes('locked')) {
          setAuthError('Account temporarily locked after too many failed attempts. Try again in 15 minutes.');
          return;
        }
      }

      setAuthError('Unable to sign in right now. Please try again.');
    }
  };

  return (
    <form className="space-y-5" onSubmit={handleSubmit((values) => void onSubmit(values))}>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="username" autoFocus placeholder="teacher@videoeval.edu" {...register('email')} />
        {errors.email ? <p className="text-sm text-red-600">{errors.email.message}</p> : null}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">Password</Label>
          <button
            type="button"
            className="text-xs font-semibold text-brand-600"
            onClick={() => setShowPassword((value) => !value)}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <Input
          id="password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="Enter your password"
          {...register('password')}
        />
        {errors.password ? <p className="text-sm text-red-600">{errors.password.message}</p> : null}
      </div>

      <label className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50 px-3 py-3 text-sm text-surface-subtle">
        <input
          type="checkbox"
          className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          checked={rememberMe}
          onChange={(event) => setRememberMe(event.target.checked)}
        />
        Remember me
      </label>

      {authError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{authError}</div>
      ) : null}

      <Button type="submit" fullWidth loading={isSubmitting}>
        Sign In
      </Button>

      {process.env.NEXT_PUBLIC_ENABLE_GOOGLE_AUTH === 'true' ? (
        <>
          <div className="flex items-center gap-3 text-xs uppercase tracking-[0.18em] text-surface-subtle">
            <Separator />
            or continue with
            <Separator />
          </div>
          <GoogleOAuthButton />
        </>
      ) : null}

      <div className="text-right">
        <Link href="/forgot-password" className="text-sm font-semibold text-brand-600">
          Forgot your password?
        </Link>
      </div>
    </form>
  );
}

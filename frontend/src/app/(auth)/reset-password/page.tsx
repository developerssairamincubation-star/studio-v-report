import { AuthLayout } from '@/components/layout/AuthLayout';
import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const resolvedSearchParams = await searchParams;
  const token = Array.isArray(resolvedSearchParams.token)
    ? resolvedSearchParams.token[0] ?? ''
    : resolvedSearchParams.token ?? '';

  return (
    <AuthLayout
      eyebrow="Password Update"
      title="Set a new password"
      description="Choose a new password that matches the backend validation rules."
    >
      <ResetPasswordForm token={token} />
    </AuthLayout>
  );
}

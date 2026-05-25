import { RegisterForm } from '@/components/auth/RegisterForm';
import { AuthLayout } from '@/components/layout/AuthLayout';

export default async function RegisterPage({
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
      eyebrow="Invitation"
      title="Create your account"
      description="Complete the invitation flow to join your classroom and access published assignments."
    >
      <RegisterForm token={token} />
    </AuthLayout>
  );
}

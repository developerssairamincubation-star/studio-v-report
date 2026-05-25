import { AuthLayout } from '@/components/layout/AuthLayout';
import { ForgotPasswordForm } from '@/components/auth/ForgotPasswordForm';

export default function ForgotPasswordPage() {
  return (
    <AuthLayout
      eyebrow="Reset Access"
      title="Forgot your password?"
      description="Enter your account email and we’ll ask the backend to send a reset link if the account exists."
    >
      <ForgotPasswordForm />
    </AuthLayout>
  );
}

import { AuthLayout } from '@/components/layout/AuthLayout';
import { LoginForm } from '@/components/auth/LoginForm';

export default function LoginPage() {
  return (
    <AuthLayout
      eyebrow="Welcome Back"
      title="Sign in to VideoEval"
      description="Access classrooms, assignments, and institution operations from one workspace."
    >
      <LoginForm />
    </AuthLayout>
  );
}

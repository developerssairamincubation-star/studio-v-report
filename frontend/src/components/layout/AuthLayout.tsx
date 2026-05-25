import { Card, CardContent } from '@/components/ui/card';

export function AuthLayout({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 sm:px-6">
      <div className="w-full max-w-sm">
        <Card className="border-slate-200">
          <div className="bg-white border-b border-slate-200 p-6">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{eyebrow}</p>
            <h1 className="mt-2 text-xl font-semibold text-slate-900">{title}</h1>
            <p className="mt-1 text-xs text-slate-600">{description}</p>
          </div>
          <CardContent className="p-6">{children}</CardContent>
        </Card>
        <p className="text-center text-xs text-slate-500 mt-4">
          © {new Date().getFullYear()} VideoEval. All rights reserved.
        </p>
      </div>
    </div>
  );
}

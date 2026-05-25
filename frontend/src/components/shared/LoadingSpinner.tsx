import { LoaderCircle } from 'lucide-react';

export function LoadingSpinner({ className = 'h-5 w-5' }: { className?: string }) {
  return <LoaderCircle className={`${className} animate-spin text-brand-600`} />;
}

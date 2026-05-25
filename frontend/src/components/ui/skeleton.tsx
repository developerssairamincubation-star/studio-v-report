import { cn } from '@/lib/utils/cn';

export function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('animate-pulse rounded-xl bg-slate-100', className)} {...props} />;
}

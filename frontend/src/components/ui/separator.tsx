import { cn } from '@/lib/utils/cn';

export function Separator({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('h-px w-full bg-slate-100', className)} {...props} />;
}

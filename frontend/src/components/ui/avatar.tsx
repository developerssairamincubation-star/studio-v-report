import { cn } from '@/lib/utils/cn';

export function Avatar({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  const initials = label
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  return (
    <div
      className={cn(
        'flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-brand-600 to-brand-900 text-sm font-semibold text-white',
        className,
      )}
      aria-label={label}
    >
      {initials || 'U'}
    </div>
  );
}

import * as React from 'react';

import { cn } from '@/lib/utils/cn';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {}

const Select = React.forwardRef<HTMLSelectElement, SelectProps>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'flex h-11 w-full rounded-xl border border-surface-border bg-white px-3 text-sm text-surface-ink shadow-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-200',
      className,
    )}
    {...props}
  >
    {children}
  </select>
));

Select.displayName = 'Select';

export { Select };

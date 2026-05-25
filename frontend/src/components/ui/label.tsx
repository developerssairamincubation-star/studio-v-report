import * as React from 'react';

import { cn } from '@/lib/utils/cn';

const Label = React.forwardRef<HTMLLabelElement, React.ComponentProps<'label'>>(
  ({ className, ...props }, ref) => (
    <label ref={ref} className={cn('text-sm font-medium text-surface-ink', className)} {...props} />
  ),
);

Label.displayName = 'Label';

export { Label };

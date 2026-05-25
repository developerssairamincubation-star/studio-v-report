'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { LoaderCircle } from 'lucide-react';

import { cn } from '@/lib/utils/cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium transition focus-visible:outline-none focus-visible:ring-1.5 focus-visible:ring-brand-500 disabled:pointer-events-none disabled:opacity-60 disabled:cursor-not-allowed',
  {
    variants: {
      variant: {
        default: 'bg-brand-600 text-white shadow-xs hover:bg-brand-700 active:bg-brand-800',
        secondary: 'bg-slate-100 text-slate-700 hover:bg-slate-200 active:bg-slate-300',
        outline: 'border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 active:bg-slate-200',
        ghost: 'bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900 active:bg-slate-200',
        danger: 'bg-accent-danger text-white shadow-xs hover:bg-red-700 active:bg-red-800',
        'soft-danger': 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 active:bg-red-200',
        soft: 'bg-brand-50 text-brand-700 border border-brand-100 hover:bg-brand-100 active:bg-brand-200',
      },
      size: {
        sm: 'h-7 px-2.5 text-xs',
        md: 'h-8 px-3',
        lg: 'h-10 px-4 text-sm',
      },
      fullWidth: {
        true: 'w-full',
        false: '',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
      fullWidth: false,
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, fullWidth, loading, children, disabled, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, fullWidth }), className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <LoaderCircle className="h-3 w-3 animate-spin" /> : null}
      {children}
    </button>
  ),
);

Button.displayName = 'Button';

export { Button, buttonVariants };

'use client';

import * as React from 'react';

import { cn } from '@/lib/utils/cn';

interface DropdownMenuContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
}

const DropdownMenuContext = React.createContext<DropdownMenuContextValue | null>(null);

function useDropdownMenuContext() {
  const context = React.useContext(DropdownMenuContext);
  if (!context) {
    throw new Error('DropdownMenu components must be used within DropdownMenu');
  }
  return context;
}

export function DropdownMenu({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    if (!open) {
      return;
    }

    const close = () => setOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [open]);

  return <DropdownMenuContext.Provider value={{ open, setOpen }}><div className="relative">{children}</div></DropdownMenuContext.Provider>;
}

export function DropdownMenuTrigger({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const { open, setOpen } = useDropdownMenuContext();

  return (
    <button
      type="button"
      className={className}
      onClick={(event) => {
        event.stopPropagation();
        setOpen(!open);
      }}
    >
      {children}
    </button>
  );
}

export function DropdownMenuContent({ className, children }: React.ComponentProps<'div'>) {
  const { open } = useDropdownMenuContext();

  if (!open) {
    return null;
  }

  return (
    <div
      className={cn(
        'absolute right-0 z-20 mt-1 min-w-40 rounded-md border border-slate-200 bg-white p-1 shadow-md',
        className,
      )}
      onClick={(event) => event.stopPropagation()}
    >
      {children}
    </div>
  );
}

export function DropdownMenuItem({
  className,
  onClick,
  children,
}: {
  className?: string;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  const { setOpen } = useDropdownMenuContext();

  return (
    <button
      type="button"
      className={cn(
        'flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-xs text-slate-900 transition hover:bg-slate-100 active:bg-slate-200',
        className,
      )}
      onClick={() => {
        onClick?.();
        setOpen(false);
      }}
    >
      {children}
    </button>
  );
}

export function DropdownMenuSeparator() {
  return <div className="my-0.5 h-px bg-slate-200" />;
}

import type * as React from 'react';

export function PageHeader({
  title,
  description,
  action,
  eyebrow,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-white/80 bg-white px-5 py-4 shadow-sm md:flex-row md:items-center md:justify-between">
      <div className="flex items-start gap-3.5">
        {/* Accent bar */}
        <div className="mt-1 hidden h-full w-1 shrink-0 self-stretch rounded-full bg-brand-600 sm:block" style={{ minHeight: '2rem' }} />
        <div>
          {eyebrow && (
            <p className="mb-0.5 text-[11px] font-semibold uppercase tracking-widest text-brand-600">{eyebrow}</p>
          )}
          <h1 className="text-lg font-bold text-slate-900 leading-tight">{title}</h1>
          {description && (
            <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">{description}</p>
          )}
        </div>
      </div>
      {action && (
        <div className="shrink-0">{action}</div>
      )}
    </div>
  );
}

import type * as React from 'react';

import { Card, CardContent } from '@/components/ui/card';

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="border-slate-200 bg-white">
      <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
        {icon ? <div className="text-slate-300">{icon}</div> : null}
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          <p className="mt-1 max-w-md text-xs text-slate-600">{description}</p>
        </div>
        {action}
      </CardContent>
    </Card>
  );
}

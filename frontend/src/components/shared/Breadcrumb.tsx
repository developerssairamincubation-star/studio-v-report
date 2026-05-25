import Link from 'next/link';
import { ChevronRight, Home } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function Breadcrumb({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm text-surface-subtle">
      <Link href="/dashboard" className="flex items-center gap-1 transition-colors hover:text-surface-ink">
        <Home className="h-3.5 w-3.5 shrink-0" />
        <span className="sr-only">Home</span>
      </Link>
      {items.map((item, index) => (
        <span key={index} className="flex items-center gap-1">
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-surface-subtle/60" />
          {item.href && index < items.length - 1 ? (
            <Link href={item.href} className="transition-colors hover:text-surface-ink">
              {item.label}
            </Link>
          ) : (
            <span className="font-medium text-surface-ink">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

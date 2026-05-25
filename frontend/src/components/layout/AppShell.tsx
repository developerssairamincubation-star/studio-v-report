'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';

import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { useAuthStore } from '@/lib/stores/auth.store';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';

const COLLAPSE_KEY = 've:sidebar:collapsed';

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(COLLAPSE_KEY) === '1';
  });

  const user = useAuthStore((state) => state.user);
  const isInitialised = useAuthStore((state) => state.isInitialised);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!isInitialised) return;
    if (!user) router.replace('/login');
  }, [isInitialised, router, user]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const toggleCollapse = () => {
    setCollapsed((v) => {
      const next = !v;
      localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
      return next;
    });
  };

  if (!isInitialised) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="rounded-md border border-slate-200 bg-white px-4 py-3 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <LoadingSpinner />
            Restoring session...
          </div>
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar
        mobileOpen={mobileOpen}
        collapsed={collapsed}
        onNavigate={() => setMobileOpen(false)}
        onToggleCollapse={toggleCollapse}
      />
      <div className={collapsed ? 'lg:pl-[60px]' : 'lg:pl-56'} style={{ transition: 'padding-left 200ms ease' }}>
        <Topbar onMenuClick={() => setMobileOpen((value) => !value)} />
        <main className="px-4 py-4 lg:px-6">{children}</main>
      </div>
      {mobileOpen ? (
        <button
          type="button"
          aria-label="Close menu"
          className="fixed inset-0 z-30 bg-black/20 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}
    </div>
  );
}

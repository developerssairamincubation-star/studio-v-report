'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpen,
  Building2,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  LayoutDashboard,
  UserCircle,
  Users,
} from 'lucide-react';

import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils/cn';
import { useAuthStore } from '@/lib/stores/auth.store';
import type { UserRole } from '@/lib/types/auth.types';

const navConfig: Array<{
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: UserRole[];
}> = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['super_admin', 'admin', 'staff', 'student'] },
  { href: '/institutions', label: 'Institutions', icon: Building2, roles: ['super_admin'] },
  { href: '/users', label: 'Users', icon: Users, roles: ['super_admin', 'admin'] },
  { href: '/classrooms', label: 'Classrooms', icon: BookOpen, roles: ['super_admin', 'admin', 'staff', 'student'] },
  { href: '/profile', label: 'Profile', icon: UserCircle, roles: ['super_admin', 'admin', 'staff', 'student'] },
];

export function Sidebar({
  mobileOpen,
  collapsed,
  onNavigate,
  onToggleCollapse,
}: {
  mobileOpen: boolean;
  collapsed: boolean;
  onNavigate: () => void;
  onToggleCollapse: () => void;
}) {
  const pathname = usePathname();
  const user = useAuthStore((state) => state.user);

  const links = navConfig.filter((item) => (user ? item.roles.includes(user.role) : false));
  const rawClassroomSegment = pathname.match(/^\/classrooms\/([^/]+)/)?.[1];
  // Only treat the segment as a real classroom ID when it looks like a UUID.
  // This prevents "new" and "join" from being mistaken for classroom IDs.
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const classroomId = rawClassroomSegment && UUID_RE.test(rawClassroomSegment) ? rawClassroomSegment : null;
  const showClassroomGrades =
    Boolean(classroomId) &&
    user !== null &&
    ['super_admin', 'admin', 'staff'].includes(user.role);

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-40 flex flex-col border-r border-slate-200 bg-white transition-all duration-200 ease-in-out lg:translate-x-0',
        mobileOpen ? 'translate-x-0' : '-translate-x-full',
        collapsed ? 'w-[60px]' : 'w-56',
      )}
    >
      {/* Logo */}
      <div className={cn('border-b border-slate-200', collapsed ? 'px-3 py-3' : 'px-4 py-3')}>
        <Link href="/dashboard" onClick={onNavigate} className="block overflow-hidden">
          {collapsed ? (
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
              <span className="text-xs font-black">VE</span>
            </div>
          ) : (
            <>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">VideoEval</p>
              <p className="mt-0.5 text-sm font-bold text-slate-900">Studio</p>
            </>
          )}
        </Link>
      </div>

      {/* Nav links */}
      <nav className={cn('flex-1 space-y-0.5 py-3', collapsed ? 'px-1.5' : 'px-2')}>
        {links.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed ? item.label : undefined}
              className={cn(
                'flex items-center rounded-md transition-all',
                collapsed ? 'h-9 w-9 justify-center' : 'gap-2.5 px-3 py-2',
                active
                  ? 'bg-brand-50 text-brand-600'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
              )}
              onClick={onNavigate}
            >
              <Icon className={cn('shrink-0', collapsed ? 'h-[18px] w-[18px]' : 'h-4 w-4')} />
              {!collapsed && <span className="text-xs font-medium">{item.label}</span>}
            </Link>
          );
        })}

        {showClassroomGrades && (
          <Link
            href={`/classrooms/${classroomId}/grades`}
            title={collapsed ? 'Grades' : undefined}
            className={cn(
              'flex items-center rounded-md transition-all',
              collapsed ? 'h-9 w-9 justify-center' : 'gap-2.5 px-3 py-2',
              pathname === `/classrooms/${classroomId}/grades`
                ? 'bg-brand-50 text-brand-600'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
            )}
            onClick={onNavigate}
          >
            <GraduationCap className={cn('shrink-0', collapsed ? 'h-[18px] w-[18px]' : 'h-4 w-4')} />
            {!collapsed && <span className="text-xs font-medium">Grades</span>}
          </Link>
        )}
      </nav>

      {/* User info */}
      {user && !collapsed && (
        <div className="border-t border-slate-200 px-3 py-3">
          <div className="flex items-center gap-2.5">
            <Avatar label={user.fullName} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900">{user.fullName}</p>
              <p className="truncate text-[11px] text-slate-500">{user.email}</p>
            </div>
          </div>
          <Badge className="mt-2 border-0 bg-brand-50 text-xs text-brand-700 hover:bg-brand-100">
            {user.role.replace('_', ' ')}
          </Badge>
        </div>
      )}

      {/* Collapsed avatar */}
      {user && collapsed && (
        <div className="border-t border-slate-200 flex items-center justify-center py-3">
          <Avatar label={user.fullName} />
        </div>
      )}

      {/* Collapse toggle — desktop only */}
      <button
        type="button"
        onClick={onToggleCollapse}
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        className="hidden border-t border-slate-200 py-2 lg:flex items-center justify-center text-slate-400 hover:bg-slate-50 hover:text-slate-600 transition-colors"
      >
        {collapsed ? (
          <ChevronRight className="h-4 w-4" />
        ) : (
          <div className="flex items-center gap-1.5 px-3 text-xs font-medium">
            <ChevronLeft className="h-4 w-4" />
            Collapse
          </div>
        )}
      </button>
    </aside>
  );
}

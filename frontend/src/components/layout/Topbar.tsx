'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Menu, LogOut, UserCircle2, Settings } from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { authApi } from '@/lib/api/auth.api';
import { useAuthStore } from '@/lib/stores/auth.store';
import { toast } from '@/lib/stores/toast.store';
import { NotificationBell } from '@/components/notifications/NotificationBell';

export function Topbar({ onMenuClick }: { onMenuClick: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const clearSession = useAuthStore((state) => state.clearSession);

  const signOut = async (allDevices = false) => {
    try {
      if (allDevices) {
        await authApi.logoutAll();
      } else {
        await authApi.logout();
      }
    } catch {
      // The backend may already consider the session expired.
    } finally {
      queryClient.clear();
      clearSession();
      router.push('/login');
      toast.success(allDevices ? 'Signed out from all devices.' : 'Signed out.');
    }
  };

  return (
    <header className="border-b border-slate-200 bg-white sticky top-0 z-30">
      <div className="flex items-center justify-between h-12 px-4 lg:px-6">
        {/* Left: Menu */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md lg:hidden transition-colors"
            onClick={onMenuClick}
          >
            <Menu className="h-4 w-4" />
          </button>
        </div>

        {/* Right: User Menu */}
        <div className="flex items-center gap-2">
          <NotificationBell />
          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-slate-900 hover:bg-slate-100 rounded-md transition-colors">
              <div className="text-right">
                <p className="text-xs font-medium text-slate-900 leading-tight">{user?.fullName ?? 'Account'}</p>
                <p className="text-xs text-slate-500 leading-tight">{user?.role.replace('_', ' ')}</p>
              </div>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-40">
              <DropdownMenuItem onClick={() => router.push('/profile')}>
                <UserCircle2 className="mr-2 h-3.5 w-3.5 text-slate-600" />
                <span className="text-xs">Profile</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => void signOut()}>
                <LogOut className="mr-2 h-3.5 w-3.5 text-slate-600" />
                <span className="text-xs">Sign Out</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => void signOut(true)}>
                <Settings className="mr-2 h-3.5 w-3.5 text-slate-600" />
                <span className="text-xs">Sign Out All Devices</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}

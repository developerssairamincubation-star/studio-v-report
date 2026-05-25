import type { UserRole } from '../types/auth.types';

export function can(userRole: UserRole, action: string): boolean {
  const permissions: Record<string, UserRole[]> = {
    'classroom:create': ['admin', 'staff', 'super_admin'],
    'classroom:archive': ['admin', 'staff', 'super_admin'],
    'classroom:reset-join-code': ['admin', 'staff', 'super_admin'],
    'classroom:join': ['student'],
    'classroom:view': ['staff', 'admin', 'student', 'super_admin'],
    'member:add-teacher': ['admin', 'staff', 'super_admin'],
    'member:remove-teacher': ['admin', 'staff', 'super_admin'],
    'member:remove-student': ['admin', 'staff', 'super_admin'],
    'invitation:send': ['admin', 'staff', 'super_admin'],
    'assignment:create': ['admin', 'staff', 'super_admin'],
    'assignment:publish': ['admin', 'staff', 'super_admin'],
    'assignment:delete': ['admin', 'staff', 'super_admin'],
    'submission:create': ['student'],
    'submission:view-all': ['staff', 'admin', 'super_admin'],
    'grade:create': ['staff', 'admin', 'super_admin'],
    'grade:view-own': ['student'],
    'notification:view': ['super_admin', 'admin', 'staff', 'student'],
    'institution:manage': ['super_admin'],
    'user:manage': ['admin', 'super_admin'],
  };

  return permissions[action]?.includes(userRole) ?? false;
}

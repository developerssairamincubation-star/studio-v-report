import type { UserRole } from './auth.types';

export interface User {
  id: string;
  institutionId: string | null;
  email: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
  isEmailVerified: boolean;
  oauthProvider?: string | null;
  oauthSubject?: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface CreateUserPayload {
  email: string;
  fullName: string;
  role: 'admin' | 'staff';
  password: string;
}

export interface UpdateUserPayload {
  fullName?: string;
  role?: 'admin' | 'staff' | 'student';
  isActive?: boolean;
}

export interface UpdateProfilePayload {
  fullName?: string;
  password?: string;
}

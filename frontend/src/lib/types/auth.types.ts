export type UserRole = 'super_admin' | 'admin' | 'staff' | 'student';

export interface AuthUser {
  id: string;
  institutionId: string | null;
  email: string;
  fullName: string;
  role: UserRole;
  isActive?: boolean;
  isEmailVerified?: boolean;
  oauthProvider?: string | null;
  lastLoginAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  deletedAt?: string | null;
}

export interface AuthResult {
  user: AuthUser;
  accessToken: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  token: string;
  fullName: string;
}

export interface InvitationValidationResponse {
  id: string;
  classroomId: string;
  email: string;
  status: 'pending' | 'accepted' | 'expired' | 'revoked';
  expiresAt: string;
  acceptedAt: string | null;
  isValid: boolean;
}

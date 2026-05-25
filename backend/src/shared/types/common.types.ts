export type UserRole = 'super_admin' | 'admin' | 'staff' | 'student';
export type ClassroomStatus = 'active' | 'archived' | 'deleted';
export type ClassroomMemberRole = 'teacher' | 'student';
export type InvitationStatus = 'pending' | 'accepted' | 'expired' | 'revoked';
export type AssignmentStatus = 'draft' | 'published' | 'closed' | 'archived';
export type SubmissionStatus =
  | 'pending'
  | 'queued'
  | 'transcribing'
  | 'analyzing'
  | 'scoring'
  | 'evaluated'
  | 'graded'
  | 'failed';
export type NotificationType =
  | 'submission_received'
  | 'evaluation_complete'
  | 'grade_published';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  institutionId: string | null;
  jti: string;
  iat?: number;
  exp?: number;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  institutionId: string | null;
  jti?: string;
}

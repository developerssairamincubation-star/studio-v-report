export type ClassroomStatus = 'active' | 'archived' | 'deleted';
export type InvitationStatus = 'pending' | 'accepted' | 'expired' | 'revoked';
export type ClassroomMemberRole = 'teacher' | 'student';

export interface Classroom {
  id: string;
  coordinatorId: string;
  institutionId: string;
  name: string;
  subjectCode: string | null;
  description: string | null;
  joinCode: string;
  academicYear: string | null;
  status: ClassroomStatus;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
  createdBy: string | null;
  updatedBy: string | null;
  coordinatorName: string;
  coordinatorEmail: string;
  metrics?: {
    activeStudentCount: number;
    assignmentCount?: number;
  };
}

export interface CreateClassroomPayload {
  name: string;
  description?: string | null;
  academicYear?: string | null;
  institutionId?: string;
  coordinatorId?: string;
}

export interface UpdateClassroomPayload {
  name?: string;
  subjectCode?: string | null;
  description?: string | null;
  academicYear?: string | null;
}

export interface ClassroomMember {
  id: string;
  fullName: string;
  email: string;
  role?: ClassroomMemberRole;
  joinedAt?: string;
}

export interface AvailableTeacher {
  id: string;
  fullName: string;
  email: string;
}

export interface ClassroomMembersResponse {
  coordinator: ClassroomMember;
  teachers: ClassroomMember[];
  students: ClassroomMember[];
}

export interface ClassroomInvitation {
  id: string;
  classroomId: string;
  email: string;
  status: InvitationStatus;
  expiresAt: string;
  acceptedAt: string | null;
  invitedBy: string;
  invitedByName: string;
  createdAt: string;
}

export interface SendInvitationsResult {
  queued: number;
  skipped: number;
  skippedReasons: Array<{
    email: string;
    reason: 'already_invited' | 'account_exists' | 'delivery_failed';
  }>;
}

export interface JoinClassroomResult {
  classroom: Classroom;
  membership: {
    id: string;
    classroomId: string;
    userId: string;
    role: ClassroomMemberRole;
    joinedAt: string;
    removedAt: string | null;
  };
}

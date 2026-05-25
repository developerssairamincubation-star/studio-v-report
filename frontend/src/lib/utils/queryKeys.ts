export const queryKeys = {
  auth: {
    me: ['auth', 'me'] as const,
  },
  institutions: {
    all: ['institutions'] as const,
    list: (params?: Record<string, unknown>) => ['institutions', 'list', params ?? {}] as const,
    detail: (id: string) => ['institutions', id] as const,
  },
  users: {
    all: ['users'] as const,
    list: (institutionId: string, params?: Record<string, unknown>) =>
      ['users', 'list', institutionId, params ?? {}] as const,
    detail: (id: string) => ['users', id] as const,
  },
  classrooms: {
    all: ['classrooms'] as const,
    list: (params?: Record<string, unknown>) => ['classrooms', 'list', params ?? {}] as const,
    detail: (id: string) => ['classrooms', id] as const,
    members: (id: string) => ['classrooms', id, 'members'] as const,
    invitations: (id: string) => ['classrooms', id, 'invitations'] as const,
    assignments: (id: string) => ['classrooms', id, 'assignments'] as const,
  },
  assignments: {
    detail: (id: string) => ['assignments', id] as const,
    rubric: (id: string) => ['assignments', id, 'rubric'] as const,
    attachments: (id: string) => ['assignments', id, 'attachments'] as const,
  },
  submissions: {
    all: ['submissions'] as const,
    list: (assignmentId: string, params?: Record<string, unknown>) =>
      ['submissions', 'list', assignmentId, params ?? {}] as const,
    detail: (id: string) => ['submissions', 'detail', id] as const,
    mine: (assignmentId: string) => ['submissions', 'mine', assignmentId] as const,
  },
  evaluations: {
    all: ['evaluations'] as const,
    detail: (submissionId: string) => ['evaluations', 'detail', submissionId] as const,
  },
  grades: {
    all: ['grades'] as const,
    list: (classroomId: string, params?: Record<string, unknown>) =>
      ['grades', 'list', classroomId, params ?? {}] as const,
    detail: (submissionId: string) => ['grades', 'detail', submissionId] as const,
  },
  notifications: {
    all: ['notifications'] as const,
    list: (params?: Record<string, unknown>) => ['notifications', 'list', params ?? {}] as const,
  },
};

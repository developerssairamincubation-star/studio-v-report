import { z } from 'zod';

export const classroomIdParamsSchema = z.object({
  id: z.string().uuid('Invalid classroom ID'),
});

export const classroomIdAliasParamsSchema = z.object({
  classroomId: z.string().uuid('Invalid classroom ID'),
});

export const userIdParamsSchema = z.object({
  userId: z.string().uuid('Invalid user ID'),
});

export const listClassroomsQuerySchema = z.object({
  limit: z.string().optional(),
  offset: z.string().optional(),
  status: z.enum(['active', 'archived', 'deleted']).optional(),
  institutionId: z.string().uuid().optional(),
  academicYear: z.string().trim().max(20).optional(),
  sortBy: z.enum(['name', 'created', 'academicYear']).optional(),
});

export const createClassroomSchema = z.object({
  name: z.string().trim().min(1).max(255),
  subjectCode: z.string().trim().max(50).optional().nullable(),
  description: z.string().trim().max(4000).optional().nullable(),
  academicYear: z.string().trim().max(20).optional().nullable(),
  institutionId: z.string().uuid().optional(),
  coordinatorId: z.string().uuid().optional(),
});

export const updateClassroomSchema = z
  .object({
    name: z.string().trim().min(1).max(255).optional(),
    subjectCode: z.string().trim().max(50).optional().nullable(),
    description: z.string().trim().max(4000).optional().nullable(),
    academicYear: z.string().trim().max(20).optional().nullable(),
  })
  .refine(
    (value) => Object.values(value).some((item) => item !== undefined),
    'At least one field is required',
  );

export const updateClassroomStatusSchema = z.object({
  status: z.enum(['active', 'archived', 'deleted']),
});

export const joinClassroomSchema = z.object({
  joinCode: z.string().trim().min(4).max(12).transform((value) => value.toUpperCase()),
});

export const addTeacherSchema = z.object({
  userId: z.string().uuid('Invalid user ID'),
});

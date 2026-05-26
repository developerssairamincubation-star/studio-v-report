import { z } from 'zod';

export const createClassroomSchema = z.object({
  name: z.string().trim().min(2, 'Classroom name must be at least 2 characters').max(255),
  description: z.string().trim().max(4000).optional().or(z.literal('')),
  academicYear: z.string().trim().max(20).optional().or(z.literal('')),
});

export const joinClassroomSchema = z.object({
  joinCode: z
    .string()
    .trim()
    .min(4, 'Join code is required')
    .max(12, 'Join code is too long')
    .transform((value) => value.toUpperCase()),
});

export const invitationEmailsSchema = z.object({
  emails: z.array(z.string().email('Enter valid email addresses')).min(1, 'Add at least one email'),
});

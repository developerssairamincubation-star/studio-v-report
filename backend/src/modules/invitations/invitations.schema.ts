import { z } from 'zod';

export const classroomInvitationsParamsSchema = z.object({
  id: z.string().uuid('Invalid classroom ID'),
});

export const invitationIdParamsSchema = z.object({
  id: z.string().uuid('Invalid invitation ID'),
});

export const sendInvitationsSchema = z.object({
  emails: z
    .array(z.string().email('Invalid email address').transform((value) => value.toLowerCase().trim()))
    .min(1)
    .max(100),
});

export const validateInvitationQuerySchema = z.object({
  token: z.string().min(1, 'Invitation token is required'),
});

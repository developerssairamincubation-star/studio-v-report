import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password too long')
  .regex(/[A-Z]/, 'Must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Must contain at least one digit')
  .regex(/[^A-Za-z0-9]/, 'Must contain at least one special character');

export const institutionUsersParamsSchema = z.object({
  institutionId: z.string().uuid('Invalid institution ID'),
});

export const userIdParamsSchema = z.object({
  id: z.string().uuid('Invalid user ID'),
});

export const listUsersQuerySchema = z.object({
  role: z.enum(['admin', 'staff', 'student']).optional(),
  limit: z.string().optional(),
  offset: z.string().optional(),
});

export const updateMeSchema = z
  .object({
    fullName: z.string().trim().min(2).max(255).optional(),
    password: passwordSchema.optional(),
  })
  .refine(
    (value) => Object.values(value).some((item) => item !== undefined),
    'At least one field is required',
  );

export const createUserSchema = z.object({
  email: z.string().email('Invalid email address').transform((value) => value.toLowerCase().trim()),
  fullName: z.string().trim().min(2).max(255),
  role: z.enum(['admin', 'staff']),
  password: passwordSchema,
});

export const updateUserSchema = z
  .object({
    fullName: z.string().trim().min(2).max(255).optional(),
    role: z.enum(['admin', 'staff', 'student']).optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (value) => Object.values(value).some((item) => item !== undefined),
    'At least one field is required',
  );

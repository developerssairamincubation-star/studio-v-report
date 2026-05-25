import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long')
  .regex(/[A-Z]/, 'Must include an uppercase letter')
  .regex(/[a-z]/, 'Must include a lowercase letter')
  .regex(/[0-9]/, 'Must include a number')
  .regex(/[^A-Za-z0-9]/, 'Must include a special character');

export const createUserSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(255),
  role: z.enum(['admin', 'staff']),
  password: passwordSchema,
});

export const updateUserSchema = z
  .object({
    fullName: z.string().trim().min(2).max(255).optional(),
    role: z.enum(['admin', 'staff', 'student']).optional(),
    isActive: z
      .preprocess(
        (v) => (v === 'true' ? true : v === 'false' ? false : v),
        z.boolean().optional(),
      )
      .optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'At least one field is required',
  });

import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Invalid email address').transform((value) => value.toLowerCase().trim()),
  password: z.string().min(1, 'Password is required').max(128),
});

export const registerSchema = z.object({
  token: z.string().min(1, 'Invitation token is required'),
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(255),
  // password is optional — if not supplied the backend assigns the school's
  // default onboarding password (Welcome@123) so teachers don't need to set one.
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password too long')
    .optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('Invalid email address').transform((value) => value.toLowerCase().trim()),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  password: registerSchema.shape.password,
});

export const googleAuthSchema = z.object({
  idToken: z.string().min(1, 'Google ID token is required'),
});

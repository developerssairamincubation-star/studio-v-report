import { z } from 'zod';

export const institutionSchema = z.object({
  name: z.string().trim().min(2, 'Institution name must be at least 2 characters').max(255),
  domain: z
    .string()
    .trim()
    .max(255, 'Domain is too long')
    .regex(/^[A-Za-z0-9.-]*$/, 'Enter a valid domain')
    .or(z.literal(''))
    .nullable()
    .optional(),
  storageBucketName: z.string().trim().max(255).or(z.literal('')).nullable().optional(),
});

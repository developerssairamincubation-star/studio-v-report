import { z } from 'zod';

export const institutionIdParamsSchema = z.object({
  id: z.string().uuid('Invalid institution ID'),
});

export const listInstitutionsQuerySchema = z.object({
  limit: z.string().optional(),
  offset: z.string().optional(),
  isActive: z.enum(['true', 'false']).optional(),
});

export const institutionMetricsQuerySchema = z.object({
  academicYear: z.string().trim().max(20).optional(),
});

export const createInstitutionSchema = z.object({
  name: z.string().trim().min(1).max(255),
  domain: z
    .string()
    .trim()
    .max(255)
    .regex(/^[A-Za-z0-9.-]+$/, 'Invalid domain')
    .optional()
    .nullable(),
  storageBucketName: z.string().trim().max(255).optional().nullable(),
});

export const updateInstitutionSchema = createInstitutionSchema
  .partial()
  .extend({
    isActive: z.boolean().optional(),
    currentAcademicYear: z.string().trim().max(20).optional().nullable(),
  })
  .refine(
    (value) => Object.values(value).some((item) => item !== undefined),
    'At least one field is required',
  );

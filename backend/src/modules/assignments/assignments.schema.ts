import { z } from 'zod';

export const assignmentIdParamsSchema = z.object({
  id: z.string().uuid('Invalid assignment ID'),
});

export const assignmentIdAliasParamsSchema = z.object({
  classroomId: z.string().uuid('Invalid classroom ID'),
});

export const criterionParamsSchema = z.object({
  id: z.string().uuid('Invalid assignment ID'),
  criterionId: z.string().uuid('Invalid criterion ID'),
});

export const attachmentParamsSchema = z.object({
  id: z.string().uuid('Invalid assignment ID'),
  attachmentId: z.string().uuid('Invalid attachment ID'),
});

export const rubricCriterionSchema = z.object({
  name: z.string().trim().min(1).max(255),
  description: z.string().trim().max(2000).optional().nullable(),
  weightPercentage: z.number().min(0.01).max(100),
  sortOrder: z.number().int().min(0).default(0),
});

export const createAssignmentSchema = z.object({
  title: z.string().trim().min(1).max(500),
  description: z.string().trim().min(10).max(10000),
  totalMarks: z.number().int().min(1).max(10000),
  deadline: z.string().datetime({ offset: true }),
  allowResubmission: z.boolean().default(true),
  weightContentRelevance: z.number().min(0).max(100).default(50),
  weightFactualAccuracy: z.number().min(0).max(100).default(30),
  weightVisualRelevance: z.number().min(0).max(100).default(20),
  rubricCriteria: z.array(rubricCriterionSchema).min(1).max(10),
});

export const updateAssignmentSchema = z
  .object({
    title: z.string().trim().min(1).max(500).optional(),
    description: z.string().trim().min(10).max(10000).optional(),
    totalMarks: z.number().int().min(1).max(10000).optional(),
    allowResubmission: z.boolean().optional(),
    weightContentRelevance: z.number().min(0).max(100).optional(),
    weightFactualAccuracy: z.number().min(0).max(100).optional(),
    weightVisualRelevance: z.number().min(0).max(100).optional(),
  })
  .refine(
    (value) => Object.values(value).some((item) => item !== undefined),
    'At least one field is required',
  );

export const updateAssignmentStatusSchema = z.object({
  status: z.enum(['draft', 'published', 'closed', 'archived']),
});

export const updateDeadlineSchema = z.object({
  deadline: z.string().datetime({ offset: true }),
});

export const replaceRubricSchema = z.object({
  rubricCriteria: z.array(rubricCriterionSchema).min(1).max(10),
});

export const uploadUrlSchema = z.object({
  fileName: z.string().trim().min(1).max(500),
  mimeType: z.string().trim().max(100).optional().nullable(),
  fileSizeBytes: z.number().int().positive().max(1_073_741_824).optional().nullable(),
});

export const confirmUploadSchema = z.object({
  fileName: z.string().trim().min(1).max(500),
  storageKey: z.string().trim().min(1).max(1000),
  mimeType: z.string().trim().max(100).optional().nullable(),
  fileSizeBytes: z.number().int().positive().max(1_073_741_824).optional().nullable(),
});

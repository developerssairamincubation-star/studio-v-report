import { z } from 'zod';

export const rubricCriterionSchema = z.object({
  name: z.string().trim().min(1, 'Criterion name is required').max(255),
  description: z.string().trim().max(2000).optional().or(z.literal('')).nullable(),
  weightPercentage: z.coerce.number().min(0.01).max(100),
  sortOrder: z.coerce.number().int().min(0),
});

export const assignmentSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(500),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(10000),
  totalMarks: z.coerce.number().int().min(1).max(10000),
  deadline: z.string().min(1, 'Deadline is required'),
  allowResubmission: z.boolean().default(true),
  weightContentRelevance: z.coerce.number().min(0).max(100),
  weightFactualAccuracy: z.coerce.number().min(0).max(100),
  weightVisualRelevance: z.coerce.number().min(0).max(100),
  rubricCriteria: z.array(rubricCriterionSchema).min(1).max(10),
});

export const rubricReplaceSchema = z.object({
  rubricCriteria: z.array(rubricCriterionSchema).min(1).max(10),
});

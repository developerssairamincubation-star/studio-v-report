import { z } from 'zod';

export const submissionGradeParamsSchema = z.object({
  submissionId: z.string().uuid('Invalid submission ID'),
});

export const createGradeSchema = z
  .object({
    isAiApproved: z.boolean(),
    finalMarks: z.number().min(0).max(100_000).optional(),
    teacherNotes: z.string().trim().max(2000).optional(),
    overrideReason: z.string().trim().max(1000).optional(),
  })
  .superRefine((value, ctx) => {
    if (!value.isAiApproved && value.finalMarks === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['finalMarks'],
        message: 'Final marks are required for grade overrides',
      });
    }
  });

export const classroomGradesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

import { z } from 'zod';

export const gradeSchema = z.object({
  finalMarks: z.coerce.number().min(0).max(100_000),
  teacherNotes: z.string().max(2000).optional(),
  overrideReason: z.string().max(1000).optional(),
});

export type GradeFormValues = z.infer<typeof gradeSchema>;

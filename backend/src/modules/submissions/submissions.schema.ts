import { z } from 'zod';

import { config } from '../../config/app.config';

export const submissionStatusSchema = z.enum([
  'pending',
  'queued',
  'transcribing',
  'analyzing',
  'scoring',
  'evaluated',
  'graded',
  'failed',
]);

export const submissionIdParamsSchema = z.object({
  id: z.string().uuid('Invalid submission ID'),
});

export const submissionByAssignmentParamsSchema = z.object({
  assignmentId: z.string().uuid('Invalid assignment ID'),
});

export const submissionConfirmParamsSchema = z.object({
  assignmentId: z.string().uuid('Invalid assignment ID'),
  submissionId: z.string().uuid('Invalid submission ID'),
});

const allowedVideoFormats = config.VIDEO_ALLOWED_FORMATS.split(',')
  .map((value) => value.trim())
  .filter(Boolean);
const maxVideoSizeBytes = config.MAX_VIDEO_SIZE_MB * 1024 * 1024;

export const uploadUrlRequestSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().refine((value) => allowedVideoFormats.includes(value), {
    message: `Video must be one of: ${allowedVideoFormats.join(', ')}`,
  }),
  fileSizeBytes: z.number().int().positive().max(maxVideoSizeBytes),
});

export const listSubmissionsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  status: submissionStatusSchema.optional(),
});

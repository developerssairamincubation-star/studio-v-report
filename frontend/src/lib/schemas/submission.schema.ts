import { z } from 'zod';

export const videoUploadSchema = z.object({
  file: z
    .instanceof(File)
    .refine((file) => ['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type), {
      message: 'Only MP4, WebM, and MOV files are accepted.',
    })
    .refine((file) => file.size <= 500 * 1024 * 1024, {
      message: 'File must be smaller than 500MB.',
    }),
});

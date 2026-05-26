import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.middleware';
import { validate } from '../../middleware/validate.middleware';
import * as submissionsController from './submissions.controller';
import {
  listSubmissionsQuerySchema,
  submissionByAssignmentParamsSchema,
  submissionConfirmParamsSchema,
  submissionIdParamsSchema,
  uploadUrlRequestSchema,
} from './submissions.schema';

export const submissionsRouter = Router();

submissionsRouter.post(
  '/assignments/:assignmentId/submissions/upload-url',
  authenticate,
  validate({ params: submissionByAssignmentParamsSchema, body: uploadUrlRequestSchema }),
  submissionsController.requestUploadUrl,
);

submissionsRouter.post(
  '/assignments/:assignmentId/submissions/:submissionId/confirm',
  authenticate,
  validate({ params: submissionConfirmParamsSchema }),
  submissionsController.confirmUpload,
);

submissionsRouter.get(
  '/assignments/:assignmentId/submissions/mine',
  authenticate,
  validate({ params: submissionByAssignmentParamsSchema }),
  submissionsController.mySubmission,
);

submissionsRouter.get(
  '/assignments/:assignmentId/submissions',
  authenticate,
  validate({ params: submissionByAssignmentParamsSchema, query: listSubmissionsQuerySchema }),
  submissionsController.list,
);

submissionsRouter.get(
  '/submissions/:id',
  authenticate,
  validate({ params: submissionIdParamsSchema }),
  submissionsController.detail,
);

submissionsRouter.get(
  '/submissions/:id/video-url',
  authenticate,
  validate({ params: submissionIdParamsSchema }),
  submissionsController.videoUrl,
);

submissionsRouter.get(
  '/submissions/:id/report',
  authenticate,
  validate({ params: submissionIdParamsSchema }),
  submissionsController.report,
);

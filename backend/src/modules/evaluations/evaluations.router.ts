import { Router } from 'express';
import { z } from 'zod';

import { authenticate } from '../../middleware/authenticate.middleware';
import { validate } from '../../middleware/validate.middleware';
import * as evaluationsController from './evaluations.controller';

export const evaluationsRouter = Router();

evaluationsRouter.get(
  '/submissions/:submissionId/evaluation',
  authenticate,
  validate({ params: z.object({ submissionId: z.string().uuid('Invalid submission ID') }) }),
  evaluationsController.detail,
);

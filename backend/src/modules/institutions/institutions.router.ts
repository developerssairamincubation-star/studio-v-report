import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.middleware';
import { authorize } from '../../middleware/authorize.middleware';
import { validate } from '../../middleware/validate.middleware';
import * as institutionsController from './institutions.controller';
import {
  createInstitutionSchema,
  institutionIdParamsSchema,
  institutionMetricsQuerySchema,
  listInstitutionsQuerySchema,
  updateInstitutionSchema,
} from './institutions.schema';

export const institutionsRouter = Router();

institutionsRouter.use('/institutions', authenticate, authorize('super_admin'));

institutionsRouter.get(
  '/institutions',
  validate({ query: listInstitutionsQuerySchema }),
  institutionsController.list,
);
institutionsRouter.post(
  '/institutions',
  validate(createInstitutionSchema),
  institutionsController.create,
);
institutionsRouter.get(
  '/institutions/:id',
  validate({ params: institutionIdParamsSchema }),
  institutionsController.detail,
);
institutionsRouter.get(
  '/institutions/:id/metrics',
  validate({ params: institutionIdParamsSchema, query: institutionMetricsQuerySchema }),
  institutionsController.metrics,
);
institutionsRouter.patch(
  '/institutions/:id',
  validate({ params: institutionIdParamsSchema, body: updateInstitutionSchema }),
  institutionsController.update,
);
institutionsRouter.delete(
  '/institutions/:id',
  validate({ params: institutionIdParamsSchema }),
  institutionsController.deactivate,
);

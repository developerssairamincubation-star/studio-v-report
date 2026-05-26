import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.middleware';
import { authorize } from '../../middleware/authorize.middleware';
import { tenantGuard } from '../../middleware/institution.middleware';
import { validate } from '../../middleware/validate.middleware';
import * as usersController from './users.controller';
import {
  createUserSchema,
  institutionUsersParamsSchema,
  listUsersQuerySchema,
  updateMeSchema,
  updateUserSchema,
  userIdParamsSchema,
} from './users.schema';

export const usersRouter = Router();

usersRouter.get('/users/me', authenticate, usersController.me);
usersRouter.patch('/users/me', authenticate, validate(updateMeSchema), usersController.updateMe);

usersRouter.get(
  '/institutions/:institutionId/users',
  authenticate,
  authorize('admin', 'super_admin'),
  tenantGuard,
  validate({ params: institutionUsersParamsSchema, query: listUsersQuerySchema }),
  usersController.listInstitutionUsers,
);

usersRouter.post(
  '/institutions/:institutionId/users',
  authenticate,
  authorize('admin', 'super_admin'),
  tenantGuard,
  validate({ params: institutionUsersParamsSchema, body: createUserSchema }),
  usersController.createInstitutionUser,
);

usersRouter.get(
  '/users/:id',
  authenticate,
  authorize('admin', 'super_admin'),
  validate({ params: userIdParamsSchema }),
  usersController.detail,
);

usersRouter.patch(
  '/users/:id',
  authenticate,
  authorize('admin', 'super_admin'),
  validate({ params: userIdParamsSchema, body: updateUserSchema }),
  usersController.update,
);

usersRouter.delete(
  '/users/:id',
  authenticate,
  authorize('admin', 'super_admin'),
  validate({ params: userIdParamsSchema }),
  usersController.remove,
);

usersRouter.post(
  '/users/:id/reset-password',
  authenticate,
  authorize('admin', 'super_admin'),
  validate({ params: userIdParamsSchema }),
  usersController.sendPasswordReset,
);

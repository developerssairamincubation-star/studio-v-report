import { Router } from 'express';
import { z } from 'zod';

import { authenticate } from '../../middleware/authenticate.middleware';
import { validate } from '../../middleware/validate.middleware';
import * as notificationsController from './notifications.controller';

export const notificationsRouter = Router();

notificationsRouter.get(
  '/notifications',
  authenticate,
  validate({
    query: z.object({
      limit: z.coerce.number().int().min(1).max(100).default(20),
      offset: z.coerce.number().int().min(0).default(0),
    }),
  }),
  notificationsController.list,
);

notificationsRouter.patch(
  '/notifications/:id/read',
  authenticate,
  validate({ params: z.object({ id: z.string().uuid('Invalid notification ID') }) }),
  notificationsController.markRead,
);

notificationsRouter.patch(
  '/notifications/read-all',
  authenticate,
  notificationsController.markAllRead,
);

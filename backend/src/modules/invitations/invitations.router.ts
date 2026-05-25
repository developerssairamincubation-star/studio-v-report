import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.middleware';
import { validate } from '../../middleware/validate.middleware';
import * as invitationsController from './invitations.controller';
import {
  classroomInvitationsParamsSchema,
  invitationIdParamsSchema,
  sendInvitationsSchema,
  validateInvitationQuerySchema,
} from './invitations.schema';

export const invitationsRouter = Router();

invitationsRouter.post(
  '/classrooms/:id/invitations',
  authenticate,
  validate({ params: classroomInvitationsParamsSchema, body: sendInvitationsSchema }),
  invitationsController.send,
);

invitationsRouter.get(
  '/classrooms/:id/invitations',
  authenticate,
  validate({ params: classroomInvitationsParamsSchema }),
  invitationsController.list,
);

invitationsRouter.delete(
  '/invitations/:id',
  authenticate,
  validate({ params: invitationIdParamsSchema }),
  invitationsController.revoke,
);

invitationsRouter.get(
  '/invitations/validate',
  invitationsController.attachOptionalAuth,
  validate({ query: validateInvitationQuerySchema }),
  invitationsController.validateToken,
);

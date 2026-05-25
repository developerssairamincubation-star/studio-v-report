import type { Request, Response } from 'express';

import { authenticateOptional } from '../../middleware/authenticate.middleware';
import { asyncHandler } from '../../shared/utils/asyncHandler.util';
import { sendSuccess } from '../../shared/utils/response.util';
import * as invitationsService from './invitations.service';

export const send = asyncHandler(async (req: Request, res: Response) => {
  const result = await invitationsService.sendInvitations(
    req.user!,
    req.params.id as string,
    req.body.emails,
  );
  return sendSuccess(res, result, 201);
});

export const list = asyncHandler(async (req: Request, res: Response) => {
  const invitations = await invitationsService.listInvitations(req.user!, req.params.id as string);
  return sendSuccess(res, invitations);
});

export const revoke = asyncHandler(async (req: Request, res: Response) => {
  const invitation = await invitationsService.revoke(req.user!, req.params.id as string);
  return sendSuccess(res, invitation);
});

export const validateToken = asyncHandler(async (req: Request, res: Response) => {
  const invitation = await invitationsService.validateInvitationToken(req.query.token as string);
  return sendSuccess(res, invitation);
});

export const attachOptionalAuth = authenticateOptional;

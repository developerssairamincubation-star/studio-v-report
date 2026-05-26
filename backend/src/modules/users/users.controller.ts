import type { Request, Response } from 'express';

import { asyncHandler } from '../../shared/utils/asyncHandler.util';
import { sendSuccess } from '../../shared/utils/response.util';
import * as usersService from './users.service';

export const me = asyncHandler(async (req: Request, res: Response) => {
  const user = await usersService.getMe(req.user!.id);
  return sendSuccess(res, user);
});

export const updateMe = asyncHandler(async (req: Request, res: Response) => {
  const user = await usersService.patchMe(req.user!.id, req.body);
  return sendSuccess(res, user);
});

export const listInstitutionUsers = asyncHandler(async (req: Request, res: Response) => {
  const result = await usersService.listInstitutionUsers(
    req.user!,
    req.params.institutionId as string,
    req.query as Record<string, string | undefined>,
  );

  return sendSuccess(
    res,
    result.rows,
    200,
    {
      total: result.total,
      limit: Number.parseInt((req.query.limit as string | undefined) ?? '20', 10) || 20,
      offset: Number.parseInt((req.query.offset as string | undefined) ?? '0', 10) || 0,
      hasMore:
        ((Number.parseInt((req.query.offset as string | undefined) ?? '0', 10) || 0) +
          result.rows.length) <
        result.total,
    },
  );
});

export const createInstitutionUser = asyncHandler(async (req: Request, res: Response) => {
  const user = await usersService.createManagedUser(
    req.user!,
    req.params.institutionId as string,
    req.body,
  );
  return sendSuccess(res, user, 201);
});

export const detail = asyncHandler(async (req: Request, res: Response) => {
  const user = await usersService.getManagedUser(req.user!, req.params.id as string);
  return sendSuccess(res, user);
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const user = await usersService.patchManagedUser(req.user!, req.params.id as string, req.body);
  return sendSuccess(res, user);
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  const user = await usersService.deleteManagedUser(req.user!, req.params.id as string);
  return sendSuccess(res, user);
});

export const sendPasswordReset = asyncHandler(async (req: Request, res: Response) => {
  const result = await usersService.sendManagedUserPasswordReset(req.user!, req.params.id as string);
  return sendSuccess(res, result);
});

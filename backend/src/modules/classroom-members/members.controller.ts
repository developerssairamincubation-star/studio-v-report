import type { Request, Response } from 'express';

import { asyncHandler } from '../../shared/utils/asyncHandler.util';
import { sendSuccess } from '../../shared/utils/response.util';
import * as membersService from './members.service';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const members = await membersService.listMembers(req.user!, req.params.id as string);
  return sendSuccess(res, members);
});

export const addTeacher = asyncHandler(async (req: Request, res: Response) => {
  const member = await membersService.addTeacher(
    req.user!,
    req.params.id as string,
    req.body.userId,
  );
  return sendSuccess(res, member, 201);
});

export const removeTeacher = asyncHandler(async (req: Request, res: Response) => {
  const result = await membersService.removeTeacher(
    req.user!,
    req.params.id as string,
    req.params.userId as string,
  );
  return sendSuccess(res, result);
});

export const removeStudent = asyncHandler(async (req: Request, res: Response) => {
  const result = await membersService.removeStudent(
    req.user!,
    req.params.id as string,
    req.params.userId as string,
  );
  return sendSuccess(res, result);
});

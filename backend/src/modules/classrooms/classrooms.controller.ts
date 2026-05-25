import type { Request, Response } from 'express';

import { asyncHandler } from '../../shared/utils/asyncHandler.util';
import { sendSuccess } from '../../shared/utils/response.util';
import * as classroomsService from './classrooms.service';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const result = await classroomsService.listAccessibleClassrooms(
    req.user!,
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

export const create = asyncHandler(async (req: Request, res: Response) => {
  const classroom = await classroomsService.createNewClassroom(req.user!, req.body);
  return sendSuccess(res, classroom, 201);
});

export const detail = asyncHandler(async (req: Request, res: Response) => {
  const classroom = await classroomsService.getClassroomDetail(req.user!, req.params.id as string);
  return sendSuccess(res, classroom);
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const classroom = await classroomsService.patchClassroom(
    req.user!,
    req.params.id as string,
    req.body,
  );
  return sendSuccess(res, classroom);
});

export const updateStatus = asyncHandler(async (req: Request, res: Response) => {
  const classroom = await classroomsService.transitionClassroomStatus(
    req.user!,
    req.params.id as string,
    req.body.status,
  );
  return sendSuccess(res, classroom);
});

export const resetJoinCode = asyncHandler(async (req: Request, res: Response) => {
  const classroom = await classroomsService.regenerateJoinCode(req.user!, req.params.id as string);
  return sendSuccess(res, classroom);
});

export const join = asyncHandler(async (req: Request, res: Response) => {
  const result = await classroomsService.joinClassroomByCode(req.user!, req.body.joinCode);
  return sendSuccess(res, result, 201);
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  const classroom = await classroomsService.deleteClassroom(req.user!, req.params.id as string);
  return sendSuccess(res, classroom);
});

export const availableTeachers = asyncHandler(async (req: Request, res: Response) => {
  const teachers = await classroomsService.listAvailableTeachers(req.user!, req.params.id as string);
  return sendSuccess(res, teachers);
});

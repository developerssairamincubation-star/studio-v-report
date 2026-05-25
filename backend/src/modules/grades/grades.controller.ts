import type { Request, Response } from 'express';

import { asyncHandler } from '../../shared/utils/asyncHandler.util';
import { sendSuccess } from '../../shared/utils/response.util';
import * as gradesService from './grades.service';

export const createGrade = asyncHandler(async (req: Request, res: Response) => {
  const grade = await gradesService.gradeSubmission(
    req.user!,
    req.params.submissionId as string,
    req.body,
  );

  return sendSuccess(res, grade, 201);
});

export const getGrade = asyncHandler(async (req: Request, res: Response) => {
  const grade = await gradesService.getGradeForSubmission(
    req.user!,
    req.params.submissionId as string,
  );
  return sendSuccess(res, grade);
});

export const classroomGrades = asyncHandler(async (req: Request, res: Response) => {
  const limit = Number(req.query.limit);
  const offset = Number(req.query.offset);
  const result = await gradesService.getClassroomGrades(
    req.user!,
    req.params.classroomId as string,
    { limit, offset },
  );

  return sendSuccess(res, result.rows, 200, {
    total: result.total,
    limit,
    offset,
    hasMore: offset + result.rows.length < result.total,
  });
});

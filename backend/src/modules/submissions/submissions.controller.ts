import type { Request, Response } from 'express';

import { asyncHandler } from '../../shared/utils/asyncHandler.util';
import { sendSuccess } from '../../shared/utils/response.util';
import * as submissionsService from './submissions.service';
import { getSubmissionReport } from './report.service';

export const requestUploadUrl = asyncHandler(async (req: Request, res: Response) => {
  const result = await submissionsService.requestSubmissionUploadUrl(
    req.user!,
    req.params.assignmentId as string,
    req.body,
  );

  return sendSuccess(res, result, 201);
});

export const confirmUpload = asyncHandler(async (req: Request, res: Response) => {
  const submission = await submissionsService.confirmSubmissionUpload(
    req.user!,
    req.params.assignmentId as string,
    req.params.submissionId as string,
  );

  return sendSuccess(res, submission);
});

export const detail = asyncHandler(async (req: Request, res: Response) => {
  const submission = await submissionsService.getSubmissionDetail(req.user!, req.params.id as string);
  return sendSuccess(res, submission);
});

export const list = asyncHandler(async (req: Request, res: Response) => {
  const limit = Number(req.query.limit);
  const offset = Number(req.query.offset);
  const result = await submissionsService.listAssignmentSubmissions(
    req.user!,
    req.params.assignmentId as string,
    {
      limit,
      offset,
      status: req.query.status as never,
    },
  );

  return sendSuccess(res, result.rows, 200, {
    total: result.total,
    limit,
    offset,
    hasMore: offset + result.rows.length < result.total,
  });
});

export const mySubmission = asyncHandler(async (req: Request, res: Response) => {
  const submission = await submissionsService.getMySubmission(
    req.user!,
    req.params.assignmentId as string,
  );
  return sendSuccess(res, submission);
});

export const videoUrl = asyncHandler(async (req: Request, res: Response) => {
  const result = await submissionsService.getSubmissionVideoUrl(
    req.user!,
    req.params.id as string,
  );
  return sendSuccess(res, result);
});

export const report = asyncHandler(async (req: Request, res: Response) => {
  const result = await getSubmissionReport(req.user!, req.params.id as string);
  return sendSuccess(res, result);
});

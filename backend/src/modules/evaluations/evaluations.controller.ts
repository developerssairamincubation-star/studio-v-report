import type { Request, Response } from 'express';

import { asyncHandler } from '../../shared/utils/asyncHandler.util';
import { sendSuccess } from '../../shared/utils/response.util';
import * as evaluationsService from './evaluations.service';

export const detail = asyncHandler(async (req: Request, res: Response) => {
  const result = await evaluationsService.getEvaluationForSubmission(
    req.user!,
    req.params.submissionId as string,
  );

  return sendSuccess(res, result);
});

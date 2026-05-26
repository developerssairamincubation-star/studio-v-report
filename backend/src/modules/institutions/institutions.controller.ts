import type { Request, Response } from 'express';

import { asyncHandler } from '../../shared/utils/asyncHandler.util';
import { sendSuccess } from '../../shared/utils/response.util';
import * as institutionsService from './institutions.service';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const result = await institutionsService.getInstitutions(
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
  const institution = await institutionsService.createInstitutionRecord(req.body, req.user!.id);
  return sendSuccess(res, institution, 201);
});

export const detail = asyncHandler(async (req: Request, res: Response) => {
  const institution = await institutionsService.getInstitution(req.params.id as string);
  return sendSuccess(res, institution);
});

export const metrics = asyncHandler(async (req: Request, res: Response) => {
  const result = await institutionsService.getInstitutionMetricsSummary(
    req.params.id as string,
    req.query as Record<string, string | undefined>,
  );
  return sendSuccess(res, result);
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const institution = await institutionsService.patchInstitution(
    req.params.id as string,
    req.body,
    req.user!.id,
  );
  return sendSuccess(res, institution);
});

export const deactivate = asyncHandler(async (req: Request, res: Response) => {
  const institution = await institutionsService.deactivateInstitution(
    req.params.id as string,
    req.user!.id,
  );
  return sendSuccess(res, institution);
});

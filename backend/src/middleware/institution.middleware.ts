import type { RequestHandler } from 'express';

import { ForbiddenError } from '../shared/errors';

export const tenantGuard: RequestHandler = (req, _res, next) => {
  if (!req.user || req.user.role === 'super_admin') {
    return next();
  }

  const paramInstitutionId = req.params.institutionId;

  if (paramInstitutionId && paramInstitutionId !== req.user.institutionId) {
    return next(new ForbiddenError('Cross-tenant access denied'));
  }

  return next();
};

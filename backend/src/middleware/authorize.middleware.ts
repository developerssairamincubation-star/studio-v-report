import type { RequestHandler } from 'express';

import { ForbiddenError } from '../shared/errors';
import type { UserRole } from '../shared/types/common.types';

export const authorize =
  (...allowedRoles: UserRole[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) {
      return next(new ForbiddenError('Not authenticated'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ForbiddenError(
          `This action requires one of the following roles: ${allowedRoles.join(', ')}`,
        ),
      );
    }

    return next();
  };

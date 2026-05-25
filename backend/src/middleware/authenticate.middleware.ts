import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';

import { config } from '../config/app.config';
import { UnauthorizedError } from '../shared/errors';
import type { AccessTokenPayload } from '../shared/types/common.types';

function toAuthenticatedUser(payload: AccessTokenPayload) {
  return {
    id: payload.sub,
    email: payload.email,
    role: payload.role,
    institutionId: payload.institutionId,
    jti: payload.jti,
  };
}

export const authenticate: RequestHandler = (req, _res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    return next(new UnauthorizedError('Missing or malformed Authorization header'));
  }

  const token = authHeader.slice(7);

  try {
    const payload = jwt.verify(token, config.JWT_ACCESS_SECRET) as AccessTokenPayload;
    req.user = toAuthenticatedUser(payload);
    return next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      return next(new UnauthorizedError('Access token expired'));
    }

    return next(new UnauthorizedError('Invalid access token'));
  }
};

export const authenticateOptional: RequestHandler = (req, _res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    return next();
  }

  try {
    const payload = jwt.verify(authHeader.slice(7), config.JWT_ACCESS_SECRET) as AccessTokenPayload;
    req.user = toAuthenticatedUser(payload);
  } catch {
    req.user = undefined;
  }

  return next();
};

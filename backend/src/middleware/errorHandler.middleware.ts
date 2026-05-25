import type { ErrorRequestHandler } from 'express';

import { logger } from '../config/logger';
import { AppError } from '../shared/errors';

type DatabaseError = Error & { code?: string; detail?: string };

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  const requestId = req.requestId ?? req.headers['x-request-id'];

  if (error instanceof AppError) {
    logger.warn({ err: error, requestId, path: req.path }, error.message);
    return res.status(error.statusCode).json({
      success: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
        requestId,
      },
    });
  }

  const dbError = error as DatabaseError;

  if (dbError.code === '23505') {
    logger.warn({ err: dbError, requestId }, 'Database unique constraint violation');
    return res.status(409).json({
      success: false,
      error: {
        code: 'CONFLICT',
        message: 'A record with these values already exists',
        ...(dbError.detail ? { details: dbError.detail } : {}),
        requestId,
      },
    });
  }

  if (dbError.code === '23503') {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_REFERENCE',
        message: 'Referenced resource does not exist',
        requestId,
      },
    });
  }

  if (dbError.code === '23514') {
    return res.status(422).json({
      success: false,
      error: {
        code: 'CHECK_CONSTRAINT_VIOLATION',
        message: dbError.message,
        requestId,
      },
    });
  }

  logger.error({ err: error, requestId, path: req.path }, 'Unhandled error');
  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred. Please try again.',
      requestId,
    },
  });
};

import type { RequestHandler } from 'express';
import type { ZodTypeAny } from 'zod';

import { ValidationError } from '../shared/errors';

interface SchemaBundle {
  body?: ZodTypeAny;
  params?: ZodTypeAny;
  query?: ZodTypeAny;
}

export function validate(schema: ZodTypeAny | SchemaBundle): RequestHandler {
  return (req, _res, next) => {
    const schemas: SchemaBundle = 'safeParse' in schema ? { body: schema } : schema;

    const issues = [];

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        issues.push(
          ...result.error.errors.map((error) => ({
            field: error.path.join('.'),
            message: error.message,
          })),
        );
      } else {
        req.body = result.data;
      }
    }

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        issues.push(
          ...result.error.errors.map((error) => ({
            field: error.path.join('.'),
            message: error.message,
          })),
        );
      } else {
        req.params = result.data;
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        issues.push(
          ...result.error.errors.map((error) => ({
            field: error.path.join('.'),
            message: error.message,
          })),
        );
      } else {
        req.query = result.data;
      }
    }

    if (issues.length > 0) {
      return next(new ValidationError('Validation failed', issues));
    }

    return next();
  };
}

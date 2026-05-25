import crypto from 'crypto';

import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import pinoHttp from 'pino-http';

import { config } from './config/app.config';
import { logger } from './config/logger';
import { errorHandler } from './middleware/errorHandler.middleware';
import { apiLimiter } from './middleware/rateLimit.middleware';
import { authRouter } from './modules/auth/auth.router';
import { assignmentsRouter } from './modules/assignments/assignments.router';
import { classroomsRouter } from './modules/classrooms/classrooms.router';
import { evaluationsRouter } from './modules/evaluations/evaluations.router';
import { gradesRouter } from './modules/grades/grades.router';
import { invitationsRouter } from './modules/invitations/invitations.router';
import { institutionsRouter } from './modules/institutions/institutions.router';
import { notificationsRouter } from './modules/notifications/notifications.router';
import { submissionsRouter } from './modules/submissions/submissions.router';
import { usersRouter } from './modules/users/users.router';

export function createApp() {
  const app = express();
  const allowedOrigins = config.CORS_ORIGIN.split(',').map((origin) => origin.trim());

  app.set('trust proxy', 1);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }

        return callback(new Error(`CORS: origin ${origin} not allowed`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
      exposedHeaders: ['X-Request-ID'],
      maxAge: 86_400,
    }),
  );

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameSrc: ["'none'"],
        },
      },
      hsts: {
        maxAge: 31_536_000,
        includeSubDomains: true,
        preload: true,
      },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      xFrameOptions: { action: 'deny' },
    }),
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  app.use((req, res, next) => {
    req.requestId = req.header('X-Request-ID') ?? `req_${crypto.randomUUID()}`;
    res.setHeader('X-Request-ID', req.requestId);
    next();
  });

  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const requestId = req.headers['x-request-id']?.toString() ?? `req_${crypto.randomUUID()}`;
        res.setHeader('X-Request-ID', requestId);
        return requestId;
      },
      customProps: (req) => ({
        requestId: req.id,
        userId: req.user?.id,
        institutionId: req.user?.institutionId,
      }),
    }),
  );

  app.use(apiLimiter);

  app.use(`${config.API_PREFIX}/auth`, authRouter);
  app.use(config.API_PREFIX, invitationsRouter);
  app.use(config.API_PREFIX, usersRouter);
  app.use(config.API_PREFIX, institutionsRouter);
  app.use(config.API_PREFIX, classroomsRouter);
  app.use(config.API_PREFIX, assignmentsRouter);
  app.use(config.API_PREFIX, submissionsRouter);
  app.use(config.API_PREFIX, evaluationsRouter);
  app.use(config.API_PREFIX, gradesRouter);
  app.use(config.API_PREFIX, notificationsRouter);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found',
      },
    });
  });

  app.use(errorHandler);

  return app;
}

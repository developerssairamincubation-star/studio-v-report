import pino from 'pino';

import { config } from './app.config';

export const logger = pino({
  level: config.LOG_LEVEL,
  ...(config.LOG_PRETTY
    ? { transport: { target: 'pino-pretty', options: { colorize: true } } }
    : {}),
  serializers: {
    err: pino.stdSerializers.err,
    req: pino.stdSerializers.req,
    res: pino.stdSerializers.res,
  },
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.body.password',
      'req.body.token',
      'req.body.refreshToken',
      'headers.authorization',
      'headers.cookie',
    ],
    censor: '[REDACTED]',
  },
});

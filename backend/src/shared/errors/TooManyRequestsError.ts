import { AppError } from './AppError';

export class TooManyRequestsError extends AppError {
  constructor(message = 'Rate limit exceeded. Please try again later.', details?: unknown) {
    super(message, 429, 'RATE_LIMIT_EXCEEDED', details);
  }
}

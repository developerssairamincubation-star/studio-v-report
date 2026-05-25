import axios from 'axios';

import type { ApiErrorEnvelope } from '../types/api.types';

export function extractErrorMessage(error: unknown) {
  if (axios.isAxiosError<ApiErrorEnvelope>(error)) {
    return error.response?.data?.error?.message ?? 'Something went wrong. Please try again.';
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'Something went wrong. Please try again.';
}

import axios from 'axios';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

import { toast } from '../stores/toast.store';
import type { ApiErrorEnvelope } from '../types/api.types';
import { extractErrorMessage } from './extractErrorMessage';

export function handleApiError<TFieldValues extends FieldValues>(
  error: unknown,
  setError?: UseFormSetError<TFieldValues>,
) {
  if (axios.isAxiosError<ApiErrorEnvelope>(error) && error.response?.data?.error?.details && setError) {
    error.response.data.error.details.forEach(({ field, path, message }) => {
      const formField = (field ?? path) as Path<TFieldValues> | undefined;
      if (formField) {
        setError(formField, { message });
      }
    });
    return;
  }

  toast.error(extractErrorMessage(error));
}

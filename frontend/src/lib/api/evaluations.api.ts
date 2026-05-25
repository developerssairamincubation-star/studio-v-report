import { apiClient } from './axios';
import type { ApiResponse } from '../types/api.types';
import type { Evaluation } from '../types/evaluation.types';
import type { Submission } from '../types/submission.types';

export const evaluationsApi = {
  getBySubmission: (submissionId: string) =>
    apiClient
      .get<ApiResponse<{ submission: Submission; evaluation: Evaluation }>>(
        `/submissions/${submissionId}/evaluation`,
      )
      .then((response) => response.data.data),
};

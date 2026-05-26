import { apiClient } from './axios';
import type { ApiResponse, PaginatedResponse } from '../types/api.types';
import type { Submission, SubmissionReport, UploadUrlResponse } from '../types/submission.types';

export const submissionsApi = {
  requestUploadUrl: (
    assignmentId: string,
    payload: { fileName: string; mimeType: string; fileSizeBytes: number },
  ) =>
    apiClient
      .post<ApiResponse<UploadUrlResponse>>(
        `/assignments/${assignmentId}/submissions/upload-url`,
        payload,
      )
      .then((response) => response.data.data),

  confirmUpload: (assignmentId: string, submissionId: string) =>
    apiClient
      .post<ApiResponse<Submission>>(
        `/assignments/${assignmentId}/submissions/${submissionId}/confirm`,
      )
      .then((response) => response.data.data),

  getMySubmission: (assignmentId: string) =>
    apiClient
      .get<ApiResponse<Submission | null>>(`/assignments/${assignmentId}/submissions/mine`)
      .then((response) => response.data.data),

  list: (
    assignmentId: string,
    params?: { limit?: number; offset?: number; status?: string },
  ) =>
    apiClient
      .get<PaginatedResponse<Submission>>(`/assignments/${assignmentId}/submissions`, {
        params,
      })
      .then((response) => response.data),

  getById: (submissionId: string) =>
    apiClient
      .get<ApiResponse<Submission>>(`/submissions/${submissionId}`)
      .then((response) => response.data.data),

  getVideoUrl: (submissionId: string) =>
    apiClient
      .get<ApiResponse<{ videoUrl: string; expiresIn: number }>>(`/submissions/${submissionId}/video-url`)
      .then((response) => response.data.data),

  getReport: (submissionId: string) =>
    apiClient
      .get<ApiResponse<SubmissionReport>>(`/submissions/${submissionId}/report`)
      .then((response) => response.data.data),

  uploadToS3: (
    uploadUrl: string,
    file: File,
    onProgress?: (percentage: number) => void,
  ) =>
    new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', uploadUrl);
      xhr.setRequestHeader('Content-Type', file.type);
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve();
          return;
        }

        reject(new Error(`S3 upload failed with status ${xhr.status}`));
      };
      xhr.onerror = () => reject(new Error('S3 upload network error'));
      xhr.send(file);
    }),
};

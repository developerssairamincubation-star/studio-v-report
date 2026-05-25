import { apiClient } from './axios';
import type { ApiResponse } from '../types/api.types';
import type {
  Assignment,
  AssignmentDetail,
  Attachment,
  CreateAssignmentPayload,
  DownloadUrlResult,
  RubricCriterion,
  UpdateAssignmentPayload,
  UploadUrlResult,
} from '../types/assignment.types';

export const assignmentsApi = {
  list: (classroomId: string) =>
    apiClient
      .get<ApiResponse<Assignment[]>>(`/classrooms/${classroomId}/assignments`)
      .then((response) => response.data.data),

  create: (classroomId: string, payload: CreateAssignmentPayload) =>
    apiClient
      .post<ApiResponse<Assignment>>(`/classrooms/${classroomId}/assignments`, payload)
      .then((response) => response.data.data),

  getById: (id: string) =>
    apiClient.get<ApiResponse<AssignmentDetail>>(`/assignments/${id}`).then((response) => response.data.data),

  update: (id: string, payload: UpdateAssignmentPayload) =>
    apiClient.patch<ApiResponse<Assignment>>(`/assignments/${id}`, payload).then((response) => response.data.data),

  updateStatus: (id: string, status: string) =>
    apiClient
      .patch<ApiResponse<Assignment>>(`/assignments/${id}/status`, { status })
      .then((response) => response.data.data),

  updateDeadline: (id: string, deadline: string) =>
    apiClient
      .patch<ApiResponse<Assignment>>(`/assignments/${id}/deadline`, { deadline })
      .then((response) => response.data.data),

  remove: (id: string) => apiClient.delete<ApiResponse<{ deleted: true }>>(`/assignments/${id}`),

  rubric: (id: string) =>
    apiClient.get<ApiResponse<RubricCriterion[]>>(`/assignments/${id}/rubric`).then((response) => response.data.data),

  addCriterion: (
    id: string,
    payload: { name: string; description?: string | null; weightPercentage: number; sortOrder: number },
  ) =>
    apiClient
      .post<ApiResponse<RubricCriterion>>(`/assignments/${id}/rubric`, payload)
      .then((response) => response.data.data),

  updateCriterion: (
    id: string,
    criterionId: string,
    payload: Partial<{ name: string; description: string | null; weightPercentage: number; sortOrder: number }>,
  ) =>
    apiClient
      .patch<ApiResponse<RubricCriterion>>(`/assignments/${id}/rubric/${criterionId}`, payload)
      .then((response) => response.data.data),

  deleteCriterion: (id: string, criterionId: string) =>
    apiClient.delete<ApiResponse<{ deleted: true }>>(`/assignments/${id}/rubric/${criterionId}`),

  replaceRubric: (
    id: string,
    rubricCriteria: Array<{
      name: string;
      description?: string | null;
      weightPercentage: number;
      sortOrder: number;
    }>,
  ) =>
    apiClient
      .put<ApiResponse<RubricCriterion[]>>(`/assignments/${id}/rubric`, { rubricCriteria })
      .then((response) => response.data.data),

  attachments: (id: string) =>
    apiClient
      .get<ApiResponse<Attachment[]>>(`/assignments/${id}/attachments`)
      .then((response) => response.data.data),

  createUploadUrl: (
    id: string,
    payload: { fileName: string; mimeType?: string | null; fileSizeBytes?: number | null },
  ) =>
    apiClient
      .post<ApiResponse<UploadUrlResult>>(`/assignments/${id}/attachments/upload-url`, payload)
      .then((response) => response.data.data),

  confirmUpload: (
    id: string,
    attachmentId: string,
    payload: {
      fileName: string;
      storageKey: string;
      mimeType?: string | null;
      fileSizeBytes?: number | null;
    },
  ) =>
    apiClient
      .post<ApiResponse<Attachment>>(`/assignments/${id}/attachments/${attachmentId}/confirm`, payload)
      .then((response) => response.data.data),

  createDownloadUrl: (id: string, attachmentId: string) =>
    apiClient
      .get<ApiResponse<DownloadUrlResult>>(`/assignments/${id}/attachments/${attachmentId}/download-url`)
      .then((response) => response.data.data),

  removeAttachment: (id: string, attachmentId: string) =>
    apiClient.delete<ApiResponse<{ deleted: true }>>(`/assignments/${id}/attachments/${attachmentId}`),
};

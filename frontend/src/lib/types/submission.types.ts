export type SubmissionStatus =
  | 'pending'
  | 'queued'
  | 'transcribing'
  | 'analyzing'
  | 'scoring'
  | 'evaluated'
  | 'graded'
  | 'failed';

export interface Submission {
  id: string;
  assignmentId: string;
  studentId: string;
  s3Key: string;
  fileSizeBytes: number | null;
  durationSeconds: number | null;
  mimeType: string | null;
  status: SubmissionStatus;
  errorMessage: string | null;
  retryCount: number;
  submittedAt: string;
  evaluatedAt: string | null;
  gradedAt: string | null;
  createdAt: string;
  updatedAt: string;
  studentName?: string;
  studentEmail?: string;
  finalMarks?: string | number | null;
}

export interface UploadUrlResponse {
  submissionId: string;
  uploadUrl: string;
  s3Key: string;
  expiresIn: number;
}

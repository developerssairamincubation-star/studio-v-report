export type AssignmentStatus = 'draft' | 'published' | 'closed' | 'archived';

export interface RubricCriterion {
  id: string;
  assignmentId: string;
  name: string;
  description: string | null;
  weightPercentage: number | string;
  sortOrder: number;
  createdAt: string;
}

export interface Attachment {
  id: string;
  assignmentId: string;
  fileName: string;
  storageKey: string;
  fileSizeBytes: number | string | null;
  mimeType: string | null;
  uploadedBy: string;
  createdAt: string;
}

export interface Assignment {
  id: string;
  classroomId: string;
  createdBy: string;
  updatedBy: string | null;
  title: string;
  description: string;
  totalMarks: number;
  status: AssignmentStatus;
  deadline: string;
  originalDeadline: string | null;
  allowResubmission: boolean;
  weightContentRelevance: number | string;
  weightFactualAccuracy: number | string;
  weightVisualRelevance: number | string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  creatorName: string;
}

export interface AssignmentDetail extends Assignment {
  weights: {
    contentRelevance: number;
    factualAccuracy: number;
    visualRelevance: number;
  };
  rubricCriteria: RubricCriterion[];
  attachments: Attachment[];
  geminiRubricJson: string;
  submissionStats?: {
    total: number;
    submitted: number;
    evaluated: number;
    pending: number;
    notSubmitted: number;
  };
}

export interface CreateAssignmentPayload {
  title: string;
  description: string;
  totalMarks: number;
  deadline: string;
  allowResubmission: boolean;
  weightContentRelevance: number;
  weightFactualAccuracy: number;
  weightVisualRelevance: number;
  rubricCriteria: Array<{
    name: string;
    description?: string | null;
    weightPercentage: number;
    sortOrder: number;
  }>;
}

export interface UpdateAssignmentPayload {
  title?: string;
  description?: string;
  totalMarks?: number;
  allowResubmission?: boolean;
  weightContentRelevance?: number;
  weightFactualAccuracy?: number;
  weightVisualRelevance?: number;
}

export interface UploadUrlResult {
  attachmentId: string;
  uploadUrl: string;
  storageKey: string;
  expiresIn: number;
  fileSizeBytes: number | null;
}

export interface DownloadUrlResult {
  id: string;
  fileName: string;
  downloadUrl: string;
  expiresIn: number;
}

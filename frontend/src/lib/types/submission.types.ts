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

export interface SubmissionReportScreenshot {
  frameNumber: number;
  capturedAtSeconds: number | null;
  url: string;
}

export interface SubmissionReportCriterionScore {
  criterionId: string;
  name: string;
  weight: number;
  score: number;
  feedback: string;
}

export interface SubmissionReport {
  submission: {
    id: string;
    status: SubmissionStatus;
    submittedAt: string;
    evaluatedAt: string | null;
    gradedAt: string | null;
    durationSeconds: number | null;
    studentId: string;
    studentName: string | null;
    studentEmail: string | null;
  };
  assignment: {
    id: string;
    title: string;
    description: string;
    totalMarks: number;
    deadline: string;
    weights: { contentRelevance: number; factualAccuracy: number; visualRelevance: number };
  };
  classroom: {
    id: string;
    name: string;
    subjectCode: string | null;
    academicYear: string | null;
  } | null;
  institution: {
    id: string;
    name: string;
    currentAcademicYear: string | null;
  } | null;
  rubricCriteria: Array<{
    id: string;
    name: string;
    description: string | null;
    weightPercentage: number;
  }>;
  evaluation: {
    transcript: string | null;
    contentRelevanceScore: number;
    factualAccuracyScore: number;
    visualRelevanceScore: number;
    compositeScore: number;
    aiMarks: number;
    rubricBreakdown: SubmissionReportCriterionScore[];
    aiFeedback: string | null;
    modelUsed: string | null;
    evaluatedAt: string;
  } | null;
  grade: {
    finalMarks: number;
    teacherNotes: string | null;
    overrideReason: string | null;
    isAiApproved: boolean;
    teacherName: string | null;
    gradedAt: string;
  } | null;
  screenshots: SubmissionReportScreenshot[];
}

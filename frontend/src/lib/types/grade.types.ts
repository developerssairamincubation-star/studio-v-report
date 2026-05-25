export interface Grade {
  id: string;
  submissionId: string;
  teacherId: string;
  finalMarks: string;
  teacherNotes: string | null;
  overrideReason: string | null;
  isAiApproved: boolean;
  exportForTraining: boolean;
  gradedAt: string;
  createdAt: string;
  updatedAt: string;
  teacherName?: string;
}

export interface ClassroomGradeRow {
  submissionId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  assignmentId: string;
  assignmentTitle: string;
  totalMarks: string;
  finalMarks: string | null;
  isAiApproved: boolean | null;
  gradedAt: string | null;
  aiScore: string | null;
}

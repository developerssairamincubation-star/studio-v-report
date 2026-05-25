export interface CriterionScore {
  criterionId: string;
  name: string;
  weight: number;
  score: number;
  feedback: string;
}

export interface Evaluation {
  id: string;
  submissionId: string;
  transcript: string | null;
  contentRelevanceScore: string;
  factualAccuracyScore: string;
  visualRelevanceScore: string;
  compositeScore: string;
  finalMarks: string;
  rubricBreakdown: CriterionScore[];
  aiFeedback: string | null;
  modelUsed: string | null;
  evaluatedAt: string;
  createdAt: string;
}

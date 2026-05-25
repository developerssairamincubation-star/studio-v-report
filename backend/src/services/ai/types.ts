import type { AssignmentRecord } from '../../modules/assignments/assignments.repository';

export interface TranscriptionResult {
  text: string;
  language?: string;
  confidence?: number;
}

export interface VisualAnalysisResult {
  relevanceScore: number;
  description: string;
}

export interface CriterionScore {
  criterionId: string;
  score: number;
  feedback: string;
}

export interface RubricEvaluationResult {
  criteriaScores: CriterionScore[];
  overallContentScore: number;
  overallFeedback: string;
}

export interface FactCheckResult {
  accuracyScore: number;
  flaggedClaims: Array<{ claim: string; verdict: string }>;
}

export interface RubricCriterionInput {
  id: string;
  name: string;
  description: string | null;
  weightPercentage: string | number;
  sortOrder: number;
}

export interface AIEvaluationProvider {
  readonly providerName: string;
  transcribe(videoPath: string): Promise<TranscriptionResult>;
  analyzeFrames(videoPath: string, assignmentDescription: string): Promise<VisualAnalysisResult>;
  evaluateRubric(
    transcript: string,
    assignment: AssignmentRecord,
    criteria: RubricCriterionInput[],
  ): Promise<RubricEvaluationResult>;
  factCheck(transcript: string, assignmentDescription: string): Promise<FactCheckResult>;
}

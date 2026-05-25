import type { PoolClient } from 'pg';

import { pool } from '../../db/pool';

type Queryable = PoolClient | typeof pool;

function db(client?: Queryable) {
  return client ?? pool;
}

export interface CriterionScoreRecord {
  criterionId: string;
  name: string;
  weight: number;
  score: number;
  feedback: string;
}

export interface EvaluationRecord {
  id: string;
  submissionId: string;
  transcript: string | null;
  contentRelevanceScore: string;
  factualAccuracyScore: string;
  visualRelevanceScore: string;
  compositeScore: string;
  finalMarks: string;
  rubricBreakdown: CriterionScoreRecord[];
  aiFeedback: string | null;
  modelUsed: string | null;
  evaluatedAt: Date;
  createdAt: Date;
}

function normalizeRubricBreakdown(value: unknown): CriterionScoreRecord[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((item) => {
    const record = item as Record<string, unknown>;
    return {
      criterionId: String(record.criterionId ?? record.criterion_id ?? ''),
      name: String(record.name ?? 'Unknown'),
      weight: Number(record.weight ?? 0),
      score: Number(record.score ?? 0),
      feedback: String(record.feedback ?? ''),
    };
  });
}

function mapEvaluation(row: EvaluationRecord | null): EvaluationRecord | null {
  if (!row) {
    return null;
  }

  return {
    ...row,
    rubricBreakdown: normalizeRubricBreakdown(row.rubricBreakdown),
  };
}

export async function insertEvaluationResult(
  params: {
    submissionId: string;
    transcript: string;
    contentRelevanceScore: number;
    factualAccuracyScore: number;
    visualRelevanceScore: number;
    compositeScore: number;
    finalMarks: number;
    rubricBreakdown: CriterionScoreRecord[];
    aiFeedback: string;
    modelUsed: string;
  },
  client?: Queryable,
) {
  const result = await db(client).query<EvaluationRecord>(
    `INSERT INTO evaluation_results (
       submission_id,
       transcript,
       content_relevance_score,
       factual_accuracy_score,
       visual_relevance_score,
       composite_score,
       final_marks,
       rubric_breakdown,
       ai_feedback,
       model_used
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     ON CONFLICT (submission_id)
     DO UPDATE SET
       transcript = EXCLUDED.transcript,
       content_relevance_score = EXCLUDED.content_relevance_score,
       factual_accuracy_score = EXCLUDED.factual_accuracy_score,
       visual_relevance_score = EXCLUDED.visual_relevance_score,
       composite_score = EXCLUDED.composite_score,
       final_marks = EXCLUDED.final_marks,
       rubric_breakdown = EXCLUDED.rubric_breakdown,
       ai_feedback = EXCLUDED.ai_feedback,
       model_used = EXCLUDED.model_used,
       evaluated_at = NOW()
     RETURNING
       id,
       submission_id AS "submissionId",
       transcript,
       content_relevance_score AS "contentRelevanceScore",
       factual_accuracy_score AS "factualAccuracyScore",
       visual_relevance_score AS "visualRelevanceScore",
       composite_score AS "compositeScore",
       final_marks AS "finalMarks",
       rubric_breakdown AS "rubricBreakdown",
       ai_feedback AS "aiFeedback",
       model_used AS "modelUsed",
       evaluated_at AS "evaluatedAt",
       created_at AS "createdAt"`,
    [
      params.submissionId,
      params.transcript,
      params.contentRelevanceScore,
      params.factualAccuracyScore,
      params.visualRelevanceScore,
      params.compositeScore,
      params.finalMarks,
      JSON.stringify(params.rubricBreakdown),
      params.aiFeedback,
      params.modelUsed,
    ],
  );

  return mapEvaluation(result.rows[0])!;
}

export async function findEvaluationBySubmission(submissionId: string, client?: Queryable) {
  const result = await db(client).query<EvaluationRecord>(
    `SELECT
       id,
       submission_id AS "submissionId",
       transcript,
       content_relevance_score AS "contentRelevanceScore",
       factual_accuracy_score AS "factualAccuracyScore",
       visual_relevance_score AS "visualRelevanceScore",
       composite_score AS "compositeScore",
       final_marks AS "finalMarks",
       rubric_breakdown AS "rubricBreakdown",
       ai_feedback AS "aiFeedback",
       model_used AS "modelUsed",
       evaluated_at AS "evaluatedAt",
       created_at AS "createdAt"
     FROM evaluation_results
     WHERE submission_id = $1`,
    [submissionId],
  );

  return mapEvaluation(result.rows[0] ?? null);
}

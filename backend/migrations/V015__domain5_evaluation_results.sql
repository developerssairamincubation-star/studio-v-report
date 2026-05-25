CREATE TABLE evaluation_results (
  id                        UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id             UUID        NOT NULL UNIQUE REFERENCES submissions(id) ON DELETE CASCADE,
  transcript                TEXT,
  content_relevance_score   DECIMAL(5,2),
  factual_accuracy_score    DECIMAL(5,2),
  visual_relevance_score    DECIMAL(5,2),
  composite_score           DECIMAL(5,2),
  final_marks               DECIMAL(8,2),
  rubric_breakdown          JSONB       NOT NULL DEFAULT '[]'::jsonb,
  ai_feedback               TEXT,
  model_used                TEXT,
  evaluated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

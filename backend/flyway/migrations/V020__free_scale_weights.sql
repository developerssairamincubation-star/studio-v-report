-- =============================================================================
-- Project   : VideoEval — AI-Powered Student Video Evaluation Platform
-- Migration : V020__free_scale_weights.sql
-- Purpose   : Remove fixed-sum constraints from AI weights and rubric weights.
--             Both sets of weights are now free-scale; the evaluation worker
--             normalises them proportionally before computing scores.
-- Run order : 20
-- Depends on: V009, V010
-- =============================================================================
--
-- WHAT THIS FILE DOES:
--   1. Drops the CHECK constraint that required the three AI scoring weights
--      (weight_content_relevance + weight_factual_accuracy + weight_visual_relevance)
--      to sum to exactly 100.00 on the assignments table.
--
--   2. Drops the deferred constraint trigger that required all rubric_criteria
--      weight_percentage values for an assignment to sum to exactly 100.00.
--
--   After this migration:
--   - Teachers can set each AI weight independently (e.g. Content=80, Factual=70,
--     Visual=60 means 38/33/29 % proportional split).
--   - Rubric criteria weights are also proportional — a criterion with weight 4
--     in a set totalling 10 contributes 40 % to the content score.
--   - The evaluation worker normalises both weight sets before scoring.
-- =============================================================================

-- 1. Remove the three-weights-must-sum-to-100 CHECK from assignments
ALTER TABLE assignments DROP CONSTRAINT IF EXISTS chk_assignment_weights_sum;

-- 2. Drop the deferred rubric weight validation trigger from rubric_criteria
--    (the underlying function fn_validate_rubric_weights is kept in case it is
--     useful for future reference or custom tooling; it is simply de-attached).
DROP TRIGGER IF EXISTS trg_rubric_weight_validation ON rubric_criteria;

COMMENT ON COLUMN assignments.weight_content_relevance IS
    'Relative weight for content relevance — proportionally normalised with the '
    'other two weights before scoring. Default 50. No longer required to sum to 100.';

COMMENT ON COLUMN assignments.weight_factual_accuracy IS
    'Relative weight for factual accuracy — proportionally normalised. Default 30.';

COMMENT ON COLUMN assignments.weight_visual_relevance IS
    'Relative weight for visual relevance — proportionally normalised. Default 20.';

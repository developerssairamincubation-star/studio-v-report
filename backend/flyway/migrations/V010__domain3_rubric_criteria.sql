-- =============================================================================
-- Project   : VideoEval — AI-Powered Student Video Evaluation Platform
-- Migration : V010__domain3_rubric_criteria.sql
-- Domain    : 3 — Assignments
-- Purpose   : Create the rubric_criteria table (per-criterion scoring breakdown)
-- Run order : 10 of 13
-- Depends on: V009__domain3_assignments.sql
-- =============================================================================
--
-- WHAT THIS FILE DOES:
--   Creates the rubric_criteria table. Each assignment can have N evaluation
--   criteria that break down how the AI should score the video. The criteria
--   are serialised to JSON and sent to Gemini as part of the relevance-check
--   prompt so the AI understands exactly what to look for.
--
-- EXAMPLE RUBRIC (for a "Climate Change" assignment):
--   ┌─────────────────────────────────────┬──────────┬───────────────────────────────────────┐
--   │ Criterion Name                      │ Weight % │ Description                           │
--   ├─────────────────────────────────────┼──────────┼───────────────────────────────────────┤
--   │ Causes of Climate Change            │   40.00  │ Student must explain greenhouse gases │
--   │                                     │          │ and the role of human activity        │
--   │ Impacts on Ecosystems               │   35.00  │ Should cover sea level rise, species  │
--   │                                     │          │ extinction, and coral bleaching        │
--   │ Solutions and Mitigation            │   25.00  │ Must discuss renewable energy,        │
--   │                                     │          │ carbon capture, and policy changes    │
--   └─────────────────────────────────────┴──────────┴───────────────────────────────────────┘
--   Total weight: 100.00 ✔
--
-- WEIGHT VALIDATION:
--   A regular CHECK constraint cannot aggregate across rows, so we use a
--   CONSTRAINT TRIGGER (fn_validate_rubric_weights, defined in V002).
--   The trigger is DEFERRABLE INITIALLY DEFERRED, which means:
--     • Within a single transaction that inserts multiple criteria, the
--       weight check fires at COMMIT time, not after each INSERT.
--     • This allows bulk-inserting a complete rubric in one transaction
--       even if intermediate states temporarily exceed 100.
--
-- GEMINI INTEGRATION:
--   When an assignment is published, the API serialises all rubric_criteria
--   rows to a JSON array and includes it in the Gemini prompt:
--
--   rubric = [
--     {"name": "Causes of Climate Change", "weight": 40, "description": "..."},
--     {"name": "Impacts on Ecosystems",    "weight": 35, "description": "..."},
--     {"name": "Solutions and Mitigation", "weight": 25, "description": "..."}
--   ]
--
--   Gemini returns per-criterion scores which are stored in
--   evaluation_results.criteria_scores (JSONB). This allows the report to
--   break down exactly why the student lost marks on each criterion.
-- =============================================================================


-- ---------------------------------------------------------------------------
-- TABLE: rubric_criteria
-- ---------------------------------------------------------------------------
CREATE TABLE rubric_criteria (

    -- Primary key
    id                  UUID            PRIMARY KEY DEFAULT gen_random_uuid(),

    -- The assignment this criterion belongs to.
    -- CASCADE DELETE: if an assignment is deleted, all its rubric rows are removed.
    assignment_id       UUID            NOT NULL
                        REFERENCES assignments(id) ON DELETE CASCADE,

    -- Short, student-facing name of the criterion.
    -- This appears in the student's grade report so it should be clear and concise.
    -- Examples: "Content Coverage", "Scientific Accuracy", "Presentation Clarity"
    name                VARCHAR(255)    NOT NULL,

    -- Detailed description of what this criterion measures.
    -- INCLUDED IN THE GEMINI PROMPT — write this as if you are instructing the AI.
    -- The more specific this description, the more accurate the AI evaluation.
    -- Example: "The student must correctly identify at least 3 greenhouse gases
    --           and explain how each contributes to global warming."
    description         TEXT,

    -- Percentage contribution of this criterion to the overall content relevance score.
    -- Must be > 0 and ≤ 100. The SUM of all criteria per assignment must equal 100.
    -- Validated by trg_rubric_weight_validation (constraint trigger, deferred).
    weight_percentage   DECIMAL(5, 2)   NOT NULL
                        CHECK (weight_percentage > 0 AND weight_percentage <= 100),

    -- Display order in the UI and in the Gemini prompt.
    -- Lower numbers appear first. The API orders by sort_order ASC when serialising.
    -- Default 0: if all criteria share sort_order = 0, they appear in insertion order.
    sort_order          INT             NOT NULL DEFAULT 0,

    -- When this criterion was created (no updated_at — criteria are typically
    -- deleted and re-created rather than edited in-place; sort_order changes
    -- do not need an audit trail at this granularity)
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);


-- ---------------------------------------------------------------------------
-- CONSTRAINT TRIGGER: validate weight_percentage sum per assignment
-- ---------------------------------------------------------------------------
-- DEFERRABLE INITIALLY DEFERRED allows a complete rubric to be inserted in
-- a single transaction. The weight check fires at the end of the transaction
-- (COMMIT), not after each individual row INSERT.
--
-- Without DEFERRABLE: inserting 3 criteria of 33.33% each would fail on the
-- third insert because 33.33 + 33.33 + 33.33 = 99.99 ≠ 100. With DEFERRED,
-- PostgreSQL only checks after the full batch is committed.
CREATE CONSTRAINT TRIGGER trg_rubric_weight_validation
    AFTER INSERT OR UPDATE ON rubric_criteria
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validate_rubric_weights();


-- ---------------------------------------------------------------------------
-- TABLE & COLUMN COMMENTS
-- ---------------------------------------------------------------------------
COMMENT ON TABLE rubric_criteria IS
    'Per-criterion rubric for an assignment. Serialised to JSON and passed to '
    'Gemini relevance check prompt. Total weight_percentage per assignment must '
    'equal 100 (enforced by trg_rubric_weight_validation constraint trigger). '
    'Per-criterion AI scores are returned in evaluation_results.criteria_scores (JSONB).';

COMMENT ON COLUMN rubric_criteria.description IS
    'INCLUDED IN GEMINI PROMPT. Write as an instruction to the AI: '
    '"The student must explain X, demonstrate Y, and reference Z." '
    'The more specific this is, the more accurate the evaluation.';

COMMENT ON COLUMN rubric_criteria.weight_percentage IS
    'Percentage contribution to content relevance score. Must be > 0. '
    'SUM per assignment must equal 100.00 (deferred constraint trigger).';

COMMENT ON COLUMN rubric_criteria.sort_order IS
    'Display/prompt order. Lower = appears first. '
    'API orders: SELECT ... ORDER BY sort_order ASC, created_at ASC.';

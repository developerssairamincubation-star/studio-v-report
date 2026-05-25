-- =============================================================================
-- Project   : VideoEval — AI-Powered Student Video Evaluation Platform
-- Migration : V002__shared_functions.sql
-- Purpose   : PL/pgSQL utility functions used by triggers across Domains 1–3
-- Run order : 2 of 13  (must come before any table that uses these functions)
-- Depends on: V001__extensions.sql
-- =============================================================================
--
-- WHAT THIS FILE DOES:
--   Defines all reusable PL/pgSQL trigger functions needed by the tables in
--   Domains 1, 2, and 3. Keeping functions here (before the tables) means:
--     • each table migration is self-contained — it can attach its triggers
--       immediately after CREATE TABLE without needing to re-define functions
--     • functions can be shared across multiple tables without duplication
--     • CREATE OR REPLACE makes this file safe to re-run (idempotent)
--
-- FUNCTIONS DEFINED HERE:
--   1. fn_set_updated_at              → auto-maintain updated_at on every row
--   2. fn_validate_rubric_weights     → rubric criteria must sum to 100 per assignment
--   3. fn_capture_original_deadline   → snapshot deadline on first publish
--   4. fn_set_assignment_published_at → stamp published_at when status → published
--   5. fn_validate_classroom_status_transition → block illegal status reversals
-- =============================================================================


-- ---------------------------------------------------------------------------
-- FUNCTION 1: fn_set_updated_at
-- ---------------------------------------------------------------------------
-- PURPOSE:
--   Automatically sets the updated_at column to the current timestamp whenever
--   a row is updated. This is attached as a BEFORE UPDATE trigger on every
--   table that has an updated_at column.
--
-- WHY AT DB LEVEL (not application level):
--   • Protects against application bugs that forget to set updated_at
--   • Ensures accuracy even when rows are updated via psql, migrations,
--     admin scripts, or background jobs that bypass the ORM
--   • Zero application code required — the DB is the source of truth
--
-- USAGE:
--   Attach with: BEFORE UPDATE ON <table> FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    -- Overwrite whatever the caller put in NEW.updated_at with the real NOW()
    -- This intentionally ignores application-supplied values to prevent drift
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION fn_set_updated_at IS
    'Trigger function: auto-sets updated_at = NOW() on every UPDATE. '
    'Attached to all tables with an updated_at column.';


-- ---------------------------------------------------------------------------
-- FUNCTION 2: fn_validate_rubric_weights
-- ---------------------------------------------------------------------------
-- PURPOSE:
--   Ensures that the sum of weight_percentage for all rubric_criteria rows
--   belonging to a single assignment never exceeds 100.00.
--
-- WHY A CONSTRAINT TRIGGER (not a CHECK constraint):
--   A regular CHECK constraint can only inspect a single row. Summing weights
--   across multiple rows for the same assignment_id requires a query, which
--   is only possible inside a trigger function.
--
-- HOW IT WORKS:
--   This function runs as an AFTER constraint trigger, so by the time it fires
--   the table already reflects the new committed row state for this statement.
--   That means we should validate the summed table state directly rather than
--   manually adding/subtracting NEW/OLD again.
--   If total > 100.01 (small epsilon for floating-point tolerance) → RAISE EXCEPTION
--
-- NOTE: The trigger is DEFERRABLE INITIALLY DEFERRED so that bulk inserts
--   of an entire rubric within a single transaction succeed even if intermediate
--   states temporarily exceed 100 (the check fires at COMMIT, not per-row).
--
-- USAGE:
--   Attach with: AFTER INSERT OR UPDATE ON rubric_criteria DEFERRABLE INITIALLY DEFERRED
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validate_rubric_weights()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_total_weight DECIMAL(6, 2);
BEGIN
    -- Sum the weights for this assignment as they exist AFTER the triggering
    -- statement. Because this trigger runs AFTER INSERT/UPDATE and is deferred,
    -- NEW is already included in the table snapshot and should not be added again.
    SELECT COALESCE(SUM(weight_percentage), 0.00)
    INTO   v_total_weight
    FROM   rubric_criteria
    WHERE  assignment_id = NEW.assignment_id;

    -- Allow up to 100.01 to absorb floating-point rounding errors (e.g. 33.33 * 3)
    IF v_total_weight > 100.01 THEN
        RAISE EXCEPTION
            'Rubric criteria weights for assignment % sum to %.  '
            'Total must not exceed 100.00.',
            NEW.assignment_id, v_total_weight;
    END IF;

    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION fn_validate_rubric_weights IS
    'Constraint trigger function: validates that the sum of weight_percentage '
    'for all rubric_criteria of a single assignment does not exceed 100.00.';


-- ---------------------------------------------------------------------------
-- FUNCTION 3: fn_capture_original_deadline
-- ---------------------------------------------------------------------------
-- PURPOSE:
--   Takes an immutable snapshot of the deadline the very first time an
--   assignment is published (status transitions draft → published).
--   original_deadline is never changed after it is set.
--
-- WHY THIS MATTERS:
--   Teachers are allowed to extend the deadline for the whole class by
--   updating assignments.deadline. The UI shows "Extended from [original]
--   to [current]" using original_deadline vs deadline. If we did not snapshot
--   it at publish time, we would lose the original value on the first extension.
--
-- LOGIC:
--   Only fires when ALL three conditions are true:
--     1. New status is 'published'
--     2. Old status was 'draft'  (first-time publish only)
--     3. original_deadline is still NULL  (never been set before)
--
-- USAGE:
--   Attach with: BEFORE UPDATE ON assignments FOR EACH ROW
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_capture_original_deadline()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF  NEW.status           = 'published'
    AND OLD.status           = 'draft'
    AND NEW.original_deadline IS NULL
    THEN
        -- Snapshot the deadline at the moment of first publish
        NEW.original_deadline := NEW.deadline;
    END IF;

    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION fn_capture_original_deadline IS
    'Trigger function: snapshots assignments.deadline into original_deadline '
    'when an assignment is first published (draft → published). '
    'original_deadline is immutable after being set.';


-- ---------------------------------------------------------------------------
-- FUNCTION 4: fn_set_assignment_published_at
-- ---------------------------------------------------------------------------
-- PURPOSE:
--   Stamps the published_at timestamp the first time an assignment transitions
--   to the 'published' status. Like original_deadline, this is a one-time stamp
--   — it is not reset if the assignment is unpublished and re-published.
--
-- WHY SEPARATE FROM fn_capture_original_deadline:
--   Single Responsibility Principle. Each trigger function does one thing.
--   published_at records WHEN it was published; original_deadline records
--   WHAT the deadline was. They are logically independent.
--
-- USAGE:
--   Attach with: BEFORE UPDATE OF status ON assignments FOR EACH ROW
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_set_assignment_published_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    -- Only set published_at if:
    --   • We are transitioning INTO published (not already published)
    --   • published_at has not been set before (preserves the original stamp)
    IF  NEW.status      = 'published'
    AND OLD.status     != 'published'
    AND NEW.published_at IS NULL
    THEN
        NEW.published_at := NOW();
    END IF;

    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION fn_set_assignment_published_at IS
    'Trigger function: auto-sets assignments.published_at the first time an '
    'assignment transitions to published status. One-time write; never overwritten.';


-- ---------------------------------------------------------------------------
-- FUNCTION 5: fn_validate_classroom_status_transition
-- ---------------------------------------------------------------------------
-- PURPOSE:
--   Enforces the one-way classroom lifecycle at the database level:
--
--     active ──► archived ──► deleted
--       │                        ▲
--       └────────────────────────┘  (direct delete also allowed)
--
--   Illegal transitions that are blocked:
--     • archived → active   (cannot reactivate an archived classroom)
--     • deleted  → anything (deleted is a terminal state)
--
--   Side effect:
--     When status transitions TO 'archived', automatically stamps archived_at
--     so the application does not need to supply it.
--
-- WHY AT DB LEVEL:
--   State machine integrity is a business rule that should not rely solely on
--   application code. Even direct SQL updates, admin scripts, or future
--   services will be blocked from creating illegal state transitions.
--
-- USAGE:
--   Attach with: BEFORE UPDATE OF status ON classrooms FOR EACH ROW
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validate_classroom_status_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    -- Terminal state: once deleted, no further status changes are permitted
    IF OLD.status = 'deleted' THEN
        RAISE EXCEPTION
            'Classroom % is in a terminal deleted state and cannot be modified.',
            OLD.id;
    END IF;

    -- One-way rule: archived classrooms cannot be reactivated in v1
    IF OLD.status = 'archived' AND NEW.status = 'active' THEN
        RAISE EXCEPTION
            'Classroom % cannot be reactivated — archive is a one-way operation. '
            'Create a new classroom for the next term.',
            OLD.id;
    END IF;

    -- Side effect: auto-stamp archived_at when entering archived state
    IF NEW.status = 'archived' AND OLD.status != 'archived' THEN
        NEW.archived_at := NOW();
    END IF;

    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION fn_validate_classroom_status_transition IS
    'Trigger function: enforces the classroom status state machine. '
    'Blocks illegal reversals (archived→active, any change from deleted). '
    'Auto-sets archived_at when classroom transitions to archived.';

-- =============================================================================
-- Project   : VideoEval — AI-Powered Student Video Evaluation Platform
-- Migration : V019__allow_classroom_reactivation.sql
-- Purpose   : Update classroom status transition rule to allow archived → active
-- Run order : 19
-- Depends on: V002__shared_functions.sql, V006__domain2_classrooms.sql
-- =============================================================================
--
-- WHAT THIS FILE DOES:
--   Replaces fn_validate_classroom_status_transition so that coordinators can
--   reactivate (unarchive) a classroom by transitioning archived → active.
--   Also clears archived_at when the classroom is restored to active.
--
-- UPDATED LIFECYCLE:
--   active ──► archived ──► deleted
--     │            │            ▲
--     │            └── active ──┘  (reactivation now allowed)
--     └────────────────────────┘  (direct delete from active still allowed)
-- =============================================================================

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

    -- Side effect: auto-stamp archived_at when entering archived state
    IF NEW.status = 'archived' AND OLD.status != 'archived' THEN
        NEW.archived_at := NOW();
    END IF;

    -- Side effect: clear archived_at when reverting to active
    IF NEW.status = 'active' AND OLD.status = 'archived' THEN
        NEW.archived_at := NULL;
    END IF;

    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION fn_validate_classroom_status_transition IS
    'Trigger function: enforces the classroom status state machine. '
    'Blocks changes from deleted (terminal). '
    'Auto-sets archived_at when classroom transitions to archived. '
    'Clears archived_at when classroom is reactivated from archived. '
    'V019: removed the archived→active block to allow coordinator reactivation.';

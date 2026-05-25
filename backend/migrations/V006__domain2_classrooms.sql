-- =============================================================================
-- Project   : VideoEval — AI-Powered Student Video Evaluation Platform
-- Migration : V006__domain2_classrooms.sql
-- Domain    : 2 — Classrooms & Enrollment
-- Purpose   : Create the classrooms table (Google-Classroom-style model)
-- Run order : 6 of 13
-- Depends on: V004__domain1_users.sql
-- =============================================================================
--
-- WHAT THIS FILE DOES:
--   Creates the classrooms table. A classroom is the organisational unit that
--   connects teachers, students, and assignments together.
--
-- CLASSROOM MODEL (Google-Classroom style):
--   Every classroom has exactly ONE class coordinator — the staff (teacher) user
--   who created it. The coordinator has FULL control:
--     ✔ Add / remove teacher members
--     ✔ Add / remove students
--     ✔ Create / manage assignments
--     ✔ Archive or delete the classroom
--     ✔ Reset the join_code
--
--   The coordinator can invite other teachers into the classroom.
--   These additional teachers are stored in classroom_members (V007) with
--   role = 'teacher'. They can:
--     ✔ Add / remove students
--     ✔ Create / manage assignments
--     ✗ Cannot add other teachers
--     ✗ Cannot archive or delete the classroom
--
--   In a real school: one classroom (e.g. "Class 10-A") has one coordinator
--   (homeroom teacher) and multiple subject teachers — one per subject.
--   All of them can post assignments in that classroom.
--
--   Students are added via classroom_members (role = 'student').
--   A student can be enrolled in multiple classrooms simultaneously.
--   When they move to a new year, they are added to new classrooms.
--   Old memberships are soft-removed (removed_at) so historical data is
--   preserved.
--
-- STATUS LIFECYCLE:
--   active ──► archived ──► deleted
--     │                        ▲
--     └────────────────────────┘  (direct delete also allowed from active)
--
--   Transitions are enforced by trg_classroom_status_transition (see trigger
--   section below), which calls fn_validate_classroom_status_transition
--   defined in V002.
--
-- JOIN CODE:
--   A short alphanumeric code (e.g. "XK7P2Q") generated server-side.
--   Students can enter this code in the app to self-enroll without waiting
--   for an email invitation. The coordinator can reset it at any time to
--   prevent further self-enrollment with the old code.
-- =============================================================================


-- ---------------------------------------------------------------------------
-- TABLE: classrooms
-- ---------------------------------------------------------------------------
CREATE TABLE classrooms (

    -- Primary key
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),

    -- The class coordinator: the staff user who created this classroom.
    -- Must have role = 'staff' (enforced at application layer).
    -- ON DELETE RESTRICT: prevents deleting a user account while they still
    -- coordinate active classrooms. Admin must reassign first.
    coordinator_id  UUID            NOT NULL
                    REFERENCES users(id) ON DELETE RESTRICT,

    -- Every classroom belongs to exactly one institution.
    -- ON DELETE RESTRICT: prevents deleting an institution with live classrooms.
    institution_id  UUID            NOT NULL
                    REFERENCES institutions(id) ON DELETE RESTRICT,

    -- Display name shown in the UI (e.g. "Class 10-A — 2025-26" or "CS101 Morning Batch")
    name            VARCHAR(255)    NOT NULL,

    -- Optional subject or course code used for internal reference
    -- (e.g. "CS101", "BIO201", "MATH-ADV-3"). Not enforced to any catalogue.
    subject_code    VARCHAR(50),

    -- Optional longer description visible to students on the classroom detail page
    description     TEXT,

    -- Short random alphanumeric code for student self-enrollment.
    -- Generated server-side: random.choices(string.ascii_uppercase + string.digits, k=8)
    -- Students enter this code in the mobile/web app to join without an email invite.
    -- Unique across the platform so two classrooms cannot have the same code.
    join_code       VARCHAR(12)     NOT NULL,

    -- Current state of the classroom in its lifecycle.
    -- See status lifecycle diagram in comments above.
    -- DEFAULT 'active': all new classrooms start in active state.
    status          VARCHAR(20)     NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active', 'archived', 'deleted')),

    -- Audit timestamps
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    -- Populated automatically by the trigger when status → 'archived'.
    -- Application should NOT set this manually; the trigger owns it.
    archived_at     TIMESTAMPTZ,

    -- Audit trail: who created / last modified this classroom record.
    -- created_by is normally the same as coordinator_id (the coordinator created it),
    -- but stored separately so the audit trail is complete even if coordinator_id
    -- is later reassigned (future feature).
    created_by      UUID            REFERENCES users(id) ON DELETE SET NULL,
    updated_by      UUID            REFERENCES users(id) ON DELETE SET NULL,

    -- -----------------------------------------------------------------------
    -- CONSTRAINTS
    -- -----------------------------------------------------------------------

    -- join_code must be unique platform-wide so self-enrollment never routes
    -- a student to the wrong classroom
    CONSTRAINT uq_classrooms_join_code
        UNIQUE (join_code)
);


-- ---------------------------------------------------------------------------
-- TRIGGER 1: auto-maintain updated_at
-- ---------------------------------------------------------------------------
CREATE TRIGGER trg_classrooms_updated_at
    BEFORE UPDATE ON classrooms
    FOR EACH ROW
    EXECUTE FUNCTION fn_set_updated_at();


-- ---------------------------------------------------------------------------
-- TRIGGER 2: enforce status state machine + auto-stamp archived_at
-- ---------------------------------------------------------------------------
-- This trigger calls fn_validate_classroom_status_transition (defined in V002)
-- which:
--   • Raises an exception if the transition is illegal (e.g. archived → active)
--   • Auto-sets archived_at = NOW() when status transitions to 'archived'
--
-- Binding to UPDATE OF status (column-level) means this trigger ONLY fires
-- when the status column is actually changed — not on every UPDATE — which
-- makes audit logging and debugging cleaner.
CREATE TRIGGER trg_classroom_status_transition
    BEFORE UPDATE OF status ON classrooms
    FOR EACH ROW
    EXECUTE FUNCTION fn_validate_classroom_status_transition();


-- ---------------------------------------------------------------------------
-- TABLE & COLUMN COMMENTS
-- ---------------------------------------------------------------------------
COMMENT ON TABLE classrooms IS
    'Virtual classroom. One coordinator (primary teacher) owns the classroom. '
    'Additional teachers and students are enrolled via classroom_members. '
    'Archived classrooms are read-only; all submissions and grades remain accessible.';

COMMENT ON COLUMN classrooms.coordinator_id IS
    'The class coordinator (primary teacher). Must be a user with role=staff. '
    'Has full control: add/remove teachers, archive, delete, reset join code. '
    'Coordinator is NOT stored in classroom_members — tracked here instead.';

COMMENT ON COLUMN classrooms.join_code IS
    'Short unique code for student self-enrollment. Generated server-side. '
    'Students enter this in the app to join without waiting for an email invite. '
    'Coordinator can reset it at any time to revoke further self-enrollments.';

COMMENT ON COLUMN classrooms.archived_at IS
    'Auto-set by trg_classroom_status_transition when status → archived. '
    'Do not set this manually. New submissions are blocked on archived classrooms.';

COMMENT ON COLUMN classrooms.status IS
    'active=accepting submissions | archived=read-only end-of-term | deleted=soft-deleted. '
    'Transitions enforced by trg_classroom_status_transition trigger.';

COMMENT ON COLUMN classrooms.created_by IS
    'Audit: which staff user created this classroom. '
    'Normally the same as coordinator_id at creation time.';

-- =============================================================================
-- Project   : VideoEval — AI-Powered Student Video Evaluation Platform
-- Migration : V009__domain3_assignments.sql
-- Domain    : 3 — Assignments
-- Purpose   : Create the assignments table (core task entity)
-- Run order : 9 of 13
-- Depends on: V006__domain2_classrooms.sql, V004__domain1_users.sql
-- =============================================================================
--
-- WHAT THIS FILE DOES:
--   Creates the assignments table — the central task entity that a coordinator
--   or teacher creates inside a classroom. Students submit videos against
--   assignments; the AI pipeline evaluates those submissions.
--
-- WHO CAN CREATE ASSIGNMENTS:
--   Both the class coordinator AND teacher members of a classroom can create
--   assignments. Assignment ownership is tracked via created_by.
--   Example: in "Class 10-A", the coordinator creates a Biology assignment,
--   and the Math teacher (classroom_members row with role='teacher') creates
--   a Mathematics assignment in the same classroom.
--
-- ASSIGNMENT LIFECYCLE (status field):
--   draft      → Teacher is preparing the assignment; invisible to students
--   published  → Visible to students; accepts video submissions
--   closed     → Deadline has passed; no new submissions accepted
--                (triggered automatically when deadline < NOW(), or manually)
--   archived   → End-of-term read-only state; submissions and grades preserved
--
--   Transitions:
--     draft → published   (teacher publishes it; triggers snapshot both timestamps)
--     published → draft   (teacher un-publishes BEFORE any submissions)
--     published → closed  (deadline passes or teacher manually closes)
--     published → archived (teacher archives directly)
--     closed → archived   (end-of-term cleanup)
--
-- DEADLINE EXTENSION POLICY:
--   Extensions are CLASS-WIDE only — there are no per-student deadline
--   exceptions in this system. To extend: UPDATE assignments SET deadline = :new_date.
--   The trigger fn_capture_original_deadline snapshots the first deadline into
--   original_deadline at publish time. original_deadline is NEVER changed after
--   that. The UI uses it to show: "Extended from [original] to [current deadline]".
--
-- AI SCORING WEIGHTS:
--   Three weights control how the AI pipeline distributes marks:
--     weight_content_relevance  → how relevant the video content is to the topic
--     weight_factual_accuracy   → percentage of facts that are correct
--     weight_visual_relevance   → how relevant the on-screen visuals are
--   All three must sum to exactly 100.00. Enforced by CHECK constraint.
--   Default split: 50 / 30 / 20 (as specified in the PRD).
--   The description field is sent to Gemini as evaluation context — it is
--   critical that teachers write detailed, specific descriptions.
-- =============================================================================


-- ---------------------------------------------------------------------------
-- TABLE: assignments
-- ---------------------------------------------------------------------------
CREATE TABLE assignments (

    -- Primary key
    id                          UUID            PRIMARY KEY DEFAULT gen_random_uuid(),

    -- The classroom this assignment belongs to.
    -- CASCADE DELETE: deleting a classroom removes all its assignments and,
    -- via cascade, all submissions, evaluations, and grades under them.
    classroom_id                UUID            NOT NULL
                                REFERENCES classrooms(id) ON DELETE CASCADE,

    -- Which coordinator or teacher created this assignment.
    -- ON DELETE RESTRICT: cannot delete a user who created assignments.
    -- The admin must reassign or archive the classroom first.
    created_by                  UUID            NOT NULL
                                REFERENCES users(id) ON DELETE RESTRICT,

    -- Audit: who last updated this assignment record
    updated_by                  UUID
                                REFERENCES users(id) ON DELETE SET NULL,

    -- The assignment title shown to students (e.g. "Unit 3: Climate Change Presentation")
    title                       VARCHAR(500)    NOT NULL,

    -- CRITICAL FIELD: This text is passed verbatim to Gemini as the evaluation context.
    -- Teachers should write clearly what the video must cover:
    --   - Topic scope
    --   - Required subtopics or key concepts
    --   - Any specific facts or arguments the student must address
    --   - Target audience and expected depth
    -- The AI uses this to judge relevance, fact-check claims, and analyse frames.
    description                 TEXT            NOT NULL,

    -- Maximum marks for this assignment. The AI pipeline outputs a raw score
    -- which is then scaled to this value.
    -- Must be > 0 (enforced by CHECK constraint).
    total_marks                 INT             NOT NULL
                                CHECK (total_marks > 0),

    -- Current assignment state in the lifecycle (see lifecycle notes above).
    -- Students only see assignments where status = 'published'.
    status                      VARCHAR(20)     NOT NULL DEFAULT 'draft'
                                CHECK (status IN ('draft', 'published', 'closed', 'archived')),

    -- Current effective deadline. Teachers may UPDATE this to extend for the class.
    -- When deadline < NOW() the application or a cron job transitions status → closed.
    deadline                    TIMESTAMPTZ     NOT NULL,

    -- Immutable snapshot of the deadline at the time of first publish.
    -- Set once by trigger fn_capture_original_deadline; never changed afterwards.
    -- Used by the UI to display "Extended from <original_deadline> to <deadline>".
    -- NULL until the assignment is first published.
    original_deadline           TIMESTAMPTZ,

    -- Whether students can submit more than once.
    -- TRUE = resubmission allowed (each submission creates a new versioned row
    --        in the submissions table; only the latest version is evaluated)
    -- FALSE = one submission per student; the submit button is disabled after
    --         the first upload
    allow_resubmission          BOOLEAN         NOT NULL DEFAULT TRUE,

    -- -----------------------------------------------------------------------
    -- AI EVALUATION SCORING WEIGHTS
    -- Each weight is a percentage (0.00–100.00).
    -- All three MUST sum to 100.00 (enforced by chk_assignment_weights_sum).
    -- -----------------------------------------------------------------------

    -- Weight for content relevance score (how on-topic is the video?)
    -- Default 50.00 — content relevance is the primary evaluation axis
    weight_content_relevance    DECIMAL(5, 2)   NOT NULL DEFAULT 50.00,

    -- Weight for factual accuracy score (are the claims in the video correct?)
    -- Default 30.00 — factual accuracy is evaluated using Gemini + Search grounding
    weight_factual_accuracy     DECIMAL(5, 2)   NOT NULL DEFAULT 30.00,

    -- Weight for visual relevance score (are the on-screen visuals relevant?)
    -- Default 20.00 — assessed by analysing extracted video frames with Gemini Vision
    weight_visual_relevance     DECIMAL(5, 2)   NOT NULL DEFAULT 20.00,

    -- Set by trigger fn_set_assignment_published_at when status first becomes 'published'.
    -- Immutable after set (trigger only writes it once).
    published_at                TIMESTAMPTZ,

    -- Audit timestamps
    created_at                  TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    -- -----------------------------------------------------------------------
    -- CONSTRAINTS
    -- -----------------------------------------------------------------------

    -- The three scoring weights must always sum to exactly 100.00.
    -- ROUND(..., 2) handles floating-point representation errors (e.g. 50.00 + 30.00 + 20.00).
    CONSTRAINT chk_assignment_weights_sum
        CHECK (
            ROUND(weight_content_relevance + weight_factual_accuracy + weight_visual_relevance, 2)
            = 100.00
        ),

    -- original_deadline must be ≤ the current deadline.
    -- This prevents the illogical situation where the "original" deadline is
    -- later than the current one (deadline can only be extended, not reduced
    -- below the original).
    CONSTRAINT chk_original_deadline_not_after_current
        CHECK (original_deadline IS NULL OR original_deadline <= deadline)
);


-- ---------------------------------------------------------------------------
-- TRIGGER 1: auto-maintain updated_at
-- ---------------------------------------------------------------------------
CREATE TRIGGER trg_assignments_updated_at
    BEFORE UPDATE ON assignments
    FOR EACH ROW
    EXECUTE FUNCTION fn_set_updated_at();


-- ---------------------------------------------------------------------------
-- TRIGGER 2: snapshot original_deadline on first publish
-- ---------------------------------------------------------------------------
-- Fires on every UPDATE but only acts when the assignment transitions
-- draft → published for the first time (see fn_capture_original_deadline).
CREATE TRIGGER trg_assignments_capture_original_deadline
    BEFORE UPDATE ON assignments
    FOR EACH ROW
    EXECUTE FUNCTION fn_capture_original_deadline();


-- ---------------------------------------------------------------------------
-- TRIGGER 3: stamp published_at on first publish
-- ---------------------------------------------------------------------------
-- Bound to UPDATE OF status so it only fires when status actually changes,
-- not on every UPDATE. Calls fn_set_assignment_published_at (defined in V002).
CREATE TRIGGER trg_assignment_published_at
    BEFORE UPDATE OF status ON assignments
    FOR EACH ROW
    EXECUTE FUNCTION fn_set_assignment_published_at();


-- ---------------------------------------------------------------------------
-- TABLE & COLUMN COMMENTS
-- ---------------------------------------------------------------------------
COMMENT ON TABLE assignments IS
    'Video assignment created inside a classroom. '
    'description is fed to Gemini as AI evaluation context — keep it detailed. '
    'Scoring weights (sum to 100) split marks across relevance, accuracy, visuals.';

COMMENT ON COLUMN assignments.description IS
    'CRITICAL: sent verbatim to Gemini for relevance analysis, fact-checking, '
    'and frame analysis. Teachers must clearly describe the expected video content, '
    'required topics, key facts, and scope.';

COMMENT ON COLUMN assignments.deadline IS
    'Effective/current deadline. Teachers may extend this class-wide. '
    'original_deadline preserves what was originally set at publish time.';

COMMENT ON COLUMN assignments.original_deadline IS
    'Immutable snapshot of deadline at first publish. '
    'Set by trigger; never updated after set. '
    'Used by UI to show "Extended from X to Y" when deadline has been moved.';

COMMENT ON COLUMN assignments.weight_content_relevance IS
    'Percentage weight for content relevance score. Default 50. Must sum to 100 with other weights.';

COMMENT ON COLUMN assignments.weight_factual_accuracy IS
    'Percentage weight for factual accuracy score. Default 30. Must sum to 100 with other weights.';

COMMENT ON COLUMN assignments.weight_visual_relevance IS
    'Percentage weight for visual relevance score. Default 20. Must sum to 100 with other weights.';

COMMENT ON COLUMN assignments.published_at IS
    'Auto-set by trigger when status first becomes published. Immutable after set.';

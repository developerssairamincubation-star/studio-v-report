-- =============================================================================
-- Project   : VideoEval — AI-Powered Student Video Evaluation Platform
-- Migration : V012__indexes_domains1_to_3.sql
-- Purpose   : All secondary indexes for Domains 1, 2, and 3
-- Run order : 12 of 13  (after all tables are created)
-- Depends on: V003 through V011
-- =============================================================================
--
-- WHAT THIS FILE DOES:
--   Creates all secondary (non-primary-key) indexes needed to make the
--   application queries for Domains 1–3 fast and efficient.
--
-- INDEX NAMING CONVENTION:
--   idx_{table}_{columns_or_purpose}
--   Examples:
--     idx_users_email                   → single column lookup
--     idx_classrooms_coordinator_status → multi-column, reflects query pattern
--     idx_submissions_latest_per_student → descriptive purpose name
--
-- INDEX TYPES USED:
--   B-tree (default) → equality and range queries, ORDER BY, JOIN lookups
--   UNIQUE           → uniqueness guarantee + fast equality lookup
--   Partial (WHERE)  → indexes only the relevant rows, dramatically smaller
--                      and faster than a full-table index for filtered queries
--
-- PRIMARY KEY INDEXES:
--   PostgreSQL automatically creates a UNIQUE B-tree index for every PRIMARY KEY.
--   Those are NOT repeated here. This file covers everything else.
--
-- TOTAL INDEXES IN THIS FILE: 20
--   Domain 1 (Auth & Identity)      : 7  indexes
--   Domain 2 (Classrooms)           : 7  indexes
--   Domain 3 (Assignments)          : 6  indexes
-- =============================================================================


-- =============================================================================
-- DOMAIN 1 — Auth & Identity
-- Tables: institutions, users, refresh_tokens
-- =============================================================================

-- ---------------------------------------------------------------------------
-- institutions
-- ---------------------------------------------------------------------------

-- LIST QUERY: admin dashboard and super_admin list all institutions, ordered by name.
-- Query: SELECT * FROM institutions WHERE is_active = TRUE ORDER BY name
-- Composite (is_active, name) allows the WHERE clause to filter active-only rows
-- and the ORDER BY to be satisfied without a separate sort step.
CREATE INDEX idx_institutions_active
    ON institutions (is_active, name);


-- ---------------------------------------------------------------------------
-- users
-- ---------------------------------------------------------------------------

-- LOGIN LOOKUP — most frequent query in the entire system.
-- Every login attempt executes: SELECT * FROM users WHERE email = :input_email
-- UNIQUE enforces one account per email AND provides the fast equality index.
-- Without this, every login would be a full sequential scan of the users table.
CREATE UNIQUE INDEX idx_users_email
    ON users (email);

-- ADMIN QUERIES: "list all staff for institution X" or "list all students for institution X".
-- Used by admin dashboard and by the application's permission-check middleware
-- ("is this user an admin of this institution?")
-- Partial (WHERE deleted_at IS NULL) excludes soft-deleted accounts — they
-- never appear in listings, and indexing them wastes space.
-- Query: SELECT * FROM users WHERE institution_id = :id AND role = :role AND deleted_at IS NULL
CREATE INDEX idx_users_institution_role
    ON users (institution_id, role)
    WHERE deleted_at IS NULL;

-- OAUTH LOGIN: called on every Google SSO login.
-- Query: SELECT * FROM users WHERE oauth_provider = 'google' AND oauth_subject = :sub
-- Partial (WHERE oauth_provider IS NOT NULL) keeps the index small — most users
-- may use password auth, so we only index the OAuth subset.
CREATE UNIQUE INDEX idx_users_oauth
    ON users (oauth_provider, oauth_subject)
    WHERE oauth_provider IS NOT NULL;

-- ACTIVE USERS FILTER: used by any query that loads a user record and
-- must confirm the account is active and not soft-deleted.
-- Partial index excludes deleted rows for efficiency.
CREATE INDEX idx_users_active_institution
    ON users (institution_id, is_active)
    WHERE deleted_at IS NULL;

-- AUDIT / CREATED BY LOOKUP: find all accounts created by a given admin.
-- Also used to check the self-referential FK quickly.
CREATE INDEX idx_users_created_by
    ON users (created_by)
    WHERE created_by IS NOT NULL;


-- ---------------------------------------------------------------------------
-- refresh_tokens
-- ---------------------------------------------------------------------------

-- TOKEN ROTATION — called on every silent access-token refresh (every 15 min).
-- This is one of the highest-frequency queries in the system.
-- Query: SELECT * FROM refresh_tokens WHERE token_hash = :hash
-- UNIQUE guarantees no two tokens share the same hash and provides the index.
CREATE UNIQUE INDEX idx_refresh_tokens_hash
    ON refresh_tokens (token_hash);

-- FORCE LOGOUT / PASSWORD RESET: find all active sessions for a user.
-- Query: SELECT * FROM refresh_tokens WHERE user_id = :id AND revoked_at IS NULL
-- Partial (WHERE revoked_at IS NULL) keeps the index small — most historical
-- tokens are revoked and do not need to be in this index.
CREATE INDEX idx_refresh_tokens_user_active
    ON refresh_tokens (user_id, expires_at)
    WHERE revoked_at IS NULL;

-- CLEANUP JOB: nightly cron that hard-deletes expired tokens.
-- Query: DELETE FROM refresh_tokens WHERE expires_at < NOW() AND revoked_at IS NULL
CREATE INDEX idx_refresh_tokens_expired
    ON refresh_tokens (expires_at)
    WHERE revoked_at IS NULL;


-- =============================================================================
-- DOMAIN 2 — Classrooms & Enrollment
-- Tables: classrooms, classroom_members, student_invitations
-- =============================================================================

-- ---------------------------------------------------------------------------
-- classrooms
-- ---------------------------------------------------------------------------

-- COORDINATOR DASHBOARD: "show all classrooms I coordinate".
-- This is the primary landing page query for staff users.
-- Query: SELECT * FROM classrooms WHERE coordinator_id = :id AND status = 'active'
-- Composite (coordinator_id, status) supports both filtering by coordinator
-- and further filtering by status in one index scan.
CREATE INDEX idx_classrooms_coordinator_status
    ON classrooms (coordinator_id, status);

-- INSTITUTION ADMIN VIEW: "show all classrooms in my institution".
-- Query: SELECT * FROM classrooms WHERE institution_id = :id AND status IN (...)
CREATE INDEX idx_classrooms_institution_status
    ON classrooms (institution_id, status);

-- SELF-ENROLLMENT LOOKUP: student types in a join code.
-- Query: SELECT * FROM classrooms WHERE join_code = :code
-- UNIQUE enforces globally unique join codes and provides the fast index.
-- This query must be very fast — it runs on every self-enrollment attempt.
CREATE UNIQUE INDEX idx_classrooms_join_code
    ON classrooms (join_code);


-- ---------------------------------------------------------------------------
-- classroom_members
-- ---------------------------------------------------------------------------

-- STUDENT DASHBOARD: "which classrooms am I currently enrolled in?"
-- Query: SELECT * FROM classroom_members WHERE user_id = :id AND role = 'student' AND removed_at IS NULL
-- Also used for teacher member lookups: WHERE user_id = :id AND role = 'teacher' AND removed_at IS NULL
-- Partial (WHERE removed_at IS NULL) filters out soft-removed members efficiently.
CREATE INDEX idx_classroom_members_user_role
    ON classroom_members (user_id, role)
    WHERE removed_at IS NULL;

-- CLASSROOM ROSTER: "show all current members of this classroom".
-- Query: SELECT * FROM classroom_members WHERE classroom_id = :id AND removed_at IS NULL
-- Used by the coordinator/teacher to view and manage the class roster.
-- role is included so queries filtered by role ('teacher' or 'student')
-- can be answered from the index alone.
CREATE INDEX idx_classroom_members_classroom_role
    ON classroom_members (classroom_id, role)
    WHERE removed_at IS NULL;

-- PERMISSION CHECK: "is this user a member (teacher or student) of this classroom?"
-- This is checked on virtually every API request to assignment and submission routes.
-- The UNIQUE constraint on (classroom_id, user_id) already creates an index,
-- but we define a named one here for clarity in query plans.
-- (PostgreSQL will use the constraint's index; this comment documents intent.)
-- NOTE: The UNIQUE constraint on uq_classroom_member already covers this lookup.
-- No additional index needed — the constraint index is reused by the planner.


-- ---------------------------------------------------------------------------
-- student_invitations
-- ---------------------------------------------------------------------------

-- REGISTRATION FLOW — critical path: student clicks the link, token is validated.
-- Query: SELECT * FROM student_invitations WHERE token = :value AND status = 'pending' AND expires_at > NOW()
-- UNIQUE enforces global token uniqueness and provides the fast lookup.
CREATE UNIQUE INDEX idx_invitations_token
    ON student_invitations (token);

-- DUPLICATE INVITE CHECK: before sending a new invite, check if this email
-- has already been invited to this classroom.
-- Query: SELECT 1 FROM student_invitations WHERE classroom_id = :id AND email_hash = :hash AND status = 'pending'
-- Partial (WHERE status = 'pending') keeps the index small — only pending
-- invitations can block re-sending. Accepted/expired/revoked ones do not matter.
CREATE INDEX idx_invitations_classroom_email
    ON student_invitations (classroom_id, email_hash)
    WHERE status = 'pending';

-- EXPIRY CLEANUP: nightly job transitions pending→expired for old invitations.
-- Query: UPDATE student_invitations SET status = 'expired' WHERE expires_at < NOW() AND status = 'pending'
CREATE INDEX idx_invitations_expiry
    ON student_invitations (expires_at)
    WHERE status = 'pending';


-- =============================================================================
-- DOMAIN 3 — Assignments
-- Tables: assignments, rubric_criteria, assignment_attachments
-- =============================================================================

-- ---------------------------------------------------------------------------
-- assignments
-- ---------------------------------------------------------------------------

-- STUDENT ASSIGNMENT LIST: "show all published assignments in my classroom".
-- The most frequent student query — executed every time a student opens a classroom.
-- Query: SELECT * FROM assignments WHERE classroom_id = :id AND status = 'published' ORDER BY deadline ASC
-- Composite (classroom_id, status, deadline) allows filtering by classroom and status
-- and sorts by deadline from the index — no external sort step needed.
CREATE INDEX idx_assignments_classroom_status
    ON assignments (classroom_id, status, deadline);

-- TEACHER ASSIGNMENT LIST: "show all assignments I created".
-- Query: SELECT * FROM assignments WHERE created_by = :user_id AND classroom_id = :id
-- Useful for the teacher's personal dashboard showing their own assignments
-- across all classrooms they are a member of.
CREATE INDEX idx_assignments_creator
    ON assignments (created_by, classroom_id);

-- DEADLINE ENFORCEMENT: nightly cron auto-closes assignments past their deadline.
-- Query: SELECT id FROM assignments WHERE status = 'published' AND deadline < NOW()
-- Partial (WHERE status = 'published') keeps this index small — only published
-- assignments can transition to closed.
CREATE INDEX idx_assignments_deadline_status
    ON assignments (deadline, status)
    WHERE status = 'published';


-- ---------------------------------------------------------------------------
-- rubric_criteria
-- ---------------------------------------------------------------------------

-- RUBRIC FETCH: load the full rubric for an assignment, ordered for display and prompt.
-- Called when: teacher views assignment detail, student reads rubric, API builds Gemini prompt.
-- Query: SELECT * FROM rubric_criteria WHERE assignment_id = :id ORDER BY sort_order ASC, created_at ASC
-- Composite (assignment_id, sort_order) supports filtering by assignment and
-- sorting by sort_order from the index — no external sort needed.
CREATE INDEX idx_rubric_criteria_assignment
    ON rubric_criteria (assignment_id, sort_order);


-- ---------------------------------------------------------------------------
-- assignment_attachments
-- ---------------------------------------------------------------------------

-- ATTACHMENT LIST: load all attachments for an assignment (shown on assignment detail page).
-- Query: SELECT * FROM assignment_attachments WHERE assignment_id = :id ORDER BY created_at ASC
-- A simple index on assignment_id is sufficient — attachment counts per assignment
-- are small (typically 1–10 files) and do not need further filtering.
CREATE INDEX idx_assignment_attachments
    ON assignment_attachments (assignment_id);

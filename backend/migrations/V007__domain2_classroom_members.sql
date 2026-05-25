-- =============================================================================
-- Project   : VideoEval — AI-Powered Student Video Evaluation Platform
-- Migration : V007__domain2_classroom_members.sql
-- Domain    : 2 — Classrooms & Enrollment
-- Purpose   : Create the classroom_members table (teachers + students per class)
-- Run order : 7 of 13
-- Depends on: V006__domain2_classrooms.sql
-- =============================================================================
--
-- WHAT THIS FILE DOES:
--   Creates the classroom_members table — the many-to-many join table between
--   classrooms and users. This table handles two distinct member types:
--
--   role = 'teacher'
--     A staff user added by the coordinator to help run the classroom.
--     In a real school, one classroom typically has a coordinator (homeroom
--     teacher) plus several subject teachers (Science, Math, English…).
--     Each subject teacher is a 'teacher' member of that same classroom and
--     can post assignments relevant to their subject.
--     Capabilities: add/remove students, create/manage assignments.
--     Cannot: add other teachers, archive or delete the classroom.
--
--   role = 'student'
--     An enrolled learner. Students can be members of multiple classrooms
--     at the same time (e.g. enrolled in both "Class 10-A Science" and
--     "Class 10-A Mathematics").
--     When a student moves to a new year, they are added to new classrooms.
--     Old classroom_members rows are soft-removed (removed_at = NOW())
--     rather than deleted, so all their historical submissions and grades
--     remain linked and accessible.
--
-- IMPORTANT: The class coordinator is NOT stored in this table.
--   The coordinator is tracked via classrooms.coordinator_id.
--   This cleanly separates the coordinator's elevated permissions from
--   regular teacher member permissions.
--
-- SOFT REMOVAL vs HARD DELETE:
--   When a student leaves a classroom (year-end, transfers, etc.), the
--   application sets removed_at = NOW(). The row is retained forever.
--   This preserves referential integrity for all submissions and grades
--   that reference this student in this classroom.
--   The application layer filters out removed members with:
--     WHERE classroom_id = :id AND removed_at IS NULL
--
-- UNIQUE CONSTRAINT:
--   (classroom_id, user_id) is UNIQUE to prevent the same person from
--   being enrolled twice in the same classroom. When a student is removed
--   and then re-added (e.g. re-enrolled), the application should check for
--   an existing row and update removed_at back to NULL rather than inserting
--   a new row.
-- =============================================================================


-- ---------------------------------------------------------------------------
-- TABLE: classroom_members
-- ---------------------------------------------------------------------------
CREATE TABLE classroom_members (

    -- Primary key
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),

    -- The classroom this membership belongs to.
    -- CASCADE DELETE: if a classroom is hard-deleted, all its membership
    -- records are automatically removed.
    classroom_id    UUID            NOT NULL
                    REFERENCES classrooms(id) ON DELETE CASCADE,

    -- The user being enrolled.
    -- CASCADE DELETE: if a user account is hard-deleted, remove their
    -- memberships. (In practice, user deletion is a GDPR soft-delete;
    -- hard deletes are rare admin operations.)
    user_id         UUID            NOT NULL
                    REFERENCES users(id) ON DELETE CASCADE,

    -- Member role within this classroom.
    -- 'teacher' → staff member added by coordinator; can manage assignments and students
    -- 'student' → enrolled learner; can submit videos and view own grades
    -- The coordinator is NOT stored here — see classrooms.coordinator_id
    role            VARCHAR(20)     NOT NULL
                    CHECK (role IN ('teacher', 'student')),

    -- When this user joined (or was added to) the classroom.
    joined_at       TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    -- Soft removal timestamp. NULL = currently enrolled/active.
    -- Set to NOW() when the user is removed from the roster.
    -- Do NOT hard-delete rows — historical submissions and grades reference them.
    removed_at      TIMESTAMPTZ,

    -- Which coordinator or teacher sent the invitation / added this member.
    -- Used for accountability ("who added this student?").
    -- ON DELETE SET NULL: if the inviting user's account is deleted,
    -- the membership record is preserved with invited_by set to NULL.
    invited_by      UUID            REFERENCES users(id) ON DELETE SET NULL,

    -- Audit: who last modified this membership row
    -- (e.g. who changed the role, who performed the soft-removal)
    updated_by      UUID            REFERENCES users(id) ON DELETE SET NULL,

    -- -----------------------------------------------------------------------
    -- CONSTRAINTS
    -- -----------------------------------------------------------------------

    -- Prevent duplicate enrollment: one row per user per classroom.
    -- When a student is re-enrolled after being removed, the application
    -- should UPDATE removed_at = NULL on the existing row instead of inserting.
    CONSTRAINT uq_classroom_member
        UNIQUE (classroom_id, user_id)
);


-- ---------------------------------------------------------------------------
-- TABLE & COLUMN COMMENTS
-- ---------------------------------------------------------------------------
COMMENT ON TABLE classroom_members IS
    'Enrollment table. One row per (classroom, user) pair for teachers and students. '
    'The class coordinator is tracked on classrooms.coordinator_id, not here. '
    'Soft removal (removed_at) preserves historical submissions across year changes. '
    'A student can be enrolled in multiple classrooms simultaneously.';

COMMENT ON COLUMN classroom_members.role IS
    '"teacher" = added by coordinator; can manage assignments and students in this class. '
    '"student" = enrolled learner; can submit videos and view own released grades.';

COMMENT ON COLUMN classroom_members.removed_at IS
    'Soft removal. Set to NOW() when user is removed from roster. '
    'NULL = currently active member. '
    'Row is NEVER hard-deleted — historical submissions and grades remain linked.';

COMMENT ON COLUMN classroom_members.invited_by IS
    'The coordinator or teacher who added this member. '
    'Useful for accountability logs and invitation revocation workflows.';

COMMENT ON COLUMN classroom_members.updated_by IS
    'Audit: which user last modified this membership record '
    '(role change, soft-removal, re-enrollment, etc.).';

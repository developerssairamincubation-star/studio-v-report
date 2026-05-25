-- =============================================================================
-- Project   : VideoEval — AI-Powered Student Video Evaluation Platform
-- Migration : V004__domain1_users.sql
-- Domain    : 1 — Auth & Identity
-- Purpose   : Create the users table + resolve circular FK on institutions
-- Run order : 4 of 13
-- Depends on: V003__domain1_institutions.sql
-- =============================================================================
--
-- WHAT THIS FILE DOES:
--   1. Creates the users table — the central identity record for every person
--      on the platform regardless of their role.
--   2. Resolves the circular FK between institutions and users by adding
--      institutions.created_by and institutions.updated_by via ALTER TABLE
--      once the users table exists.
--
-- ROLES:
--   super_admin  → Platform operator. institution_id = NULL (spans all tenants).
--                  Full access to all data. Manages prompt templates, monitors health.
--   admin        → Principal / institution-level admin. institution_id = their school.
--                  Manages staff accounts, views all classrooms and grades.
--                  Cannot create classrooms.
--   staff        → Teacher. Creates classrooms, publishes assignments,
--                  reviews AI evaluations, finalises and releases grades.
--   student      → Learner. Submits videos, views own released grades only.
--
-- AUTH DESIGN (v1.1 — simplified):
--   • email stored as PLAINTEXT with a UNIQUE constraint (no more AES-256
--     column encryption or email_hash column)
--   • Login lookups use: WHERE email = :input_email
--   • Login lockout (exponential backoff after failed attempts) is managed
--     entirely in Redis using key: ve:login_fail:{user_id}
--     This removes the need for failed_login_attempts and lockout_until columns
--   • password_hash uses bcrypt (cost ≥ 12); NULL for OAuth-only accounts
--   • deleted_at enables GDPR soft-delete; a nightly job clears PII 30 days
--     after a deletion request
--
-- CIRCULAR FK RESOLUTION:
--   At the bottom of this file, ALTER TABLE institutions adds:
--     created_by UUID REFERENCES users(id) ON DELETE SET NULL
--     updated_by UUID REFERENCES users(id) ON DELETE SET NULL
--   Both are NULLABLE so the first institution can be seeded before any user
--   exists (the super_admin is created in the same seed transaction).
-- =============================================================================


-- ---------------------------------------------------------------------------
-- TABLE: users
-- ---------------------------------------------------------------------------
CREATE TABLE users (

    -- Primary key
    id                  UUID            PRIMARY KEY DEFAULT gen_random_uuid(),

    -- The institution this user belongs to.
    -- NULL is only valid for super_admin users who span all institutions.
    -- All other roles (admin, staff, student) MUST have an institution_id.
    -- ON DELETE RESTRICT prevents accidental institution deletion when users exist.
    institution_id      UUID            REFERENCES institutions(id) ON DELETE RESTRICT,

    -- Login identifier — stored as plaintext, unique across the entire platform.
    -- The UNIQUE constraint (+ idx_users_email index) makes login lookups fast.
    email               VARCHAR(255)    NOT NULL,

    -- bcrypt password hash, cost ≥ 12.
    -- NULL for OAuth-only accounts (users who sign in exclusively via Google SSO).
    -- Never store or log the plaintext password anywhere.
    password_hash       VARCHAR(255),

    -- Display name shown in the UI. Stored plaintext.
    full_name           VARCHAR(255)    NOT NULL,

    -- Role determines what this user can see and do across the platform.
    -- Enforced at the application layer via role-based middleware; the DB
    -- value is the authoritative record.
    role                VARCHAR(20)     NOT NULL
                        CHECK (role IN ('super_admin', 'admin', 'staff', 'student')),

    -- When FALSE, the user cannot log in. Grades, submissions, and audit logs
    -- are preserved. Use this for suspension, not deletion.
    is_active           BOOLEAN         NOT NULL DEFAULT TRUE,

    -- Email verification flag. Set to TRUE after the user clicks the
    -- confirmation link in the welcome email.
    is_email_verified   BOOLEAN         NOT NULL DEFAULT FALSE,

    -- OAuth fields — populated only for Google SSO users.
    -- oauth_provider: currently only 'google' is supported
    -- oauth_subject:  the 'sub' claim from Google's ID token (globally unique)
    -- The UNIQUE constraint on (oauth_provider, oauth_subject) prevents
    -- the same Google account from creating two VideoEval accounts.
    oauth_provider      VARCHAR(50),
    oauth_subject       VARCHAR(255),

    -- Timestamp of the most recent successful login.
    -- Useful for dormant-account audits and security dashboards.
    last_login_at       TIMESTAMPTZ,

    -- Audit timestamps
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    -- GDPR Article 17 soft delete. When a user requests account deletion:
    --   1. deleted_at is set to NOW()
    --   2. A nightly job anonymises email and full_name within 30 days
    --   3. The row is retained so foreign keys remain intact
    deleted_at          TIMESTAMPTZ,

    -- Audit columns: who created / last modified this user record.
    -- created_by is NULL for self-registered users (via invitation link).
    -- For admin-created accounts (e.g. bulk staff import) it holds the
    -- UUID of the admin who performed the action.
    -- Self-referential FKs are valid in PostgreSQL.
    created_by          UUID            REFERENCES users(id) ON DELETE SET NULL,
    updated_by          UUID            REFERENCES users(id) ON DELETE SET NULL,

    -- -----------------------------------------------------------------------
    -- CONSTRAINTS
    -- -----------------------------------------------------------------------

    -- One account per email address, platform-wide
    CONSTRAINT uq_users_email
        UNIQUE (email),

    -- One VideoEval account per external OAuth identity
    CONSTRAINT uq_users_oauth
        UNIQUE (oauth_provider, oauth_subject),

    -- Business rule: only super_admin may have NULL institution_id.
    -- Every other role must belong to an institution.
    CONSTRAINT chk_users_role_institution
        CHECK (role = 'super_admin' OR institution_id IS NOT NULL)
);


-- ---------------------------------------------------------------------------
-- TRIGGER: auto-maintain updated_at
-- ---------------------------------------------------------------------------
CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION fn_set_updated_at();


-- ---------------------------------------------------------------------------
-- RESOLVE CIRCULAR FK: add created_by / updated_by to institutions
-- ---------------------------------------------------------------------------
-- Now that users exists, we can add the FK columns to institutions.
-- Both are NULLABLE:
--   • The first institution is seeded before a user exists
--   • If the creator account is later deleted, we set NULL rather than
--     cascade-deleting the institution
ALTER TABLE institutions
    ADD COLUMN created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN updated_by UUID REFERENCES users(id) ON DELETE SET NULL;


-- ---------------------------------------------------------------------------
-- TABLE & COLUMN COMMENTS
-- ---------------------------------------------------------------------------
COMMENT ON TABLE users IS
    'Central identity table for all platform users. '
    'Roles: super_admin (platform operator), admin (principal), '
    'staff (teacher), student. Email stored plaintext; login lockout in Redis.';

COMMENT ON COLUMN users.institution_id IS
    'FK to institutions. NULL only for super_admin. '
    'All other roles must belong to an institution.';

COMMENT ON COLUMN users.email IS
    'Plaintext login identifier. Unique platform-wide. '
    'Login lockout (exponential backoff) tracked in Redis at ve:login_fail:{user_id}.';

COMMENT ON COLUMN users.password_hash IS
    'bcrypt hash, cost >= 12. NULL for OAuth-only (Google SSO) accounts. '
    'Never log or store plaintext passwords.';

COMMENT ON COLUMN users.role IS
    'super_admin=platform operator | admin=principal | staff=teacher | student=learner. '
    'Drives all permission checks in the application layer.';

COMMENT ON COLUMN users.deleted_at IS
    'GDPR soft delete. Set when user requests account deletion. '
    'Nightly job anonymises PII fields within 30 days.';

COMMENT ON COLUMN users.created_by IS
    'UUID of the admin/super_admin who created this account. '
    'NULL = self-registered via invitation token.';

COMMENT ON COLUMN institutions.created_by IS
    'UUID of the super_admin or admin who created this institution record. '
    'Added via ALTER TABLE after users table was created (circular FK resolution).';

COMMENT ON COLUMN institutions.updated_by IS
    'UUID of the user who last modified this institution record.';

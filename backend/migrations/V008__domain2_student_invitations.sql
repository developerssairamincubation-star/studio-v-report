-- =============================================================================
-- Project   : VideoEval — AI-Powered Student Video Evaluation Platform
-- Migration : V008__domain2_student_invitations.sql
-- Domain    : 2 — Classrooms & Enrollment
-- Purpose   : Create the student_invitations table (controlled registration)
-- Run order : 8 of 13
-- Depends on: V007__domain2_classroom_members.sql
-- =============================================================================
--
-- WHAT THIS FILE DOES:
--   Creates the student_invitations table. This table powers the controlled
--   student registration flow — students cannot self-register on VideoEval.
--   They must be invited by a coordinator or teacher.
--
-- INVITATION FLOW:
--   1. Coordinator or teacher calls POST /classrooms/{id}/students
--      with a list of email addresses (or uploads a CSV).
--   2. For each email, the API:
--        a. Checks student_invitations for an existing pending invite to
--           the same classroom (using email_hash to avoid scanning plaintext)
--        b. Inserts a new row with a cryptographically random token
--        c. Sends an invitation email: "Join VideoEval → /register?token=<value>"
--   3. Student clicks the link, opens the registration form.
--   4. API validates: token exists + status = 'pending' + expires_at > NOW()
--   5. Student submits name + password.
--   6. API atomically:
--        a. INSERT INTO users (role = 'student')
--        b. INSERT INTO classroom_members (role = 'student', invited_by = invitation.invited_by)
--        c. UPDATE student_invitations SET status = 'accepted', accepted_at = NOW()
--        d. INSERT INTO notifications (account_activated)
--
-- TOKEN DESIGN:
--   Raw token = secrets.token_bytes(32)  (256 bits of entropy)
--   Sent to client as URL-safe base64.
--   This gives 2^256 possible values — brute-force is computationally infeasible.
--   Single-use: once accepted, the status becomes 'accepted' and the token
--   is rejected on any subsequent attempt.
--   Expires: 7 days from creation (configurable via APPLICATION_INVITE_EXPIRY_DAYS).
--
-- WHY email_hash IS RETAINED HERE:
--   users.email_hash was removed in v1.1 (email is now plaintext in users).
--   student_invitations keeps email_hash for ONE specific purpose:
--   checking whether a given email has already been invited to a classroom
--   WITHOUT scanning all the plaintext emails in the table.
--   The query is: WHERE classroom_id = :id AND email_hash = :hash AND status = 'pending'
--   This is more efficient and avoids indexing plaintext email addresses.
--
-- INVITATION STATUSES:
--   pending  → invitation sent, waiting for student to register
--   accepted → student registered successfully via this token
--   expired  → expires_at passed without acceptance (set by nightly cleanup job)
--   revoked  → manually cancelled by coordinator/teacher before acceptance
-- =============================================================================


-- ---------------------------------------------------------------------------
-- TABLE: student_invitations
-- ---------------------------------------------------------------------------
CREATE TABLE student_invitations (

    -- Primary key
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Which classroom this invitation grants access to.
    -- CASCADE DELETE: if the classroom is deleted, all its pending invitations
    -- are automatically removed (no orphan invite tokens floating around).
    classroom_id    UUID            NOT NULL
                    REFERENCES classrooms(id) ON DELETE CASCADE,

    -- Target student's email address (plaintext).
    -- This is the address the invitation email is sent to.
    email           VARCHAR(255)    NOT NULL,

    -- HMAC-SHA256 of the lowercase email address.
    -- Used exclusively for duplicate-invite detection:
    --   WHERE classroom_id = :id AND email_hash = :hash AND status = 'pending'
    -- Retained here even though users.email_hash was removed — the use case
    -- is different (efficient duplicate check vs. login lookup).
    email_hash      VARCHAR(64)     NOT NULL,

    -- The actual registration token.
    -- Raw value: secrets.token_bytes(32) → URL-safe base64 encoded string.
    -- This is what goes in the email link: /register?token=<value>
    -- Single-use. The UNIQUE constraint enforces global uniqueness of tokens.
    token           VARCHAR(255)    NOT NULL,

    -- Who sent this invitation. Can be the coordinator or any teacher member
    -- of the classroom. ON DELETE RESTRICT: the inviting user must not be
    -- deleted while uninvited pending tokens exist (prevents orphan invitations
    -- with no accountable owner).
    invited_by      UUID            NOT NULL
                    REFERENCES users(id) ON DELETE RESTRICT,

    -- Current state of the invitation.
    status          VARCHAR(20)     NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'accepted', 'expired', 'revoked')),

    -- Hard expiry. API rejects tokens where expires_at < NOW().
    -- Nightly job transitions status from 'pending' → 'expired' for old rows.
    -- Default: NOW() + 7 days (set by application layer, not the DB default).
    expires_at      TIMESTAMPTZ     NOT NULL,

    -- Set atomically with the user and classroom_members inserts when a
    -- student completes registration.
    accepted_at     TIMESTAMPTZ,

    -- When this invitation record was created
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    -- -----------------------------------------------------------------------
    -- CONSTRAINTS
    -- -----------------------------------------------------------------------

    -- Globally unique token: two different invitations must never share a token.
    -- Even if the probability is near-zero with 256-bit random tokens,
    -- we enforce it at DB level as a hard guarantee.
    CONSTRAINT uq_invitation_token
        UNIQUE (token)
);


-- ---------------------------------------------------------------------------
-- TABLE & COLUMN COMMENTS
-- ---------------------------------------------------------------------------
COMMENT ON TABLE student_invitations IS
    'Invitation tokens for controlled student registration. '
    'Students can only create accounts by clicking a valid pending invitation link. '
    'Tokens are single-use, 256-bit random, expire in 7 days. '
    'Can be sent by the class coordinator or any teacher member.';

COMMENT ON COLUMN student_invitations.token IS
    'URL-safe base64 of 32 cryptographically random bytes (256-bit entropy). '
    'Used as the query param in the registration link: /register?token=<value>. '
    'Single-use: once accepted the status changes and the token is rejected.';

COMMENT ON COLUMN student_invitations.email_hash IS
    'HMAC-SHA256 of lowercase(email). '
    'Used only for duplicate-invite detection — not for login lookups. '
    'Query: WHERE classroom_id = :id AND email_hash = :hash AND status = pending.';

COMMENT ON COLUMN student_invitations.status IS
    'pending=waiting | accepted=registered | expired=timed out | revoked=cancelled. '
    'Nightly job transitions pending→expired for rows where expires_at < NOW().';

COMMENT ON COLUMN student_invitations.invited_by IS
    'The coordinator or teacher who sent this invitation. '
    'ON DELETE RESTRICT ensures no pending tokens are orphaned.';

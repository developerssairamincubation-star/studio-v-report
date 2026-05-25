-- =============================================================================
-- Project   : VideoEval — AI-Powered Student Video Evaluation Platform
-- Migration : V005__domain1_refresh_tokens.sql
-- Domain    : 1 — Auth & Identity
-- Purpose   : Create the refresh_tokens table (server-side session store)
-- Run order : 5 of 13
-- Depends on: V004__domain1_users.sql
-- =============================================================================
--
-- WHAT THIS FILE DOES:
--   Creates the refresh_tokens table, which stores server-side records of
--   every active "remember me" / persistent session in the system.
--
-- AUTH FLOW CONTEXT:
--   VideoEval uses a two-token JWT strategy:
--     • Access token  — short-lived (15 min), stateless JWT, cached in Redis
--     • Refresh token — long-lived (7 days), opaque random bytes, stored HERE
--
--   When the access token expires, the client sends its refresh token to
--   POST /auth/refresh. The API:
--     1. Hashes the incoming token bytes with SHA-256
--     2. Queries this table: WHERE token_hash = :hash AND revoked_at IS NULL
--                                             AND expires_at > NOW()
--     3. If found → issues a new access token and ROTATES the refresh token
--        (inserts a new row, marks the old one revoked_at = NOW())
--     4. If not found → returns 401, client must log in again
--
-- WHY STORE A HASH (not the raw token):
--   If this table were ever read by an attacker (SQL injection, backup leak,
--   insider threat), hashed values cannot be used to impersonate users.
--   The raw token bytes are only in memory at the moment of issuance.
--
-- KEY CAPABILITIES THIS TABLE ENABLES:
--   • Force-logout all sessions:  UPDATE refresh_tokens SET revoked_at = NOW()
--                                 WHERE user_id = :id AND revoked_at IS NULL
--   • Password-reset invalidation: same query as above
--   • Token reuse detection: if a token is used after it has been rotated
--     (revoked_at IS NOT NULL), it may indicate token theft — alert + revoke all
--   • FERPA audit trail: "was this user's session active at time X?"
--   • Per-device session management (ip_address + user_agent for display)
-- =============================================================================


-- ---------------------------------------------------------------------------
-- TABLE: refresh_tokens
-- ---------------------------------------------------------------------------
CREATE TABLE refresh_tokens (

    -- Primary key
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),

    -- The user who owns this session. CASCADE DELETE ensures that if a user
    -- account is hard-deleted, all their sessions are automatically removed.
    user_id         UUID            NOT NULL
                    REFERENCES users(id) ON DELETE CASCADE,

    -- SHA-256 hash of the raw 256-bit random token bytes.
    -- The raw token is generated server-side as: secrets.token_bytes(32)
    -- and sent to the client as a URL-safe base64 string.
    -- Only this hash is stored; the raw value is never persisted anywhere.
    token_hash      VARCHAR(64)     NOT NULL,

    -- Hard expiry: 7 days from the time the token was issued.
    -- The refresh endpoint rejects tokens where expires_at < NOW() even if
    -- revoked_at is NULL (belt-and-suspenders — the nightly cleanup job
    -- eventually deletes these rows).
    expires_at      TIMESTAMPTZ     NOT NULL,

    -- Soft revocation timestamp. NULL = session is active.
    -- Set to NOW() on: explicit logout, password change, admin deactivation,
    -- or token rotation (the old token is revoked when a new one is issued).
    revoked_at      TIMESTAMPTZ,

    -- Client metadata — stored for security display and anomaly detection.
    -- These are informational only; VideoEval does not currently enforce
    -- single-IP or single-device sessions.
    ip_address      INET,           -- IPv4 or IPv6 of the client at login time
    user_agent      TEXT,           -- browser/app User-Agent string

    -- When this row was created (= when the session was established)
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    -- -----------------------------------------------------------------------
    -- CONSTRAINTS
    -- -----------------------------------------------------------------------

    -- The token_hash must be globally unique — two different users cannot
    -- collide on the same hash (astronomically unlikely with SHA-256, but
    -- we enforce it at DB level as a safety guarantee)
    CONSTRAINT uq_refresh_token_hash
        UNIQUE (token_hash)
);


-- ---------------------------------------------------------------------------
-- TABLE & COLUMN COMMENTS
-- ---------------------------------------------------------------------------
COMMENT ON TABLE refresh_tokens IS
    'Server-side refresh token store. Enables forced logout, password-reset '
    'invalidation, and FERPA audit trails. Stores SHA-256 hash of the token '
    'only — the raw token bytes are never persisted.';

COMMENT ON COLUMN refresh_tokens.token_hash IS
    'SHA-256(raw_token_bytes) encoded as hex. '
    'The raw token sent to the client is secrets.token_bytes(32) encoded as '
    'URL-safe base64. Never store or log the raw token.';

COMMENT ON COLUMN refresh_tokens.revoked_at IS
    'NULL = session active. '
    'Set to NOW() on logout, password change, admin deactivation, or rotation. '
    'Revoked tokens are rejected by the /auth/refresh endpoint.';

COMMENT ON COLUMN refresh_tokens.ip_address IS
    'Client IP address at the time of login. Used for security display '
    '("Active sessions") and suspicious-activity detection.';

COMMENT ON COLUMN refresh_tokens.user_agent IS
    'HTTP User-Agent string. Used to label active sessions in the UI '
    '(e.g. "Chrome on macOS", "VideoEval iOS app").';

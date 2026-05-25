-- =============================================================================
-- Project   : VideoEval — AI-Powered Student Video Evaluation Platform
-- Migration : V001__extensions.sql
-- Purpose   : Install required PostgreSQL extensions
-- Run order : 1 of 13  (must be first — all other migrations depend on this)
-- Author    : VideoEval Engineering
-- =============================================================================
--
-- WHAT THIS FILE DOES:
--   Enables three PostgreSQL extensions that the rest of the schema relies on.
--   Uses IF NOT EXISTS so this is safe to re-run without errors.
--
-- DEPENDENCIES:
--   Requires superuser or rds_superuser privileges to CREATE EXTENSION.
--   On AWS RDS, run as the master user. On plain Postgres, run as postgres.
--
-- HOW TO RUN (Flyway):
--   flyway migrate   -- picks this up as the first versioned migration
--
-- HOW TO RUN (manual):
--   psql -U postgres -d videoeval -f V001__extensions.sql
-- =============================================================================


-- ---------------------------------------------------------------------------
-- pgcrypto
-- ---------------------------------------------------------------------------
-- Provides:
--   gen_random_uuid()  → cryptographically-random UUID v4 used as every PK
--   digest()           → SHA-256 / HMAC-SHA256 for token hashing
--   crypt()            → bcrypt wrapper (optional; we use app-level bcrypt)
--
-- Every table in this schema uses gen_random_uuid() as its PRIMARY KEY default,
-- so this extension is a hard dependency for table creation.
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";


-- ---------------------------------------------------------------------------
-- uuid-ossp
-- ---------------------------------------------------------------------------
-- Provides:
--   uuid_generate_v4() → alternative UUID v4 generator (fallback)
--   uuid_generate_v1() → timestamp-based UUID (not used in primary keys)
--
-- We prefer gen_random_uuid() from pgcrypto, but some ORMs and tools
-- reference uuid_generate_v4() directly. Installing both avoids compatibility
-- issues with third-party libraries (SQLAlchemy, Alembic, pgAdmin, etc.).
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";


-- ---------------------------------------------------------------------------
-- citext
-- ---------------------------------------------------------------------------
-- Provides:
--   CITEXT type → case-insensitive text comparison without LOWER() wrappers
--
-- Not used directly in this schema's column types (we keep VARCHAR for
-- portability), but citext operators and functions become available.
-- Useful for future case-insensitive email/username lookups if the schema
-- evolves, and required by some authentication libraries.
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "citext";

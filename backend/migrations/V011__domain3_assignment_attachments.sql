-- =============================================================================
-- Project   : VideoEval — AI-Powered Student Video Evaluation Platform
-- Migration : V011__domain3_assignment_attachments.sql
-- Domain    : 3 — Assignments
-- Purpose   : Create the assignment_attachments table (reference materials)
-- Run order : 11 of 13
-- Depends on: V009__domain3_assignments.sql, V004__domain1_users.sql
-- =============================================================================
--
-- WHAT THIS FILE DOES:
--   Creates the assignment_attachments table. Teachers can attach supporting
--   reference materials to an assignment — PDFs, slides, sample videos,
--   reading lists, etc. — that students can download while preparing their
--   video submission.
--
-- STORAGE ARCHITECTURE:
--   Actual file bytes are stored in S3 / GCS (object storage), NOT in the DB.
--   This table stores ONLY the metadata: a pointer to where the file lives
--   in object storage, plus display information (original filename, size, type).
--
--   S3/GCS key pattern:
--     attachments/{institution_id}/{assignment_id}/{attachment_id}_{sanitised_filename}
--
--   File access:
--     Files are NEVER publicly accessible. The application generates
--     time-limited pre-signed URLs (15-minute expiry) on demand when
--     a student or teacher requests a download. This means:
--       • Students who have the direct S3 URL cannot share it (expires in 15 min)
--       • Unauthenticated users get a 403 from S3 even with the URL
--       • The application controls who can generate download URLs via role checks
--
-- UPLOAD FLOW:
--   1. Teacher requests: POST /assignments/{id}/attachments  with file metadata
--   2. API generates a pre-signed PUT URL (2-hour expiry) and returns it
--   3. Teacher's browser uploads directly to S3/GCS (bypasses API)
--   4. On upload completion, the teacher calls: PATCH /attachments/{id}/confirm
--   5. API inserts this row with the final storage_key, size, and mime_type
--
-- DELETION:
--   When an attachment is deleted via the API:
--     1. The DB row is hard-deleted (no soft delete needed here)
--     2. The application enqueues an S3/GCS delete task (async, via Celery)
--   When an assignment is deleted, all its attachment rows cascade-delete
--   and the application must clean up the corresponding S3/GCS objects.
-- =============================================================================


-- ---------------------------------------------------------------------------
-- TABLE: assignment_attachments
-- ---------------------------------------------------------------------------
CREATE TABLE assignment_attachments (

    -- Primary key
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),

    -- The assignment this file is attached to.
    -- CASCADE DELETE: removing an assignment cascade-removes all its attachment
    -- metadata rows. The application must separately delete the S3/GCS objects.
    assignment_id   UUID            NOT NULL
                    REFERENCES assignments(id) ON DELETE CASCADE,

    -- The sanitised original filename for display in the UI.
    -- Example: "Unit3_ClimateChange_Notes.pdf"
    -- Sanitised by the application: no path separators, null bytes, or shell chars.
    -- NOT the storage key — that is generated separately with the attachment_id prefix.
    file_name       VARCHAR(500)    NOT NULL,

    -- Full S3/GCS object key for this file.
    -- Pattern: attachments/{institution_id}/{assignment_id}/{attachment_id}_{file_name}
    -- The application uses this key to generate pre-signed download URLs.
    -- Using 1000 chars to accommodate long GCS paths with deep folder hierarchies.
    storage_key     VARCHAR(1000)   NOT NULL,

    -- File size in bytes. Optional — populated after S3/GCS upload confirmation.
    -- Displayed in the UI as "2.4 MB". Also used for storage quota tracking (future).
    file_size_bytes BIGINT,

    -- MIME type of the uploaded file.
    -- Examples: 'application/pdf', 'video/mp4', 'image/png', 'text/plain'
    -- Used by the UI to show the correct icon and by the browser to handle downloads.
    mime_type       VARCHAR(100),

    -- Which teacher uploaded this attachment.
    -- ON DELETE RESTRICT: cannot delete a teacher's account while they have
    -- uploaded attachments (admin must first reassign or remove the files).
    uploaded_by     UUID            NOT NULL
                    REFERENCES users(id) ON DELETE RESTRICT,

    -- When this attachment record was created (= when the upload was confirmed)
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW()

    -- No updated_at: attachments are immutable after upload.
    -- To replace a file, the teacher deletes the old attachment and uploads a new one.
);


-- ---------------------------------------------------------------------------
-- TABLE & COLUMN COMMENTS
-- ---------------------------------------------------------------------------
COMMENT ON TABLE assignment_attachments IS
    'Reference materials attached to an assignment by a teacher. '
    'Actual file bytes stored in S3/GCS; only metadata stored here. '
    'Files are served via time-limited pre-signed download URLs (15 min expiry). '
    'Students cannot access files directly — URL generation is gated by role checks.';

COMMENT ON COLUMN assignment_attachments.storage_key IS
    'S3/GCS object key. Pattern: attachments/{institution_id}/{assignment_id}/{id}_{filename}. '
    'Used to generate pre-signed GET URLs for downloads. Never expose this to clients directly.';

COMMENT ON COLUMN assignment_attachments.file_name IS
    'Sanitised original filename for UI display. '
    'Application must strip path separators, null bytes, and shell metacharacters.';

COMMENT ON COLUMN assignment_attachments.mime_type IS
    'IANA MIME type. Examples: application/pdf, video/mp4, image/png. '
    'Used by the browser to choose the correct viewer / download handler.';

COMMENT ON COLUMN assignment_attachments.uploaded_by IS
    'The teacher or coordinator who uploaded this file. '
    'ON DELETE RESTRICT protects against orphaned S3 objects with no owner record.';

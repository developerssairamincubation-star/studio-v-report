-- Stores S3 keys for video frame screenshots captured during AI evaluation.
-- Up to 5 evenly-spaced frames are captured and stored per submission.

CREATE TABLE submission_screenshots (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id       UUID        NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  storage_key         TEXT        NOT NULL,
  frame_number        INTEGER     NOT NULL,
  captured_at_seconds NUMERIC,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_screenshots_submission ON submission_screenshots (submission_id);

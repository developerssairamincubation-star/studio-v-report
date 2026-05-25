CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

CREATE TABLE submissions (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id     UUID        NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id        UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  s3_key            TEXT        NOT NULL,
  file_size_bytes   BIGINT,
  duration_seconds  INT,
  mime_type         TEXT,
  status            TEXT        NOT NULL DEFAULT 'pending'
                                CHECK (status IN (
                                  'pending',
                                  'queued',
                                  'transcribing',
                                  'analyzing',
                                  'scoring',
                                  'evaluated',
                                  'graded',
                                  'failed'
                                )),
  error_message     TEXT,
  retry_count       INT         NOT NULL DEFAULT 0,
  submitted_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  evaluated_at      TIMESTAMPTZ,
  graded_at         TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_submissions_active
  ON submissions (assignment_id, student_id)
  WHERE status NOT IN ('failed');

CREATE TRIGGER trg_submissions_updated_at
  BEFORE UPDATE ON submissions
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

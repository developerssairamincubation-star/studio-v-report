CREATE TABLE teacher_grades (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id       UUID        NOT NULL UNIQUE REFERENCES submissions(id) ON DELETE CASCADE,
  teacher_id          UUID        NOT NULL REFERENCES users(id),
  final_marks         DECIMAL(8,2) NOT NULL,
  teacher_notes       TEXT,
  override_reason     TEXT,
  is_ai_approved      BOOLEAN     NOT NULL DEFAULT FALSE,
  export_for_training BOOLEAN     NOT NULL DEFAULT TRUE,
  graded_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_teacher_grades_updated_at
  BEFORE UPDATE ON teacher_grades
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

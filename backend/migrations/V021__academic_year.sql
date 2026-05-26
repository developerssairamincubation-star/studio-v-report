-- Academic year on classrooms; current academic year on institutions

ALTER TABLE classrooms
    ADD COLUMN IF NOT EXISTS academic_year VARCHAR(20);

COMMENT ON COLUMN classrooms.academic_year IS
    'Optional academic year label for this classroom (e.g. 2025-26).';

ALTER TABLE institutions
    ADD COLUMN IF NOT EXISTS current_academic_year VARCHAR(20);

COMMENT ON COLUMN institutions.current_academic_year IS
    'Institution-wide current academic year shown across the platform.';

CREATE INDEX IF NOT EXISTS idx_classrooms_academic_year
    ON classrooms (institution_id, academic_year)
    WHERE academic_year IS NOT NULL;

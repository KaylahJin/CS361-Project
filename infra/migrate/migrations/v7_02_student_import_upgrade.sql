BEGIN;

CREATE TABLE IF NOT EXISTS import_audit (
    import_id      BIGSERIAL PRIMARY KEY,
    imported_by    TEXT NOT NULL,
    imported_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    students_file  TEXT NOT NULL,
    courses_file   TEXT NOT NULL,
    student_count  INTEGER NOT NULL DEFAULT 0,
    course_count   INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_import_audit_imported_at
    ON import_audit(imported_at DESC);

COMMIT;

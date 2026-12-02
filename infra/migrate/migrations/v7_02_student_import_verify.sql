DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'import_audit'
    ) THEN
        RAISE EXCEPTION 'v7_02 verify: import_audit is missing';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'import_audit'
          AND column_name = 'imported_by'
    ) THEN
        RAISE EXCEPTION 'v7_02 verify: imported_by is missing';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'import_audit'
          AND column_name = 'imported_at'
    ) THEN
        RAISE EXCEPTION 'v7_02 verify: imported_at is missing';
    END IF;

    RAISE NOTICE 'v7_02 verify: ok';
END $$;

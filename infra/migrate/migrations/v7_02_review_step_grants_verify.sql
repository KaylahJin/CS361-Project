-- V7-02 verify: read-only. Raises an error when coop_app cannot record a
-- review step or lock a period, or when it got more than the one column.
DO $$
DECLARE
    col TEXT;
BEGIN
    FOREACH col IN ARRAY ARRAY['plan_id', 'reviewer_sub', 'step', 'decision', 'comment'] LOOP
        IF NOT has_column_privilege('coop_app', 'public.plan_reviews', col, 'INSERT') THEN
            RAISE EXCEPTION 'v7_02 verify: coop_app cannot insert plan_reviews.%', col;
        END IF;
    END LOOP;
    IF NOT has_sequence_privilege('coop_app', 'public.plan_reviews_review_id_seq', 'USAGE') THEN
        RAISE EXCEPTION 'v7_02 verify: coop_app cannot use plan_reviews sequence';
    END IF;
    IF NOT has_column_privilege('coop_app', 'public.periods', 'capacity', 'UPDATE') THEN
        RAISE EXCEPTION 'v7_02 verify: coop_app cannot lock periods (no UPDATE on capacity)';
    END IF;
    -- Least privilege: only capacity, never the whole table or the criteria.
    IF has_table_privilege('coop_app', 'public.periods', 'UPDATE') THEN
        RAISE EXCEPTION 'v7_02 verify: coop_app has UPDATE on all of periods';
    END IF;
    FOREACH col IN ARRAY ARRAY['min_gpa', 'min_group_gpa', 'is_active'] LOOP
        IF has_column_privilege('coop_app', 'public.periods', col, 'UPDATE') THEN
            RAISE EXCEPTION 'v7_02 verify: coop_app can update periods.%', col;
        END IF;
    END LOOP;
    RAISE NOTICE 'v7_02 verify: ok';
END $$;

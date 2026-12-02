-- V7-03 rollback: revoke only what v7_03_review_step_grants_upgrade.sql gave.
-- After this, endorse / screen / select answer 500 again under coop_app.

BEGIN;

REVOKE UPDATE (capacity) ON TABLE public.periods FROM coop_app;

REVOKE INSERT (step) ON TABLE public.plan_reviews FROM coop_app;

COMMIT;

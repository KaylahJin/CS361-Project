-- V7-02: grants coop_app was missing for the review steps (#296).
--
-- v3_02_least_privilege.sql was written before two later changes, so on a
-- database that runs the API as coop_app, endorse / screen / select answer
-- 500 with "permission denied" (42501):
--
--   1. v3_04 added plan_reviews.step, and planStepDecision.mjs inserts it.
--   2. selectCoopPlan.mjs locks the period row with SELECT ... FOR UPDATE.
--      PostgreSQL requires UPDATE privilege "for at least one column of each
--      table so selected" (docs, SELECT > Description), so one column is
--      enough. capacity is the column the lock protects. It adds no real power:
--      coop_app can already set coop_plans.status to SELECTED directly.
--
-- GRANT is idempotent, so this file can run again on any database.
-- Run it as the owner of the tables (the master user), not as coop_app.

BEGIN;

GRANT INSERT (step) ON TABLE public.plan_reviews TO coop_app;

GRANT UPDATE (capacity) ON TABLE public.periods TO coop_app;

COMMIT;

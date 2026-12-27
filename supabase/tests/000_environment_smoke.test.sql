-- Stage 0 Pre-Baseline Environment Smoke Test (pgTAP)
-- Verifies ONLY that the temporary Supabase environment provides Auth,
-- Storage, and PostgREST roles. It does NOT test GP POS business tables,
-- RPCs, RLS policies, or accounting invariants yet.
-- Those tests MUST be added after the real schema-only export is committed.

BEGIN;
SELECT plan(5);

SELECT has_schema('auth', 'Temporary Supabase stack has auth schema');
SELECT has_schema('storage', 'Temporary Supabase stack has storage schema');
SELECT has_role('anon', 'PostgREST anon role exists');
SELECT has_role('authenticated', 'PostgREST authenticated role exists');
SELECT has_table('storage', 'buckets', 'storage.buckets table exists');

SELECT * FROM finish();
ROLLBACK;

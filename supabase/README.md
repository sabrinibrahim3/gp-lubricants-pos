# Supabase Directory — GP Lubricants POS

This directory holds version-controlled database configuration, migrations, synthetic seed fixtures, Edge Function source, and pgTAP tests.

**No Docker is required on your laptop.** GitHub Actions runs a full ephemeral Supabase stack (Postgres, Auth/GoTrue, PostgREST, Storage, Edge Runtime) inside `ubuntu-latest` CI runners.

## Layout

- `config.toml` — Supabase CLI v3 configuration for ephemeral CI runs (no secrets, no hosted project ref).
- `migrations/` — Schema-only SQL migrations. **Empty until Stage 0 is merged to `main` and the owner exports/reviews `20261228000000_baseline.sql`** from `fjlkhqjsxtobsajtsegc` via `.github/workflows/export-schema-only.yml`.
- `seed.sql` — Synthetic-only test fixtures (fake shops, products, accounts, customers, auth users). **Never put real business data here.**
- `tests/` — pgTAP tests run with `supabase test db` against the ephemeral stack.
- `functions/` — Edge Function source (e.g., `pos-pin-login` once captured without secrets).

## Safety Rules

- Never reset or push migrations directly to the shared Supabase test database from Stage 0 tooling.
- Never commit `data.sql`, `roles.sql`, PIN hashes, secrets, or real customer records.
- Never fabricate a baseline migration before reviewing the real schema-only export.

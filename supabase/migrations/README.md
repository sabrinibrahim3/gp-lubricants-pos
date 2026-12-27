# Migrations

This directory is intentionally **empty of SQL migrations** until the owner completes and reviews the manual schema-only export from the shared Supabase test database (`.github/workflows/export-schema-only.yml`).

Do **not** commit a fabricated baseline migration or any real business data rows.

Once reviewed, place the initial baseline schema here as:

```
00000000000000_baseline.sql
```

Follow-up schema changes must be added as new timestamped migrations; never rewrite an already-applied migration.

# Migrations

This directory is intentionally **empty of SQL migrations** until Stage 0 is merged into `main` and the owner completes and reviews the manual schema-only export from dev project `fjlkhqjsxtobsajtsegc` (`.github/workflows/export-schema-only.yml`).

Do **not** commit a fabricated baseline migration or any real business data rows.

Once reviewed (and after confirming the actual PostgreSQL major version), place the initial baseline schema here as:

```
20261228000000_baseline.sql
```

Follow-up schema changes must be added as new timestamped migrations; never rewrite an already-applied migration.

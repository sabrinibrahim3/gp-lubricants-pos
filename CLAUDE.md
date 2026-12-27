# CLAUDE.md — Engineering Instructions for GP Lubricants POS

This file defines mandatory rules for AI assistants (including Claude) and contributors working on `sabrinibrahim3/gp-lubricants-pos`.

## Project Direction

- **Continue the existing GP POS project** — do **not** rebuild everything from scratch.
- Preserve and reuse working V8 beta features, business logic, familiar interface, and the Money In / Money Out workflow wherever appropriate.
- Any new `/app/` work must be a **gradual, controlled improvement**: replace only calculations or components that are incorrect, unsafe, or unnecessarily complicated, backed by automated tests proving the improvement.
- **Do not delete previous versions or archived code** (`Lubricants-pos_v7.html`, `Lubricants-pos_v7.2.html`, `backups/`, paused document modules under `assets/`).

## Authoritative Specifications

- **GP POS Architecture v1.1** — *Pending commit:* verbatim approved document must be added to `docs/` (do not fabricate).
- **Implementation Contract v1.1** — *Pending commit:* verbatim approved document must be added to `docs/` (do not fabricate).
- Current working status: [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md).
- Operational launch principles: [`docs/PRODUCTION_OPERATIONS_AND_GO_LIVE.md`](docs/PRODUCTION_OPERATIONS_AND_GO_LIVE.md).

## Hard Safety Rules

1. **Branch discipline:** Work only on feature/stage branches (currently `stage-0-baseline`). Never push directly to `main` or modify GitHub Pages deployment (`.github/workflows/deploy-pos.yml`) without explicit owner approval.
2. **V7.5 immutability:** Never modify `Lubricants-pos_v7.html`. CI enforces its SHA-256 checksum via `tests/check-v7-checksum.mjs` and `tests/v7.5.sha256`.
3. **V8 beta protection during Stage 0:** Do not alter `Lubricants-pos_v8-beta.html` or existing business records while establishing the Stage 0 baseline.
4. **Shared Supabase test DB protection:** Never reset, truncate, or write migrations to the shared Supabase test project directly from Stage 0 tooling. Only manual, owner-reviewed, **schema-only** exports are permitted.
5. **Production isolation:** Do not create, connect to, or modify a production database until explicitly authorized after Stage 0 and acceptance gates pass.
6. **No laptop Docker requirement:** Database verification runs in ephemeral GitHub Actions runners (`ubuntu-latest`) using the **full temporary Supabase CLI stack** (Auth, PostgREST, Storage, Postgres, pgTAP) — not just bare PostgreSQL.
7. **Secrets & data hygiene:** Never commit or log database URLs, passwords, API service/secret keys (`sb_secret_*`, `SUPABASE_SERVICE_ROLE_KEY`), JWTs, PIN hashes, or real customer/business data rows. Use **synthetic data only** in `supabase/seed.sql` and `supabase/tests/`.
8. **No fabricated baselines:** Never invent a baseline migration or claim database/RLS/Auth/Storage tests pass before the real schema-only export has been committed and verified in CI.

## Repository Conventions

- Existing tests (must stay green):
  - `node tests/check-v7-checksum.mjs`
  - `node tests/validate-pos.cjs`
  - `node tests/test-document-excel.mjs`
  - `node tests/test-money-flow.mjs`
- Supabase CLI version is pinned in CI workflows (`3.8.0` via `supabase/setup-cli@v3`). CLI v3 targets local by default and requires `--remote` for hosted commands and `[local_smtp]` (not `[inbucket]`) in `supabase/config.toml`.
- Keep changes minimal, well-scoped, and ready for review via Pull Request.

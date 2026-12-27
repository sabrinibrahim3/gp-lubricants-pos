# CLAUDE.md — Engineering Instructions for GP Lubricants POS

This file defines mandatory rules for AI assistants (including Claude) and contributors working on `sabrinibrahim3/gp-lubricants-pos`.

## Project Direction

- **Continue the existing GP POS project** — do **not** rebuild everything from scratch.
- Preserve and reuse working V8 beta features, business logic, and the familiar interface wherever appropriate.
- **Money In / Money Out:** Preserve the familiar Money In / Money Out **interface and workflow**, while replacing its old client-side calculations (`gp-money-flow-math.js` / browser opening-balance math) with the authoritative server-side `rpt_account_statement(account, from, to)` function (never download full history to the browser; verify opening + in − out = closing per `F11` and `R3`).
- Any new `/app/` work must be a **gradual, controlled improvement**: replace only calculations or components that are incorrect, unsafe, or unnecessarily complicated, backed by automated tests proving the improvement.
- **Do not delete previous versions or archived code** (`Lubricants-pos_v7.html`, `Lubricants-pos_v7.2.html`, `backups/`, paused document modules under `assets/`).

## Authoritative Specifications

- **GP POS Architecture v1.1** (`docs/ARCHITECTURE.md`) — *Pending exact finalized file:* do not fabricate or substitute the v1.0 draft PDF.
- **Implementation Contract v1.1** (`docs/IMPLEMENTATION_CONTRACT.md`) — *Pending exact finalized file:* do not fabricate.
- Current working status: [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md).
- Operational launch principles: [`docs/PRODUCTION_OPERATIONS_AND_GO_LIVE.md`](docs/PRODUCTION_OPERATIONS_AND_GO_LIVE.md).

## Hard Safety Rules

1. **Branch discipline:** Work only on `stage-*` branches (currently `stage-0-baseline`). Never push directly to `main` or modify GitHub Pages deployment (`.github/workflows/deploy-pos.yml`) without explicit owner approval.
2. **Protected file immutability:** Never modify `Lubricants-pos_v7.html` or `.github/workflows/deploy-pos.yml`. CI enforces frozen SHA-256 fingerprints for both via `tests/check-protected-files.mjs` and `tests/protected-files.sha256`.
3. **V8 beta protection during Stage 0:** Do not alter `Lubricants-pos_v8-beta.html` or existing business records while establishing the Stage 0 baseline.
4. **Shared dev Supabase DB (`fjlkhqjsxtobsajtsegc`) protection:** Never reset, truncate, or write migrations to `fjlkhqjsxtobsajtsegc` from Stage 0 tooling. The manual export workflow (`.github/workflows/export-schema-only.yml`) requires secret `SUPABASE_DEV_DB_URL` validated against project `fjlkhqjsxtobsajtsegc`, runs read-only schema export only, and is run manually after merging Stage 0 into `main`.
5. **Production isolation:** Do not create, connect to, or modify a production database until explicitly authorized after Stage 0 and acceptance gates pass.
6. **No laptop Docker requirement:** Database verification runs in ephemeral GitHub Actions runners (`ubuntu-latest`) using the **full temporary Supabase CLI stack** (Auth, PostgREST, Storage, Postgres, Edge Runtime, pgTAP) — not just bare PostgreSQL.
7. **Secrets & data hygiene:** Never commit or log database URLs, passwords, API service/secret keys (`sb_secret_*`, `SUPABASE_SERVICE_ROLE_KEY`), JWTs, bcrypt hashes (`$2a$`, `$2b$`, `$2y$`), or real customer/business data rows. Use **synthetic data only** in `supabase/seed.sql` and `supabase/tests/`.
8. **No fabricated baselines or guessed DB versions:** Never invent `supabase/migrations/20261228000000_baseline.sql`, never guess/change `[db].major_version` before inspecting the actual exported `server_version_num`, and never claim database/RLS/Auth/Storage tests pass before the real schema-only export has been committed and verified in CI.

## Repository Conventions

- CI workflow: `.github/workflows/ci.yml` runs on pull requests to `main` and pushes to `stage-*` branches; stable branch-protection check name: **`CI Required`**.
- Existing checks (must stay green):
  - `node tests/check-protected-files.mjs`
  - `node tests/validate-pos.cjs`
  - `node tests/test-document-excel.mjs`
  - `node tests/test-money-flow.mjs`
- Standardized baseline migration name: `supabase/migrations/20261228000000_baseline.sql`.
- Supabase CLI version is pinned in CI workflows (`3.8.0` via `supabase/setup-cli@v3`). CLI v3 targets local by default, uses `--remote=<url>` for `db dump`, and requires `[local_smtp]` (not `[inbucket]`) in `supabase/config.toml`.
- Keep changes minimal, well-scoped, and ready for review via Pull Request.

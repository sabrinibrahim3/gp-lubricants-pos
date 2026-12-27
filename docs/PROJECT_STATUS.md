# GP Lubricants POS — Project Status

**Last updated:** 2026-12-27  
**Active branch:** `stage-0-baseline`  
**Current stage:** Stage 0 — Foundation (scaffolding in progress; **no real schema exported yet**)

## Guiding Strategy

- Continue the existing GP POS project — do **not** rebuild from scratch.
- Preserve V7.5 (`Lubricants-pos_v7.html`), working V8 beta features (`Lubricants-pos_v8-beta.html`), the Money In / Money Out workflow, and all archived versions under `backups/` and `assets/`.
- Future `/app/` work replaces only incorrect, unsafe, or unnecessarily complicated components/calculations, proven with tests.

## Stage 0 Checklist

| Item | Status | Notes |
| --- | --- | --- |
| Branch `stage-0-baseline` isolated from `main` | Done | `deploy-pos.yml` remains scoped to `main` only |
| `CLAUDE.md` and `.gitignore` | Done | Enforces safety, secrets, and dump hygiene |
| Verbatim **GP POS Architecture v1.1** | **Pending owner input** | Not present in repo/uploads/PRs; **not fabricated** |
| Verbatim **Implementation Contract v1.1** | **Pending owner input** | Not present in repo/uploads/PRs; **not fabricated** |
| Supabase folder structure & CLI v3 `config.toml` | Done | `supabase/config.toml`, `migrations/`, `tests/`, `functions/`, `seed.sql` |
| V7.5 SHA-256 checksum protection | Done | `tests/v7.5.sha256` + `tests/check-v7-checksum.mjs` |
| Manual schema-only export workflow | Done (not yet run) | `.github/workflows/export-schema-only.yml` — awaiting owner review & GitHub Secret |
| CI workflow (JS checks + full temporary Supabase + pgTAP) | Done | `.github/workflows/ci-stage0.yml` — database baseline checks explicitly report *pending export* until real schema is committed |
| Real schema-only baseline migration | **Blocked (owner action)** | Must be exported from shared test DB; **not fabricated** |
| Full RLS / Auth / Storage / accounting pgTAP suite | **Blocked (needs baseline)** | Waiting on real schema baseline export |
| `pos-pin-login` Edge Function source committed | Pending | Referenced by `Lubricants-pos_v8-beta.html`; not yet in repo |

## Environments & Safety Boundaries

- **V7.5 live fallback:** Frozen. Checksum-protected by CI.
- **V8.19.16 beta:** Unchanged during Stage 0 scaffolding.
- **Shared Supabase test DB:** Read-only future schema export only; never reset or modified by CI.
- **Production DB:** Not created and not accessed.

## Next Owner-Only Actions

1. Provide the finalized verbatim texts of **GP POS Architecture v1.1** and **Implementation Contract v1.1** so they can be committed to `docs/` without alteration.
2. Review `.github/workflows/export-schema-only.yml`.
3. Add a read-only connection string (recommended) as GitHub repository secret `SUPABASE_TEST_DB_URL` (never paste credentials into chat, issues, or source files).
4. Manually trigger **Export Schema Only (Manual)** (`workflow_dispatch`) from GitHub Actions targeting `stage-0-baseline`, review the downloaded artifact to confirm **zero data rows and zero secrets**, and commit the reviewed baseline migration under `supabase/migrations/`.
5. Confirm the shared test DB's PostgreSQL major version so `supabase/config.toml` (`[db].major_version`) matches it exactly.

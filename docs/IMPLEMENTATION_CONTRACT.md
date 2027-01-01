# GP POS — Implementation Contract for Antigravity (v1.1)

Version 1.1 FINAL (27 Dec 2026). Follow `docs/ARCHITECTURE.md` (v1.1 FINAL). This contract says **what to build, in what order, and how it is accepted.** If anything here conflicts with ARCHITECTURE.md or the code, stop and ask the owner.

## 1. Working rules (every stage)
1. One branch per stage, one pull request (PR) per stage. Never commit to `main`.
2. Do not touch `Lubricants-pos_v7*.html`, `backups/`, or `Lubricants-pos_v8-beta.html` (frozen).
3. Database changes = **new** files in `supabase/migrations/` named `YYYYMMDDHHMMSS_<name>.sql`. Never edit a migration that is already merged.
4. Every new or changed function ships with pgTAP tests in `supabase/tests/` named after the test IDs (`f01_sales_vs_collections.sql`, …).
5. Never run SQL writes, `db push` or `db reset` against the dev project `fjlkhqjsxtobsajtsegc` or production. `gp-pos-test` only when the owner says so.
6. No Docker on the owner's laptop. Database tests run in GitHub Actions only.
7. No new frameworks, build tools or runtime npm dependencies.
8. No secrets, passwords, customer data or data dumps in the repository.
9. Each PR description contains: what changed, migrations added, tests added and their result, screenshots for UI, risks, and the exact next step. Also update `docs/PROJECT_STATUS.md`.
10. Claude reviews every PR diff before the owner merges.

## 2. Definition of done (per stage)
- CI green on the PR (JS tests + `supabase test db`).
- All test IDs listed for the stage pass.
- `PROJECT_STATUS.md` updated.
- Claude review comments resolved; owner merges.

## 3. Stage 0 — Foundation (branch `stage-0-baseline`, 28–30 Dec)

No business logic changes in this stage.

| Task | Output | Notes |
|---|---|---|
| 0.1 Docs | `docs/ARCHITECTURE.md`, `docs/IMPLEMENTATION_CONTRACT.md`, `docs/PROJECT_STATUS.md`, `CLAUDE.md` | ✅ scaffold done (`d11cd95`); the two v1.1 files are committed verbatim in a docs-only commit |
| 0.2 Supabase folder | `supabase/config.toml`, `migrations/`, `tests/`, `functions/`, `seed.sql` | ✅ done; `[db].major_version` must be set to the version reported by the export before 0.4 |
| 0.3 Schema export workflow | `.github/workflows/export-schema-only.yml` (manual, typed confirmation) | ✅ done. Read-only; refuses any URL not belonging to `fjlkhqjsxtobsajtsegc`; secret `SUPABASE_DEV_DB_URL` (owner adds it); outputs `00_metadata`, `01_public_schema`, `02_private_schema`, `03_auth_storage_policies_and_triggers` as a 1-day artifact; blocks data rows, secrets and bcrypt hashes. Runnable only after the scaffold is merged to `main` |
| 0.4 Baseline migration | `supabase/migrations/20261228000000_baseline.sql` | built from `01` + `02` (+ extensions from `00`), unmodified except removing statements Supabase already creates; Claude reviews before commit |
| 0.5 Storage migration | `supabase/migrations/20261228000100_storage_dispatch_proof.sql` | bucket `gp-dispatch-proof` (settings from `00`) + the 3 storage policies from `03` |
| 0.6 Edge function source | `supabase/functions/pos-pin-login/index.ts` | copied from the Supabase dashboard; must read secrets only via `Deno.env.get` |
| 0.7 CI workflow | `.github/workflows/ci.yml` | ✅ done: jobs `js-checks`, `supabase-pgtap`, gate `CI Required`; never connects to any hosted project |
| 0.8 Smoke tests | `supabase/tests/s00_smoke.sql` + `supabase/seed.sql` | all business tables exist; RLS enabled on all; one cash sale via `pos_complete_sale` as a seeded test employee; same request twice = 1 sale (F7); one receipt with 2 allocations = 1 payment + 2 allocations (F4) |
| 0.9 Protected files | `tests/protected-files.sha256` + `tests/check-protected-files.mjs` | ✅ done: V7.5 HTML and `deploy-pos.yml`; CI fails on any change (O5). Updating a checksum requires owner approval in the PR |

Owner-only actions in Stage 0 (agent must not do them):
- Merge the Stage 0 scaffold PR to `main` (no deploy runs: `deploy-pos.yml` only triggers on the V7/beta HTML, `assets/`, `validate-pos.cjs` or itself).
- Add GitHub secret `SUPABASE_DEV_DB_URL` (Supabase → Connect → session pooler connection string).
- Run **Export Schema Only (Manual)** with confirmation `EXPORT_SCHEMA_ONLY`, download the artifact, send it to Claude for review.
- Create Supabase project `gp-pos-test`; later run `supabase link` + `supabase db push` to it.
- Turn on branch protection for `main`: PR required, status check **CI Required** required.

**Stage 0 is delivered in two PRs:**
- **PR 0a (scaffold + docs):** tasks 0.1, 0.2, 0.3, 0.7, 0.9. Acceptance: CI green; protected checksums pass; no hosted DB contacted.
- **PR 0b (baseline):** tasks 0.4, 0.5, 0.6, 0.8 on a new branch `stage-0b-baseline` from updated `main`. Acceptance: CI builds a fresh database from the migrations alone; `s00_smoke` passes; F4 and F7 pass on the current functions; protected checksums pass; no data in the repo.

## 4. Stages 1–5: migrations, dependencies, tests

Migration numbers are an order, not exact timestamps.

| Stage | Branch | Migrations (in order) | Depends on | Tests that must pass |
|---|---|---|---|---|
| 1 Identity & security (31 Dec–3 Jan) | `stage-1-identity` | 01 `user_locations` + `profiles.home_location` + helper `private.pos_can_post(location)` · 02 employee-based PIN credentials + modified `pos_pin_verify/attach`, Edge Function update · 03 drop legacy functions and document-builder objects · 04 revoke EXECUTE from PUBLIC/anon on all public.pos_* and private functions, explicitly including private.pos_issue_invoice(); grants to authenticated only where authorized · 05 append-only triggers on ledger tables · 06 `category`, `source_type`, `source_id`, `business_date` columns + Addis business-date helper | Stage 0 | P1–P6, s00 still green |
| 2 Finance (3–6 Jan) | `stage-2-finance` | 07 `accounts.kind` incl. `cash_in_transit`; banks as rows; payment methods from accounts · 08 `tax_rates` + sale tax snapshot + `fiscal_receipt_no` · 09 document numbers (invoice, receipt, deposit, refund, dispatch) · 10 `customer_ledger` + rewrite of credit postings · 11 `pos_complete_sale` v2 · 12 receipts v2: `pos_reverse_allocation`, `pos_reverse_receipt`, `receipt_reversals` · 13 `refunds` + `pos_refund` · 14 `pos_void_sale_reason` v2 (refund-or-credit settlement) · 15 `deposits`, `pos_deposit`, `pos_confirm_deposit`; `pos_transfer` limited to cash↔petty · 16 daily close v2, late-entry rule, `period_locks` + `pos_lock_month` · 17 `opening_batches` + opening functions | Stage 1 (06 for categories/dates) | F1–F18 |
| 3 Inventory (6–8 Jan) | `stage-3-inventory` | 18 `inventory.reserved_pieces` + CHECK constraints · 19 `stock_reservations` + `reservation_entries` + `pos_release_reservation` · 20 TR reservation inside `pos_complete_sale` · 21 `pos_dispatch_verified` v2 · 22 `pos_stock_receive` (supplier), `pos_stock_transfer` v2, `pos_stock_adjust` v2 with movement types and location rights | Stage 2 (11, 14) | I1–I9 (I8 via a two-connection CI script) |
| 4 Reports & UI (8–11 Jan) | `stage-4-reports-ui` | 23 `rpt_*` functions (6.2) with sections A/B/C · 24 `rpt_exceptions`, `rpt_drift_check` + scheduled nightly job · `app/` frontend: shop, warehouse (dispatch, receive), admin home + reports | Stages 2–3 | R1–R5, U1–U4, F12 via drift check |
| 5 Go-live (11–14 Jan) | `stage-5-release` | no schema changes unless a defect fix (own migration + test) · `app/config.js` for production | Stages 1–4 merged | O1–O5 and launch gates G1–G7 |

### Security test P7 — required during Stage 1 migration 04

- Explicitly `REVOKE EXECUTE ON FUNCTION private.pos_issue_invoice() FROM PUBLIC, anon;`, and review/revoke EXECUTE for **every other** `private.*` and `public.pos_*` function from PUBLIC/anon.
- P7 must assert `anon` cannot EXECUTE **any** function in `private` or whose name starts `public.pos_`, including `private.pos_issue_invoice()`.
- Only grant `authenticated` specific functions after role and location authorization is enforced in server-side code.
- The historical baseline intentionally retains pre-Stage-1 permissions. Do not alter the connected hosted database while creating/reviewing this migration.

## 5. Review protocol (Claude)
For each PR the owner sends Claude: the PR link or diff, the CI result, and `PROJECT_STATUS.md`. Claude checks: matches ARCHITECTURE.md · no edits to merged migrations · every function checks role + location · ledger rows written in the same transaction · tests cover the listed IDs · no secrets/data · V7.5 untouched. Claude replies **approve** or a numbered list of required changes.

## 6. Deferred (do not build before the pilot)
Credit notes/returns, bank statement import and matching, count sessions, transfers in transit, credit-limit override approvals, Excel export, PWA, Ethiopian calendar, document app, offline posting.
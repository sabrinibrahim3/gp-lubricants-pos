# GP Lubricants POS — Project Status

**Last updated:** 2026-12-29  
**Active branch:** `stage-0-baseline`  
**Current stage:** Stage 0 — Foundation (review revisions applied; **no real schema exported yet**)

## Guiding Strategy

- Continue the existing GP POS project — do **not** rebuild from scratch.
- Preserve V7.5 (`Lubricants-pos_v7.html`), `.github/workflows/deploy-pos.yml`, working V8 beta features (`Lubricants-pos_v8-beta.html`), and all archived versions under `backups/` and `assets/`.
- Preserve the familiar **Money In / Money Out** interface while replacing its old client-side calculations with the server-side `rpt_account_statement` function.
- Future `/app/` work replaces only incorrect, unsafe, or unnecessarily complicated components/calculations, proven with tests.

## Stage 0 Checklist

| Item | Status | Notes |
| --- | --- | --- |
| Branch `stage-0-baseline` isolated from `main` | Done | `deploy-pos.yml` remains scoped to `main` only and checksum-protected |
| `CLAUDE.md` and `.gitignore` | Done | Updated with `rpt_account_statement`, `SUPABASE_DEV_DB_URL`, `fjlkhqjsxtobsajtsegc`, and `20261228000000_baseline.sql` |
| Verbatim `docs/ARCHITECTURE.md` (v1.1) | **Blocked (owner input)** | Uploaded `ARCHITECTURE.md.pdf` is **v1.0 (DRAFT — not approved)**, not finalized v1.1; **not committed or reconstructed** |
| Verbatim `docs/IMPLEMENTATION_CONTRACT.md` (v1.1) | **Blocked (owner input)** | File not provided; **not reconstructed** |
| Supabase folder structure & CLI v3 `config.toml` | Done | `supabase/config.toml` (`major_version` left unchanged until real export verifies it) |
| Protected file SHA-256 checksums | Done | `tests/protected-files.sha256` + `tests/check-protected-files.mjs` cover both `Lubricants-pos_v7.html` and `.github/workflows/deploy-pos.yml` |
| Manual schema-only export workflow | Done (not yet run) | `.github/workflows/export-schema-only.yml` uses `SUPABASE_DEV_DB_URL` validated for `fjlkhqjsxtobsajtsegc`, verified CLI `3.8.0` syntax, bcrypt hash detection, and 1-day artifact retention; run manually **after merge to `main`** |
| CI workflow (`ci.yml`) | Done | Triggers on PRs to `main` and pushes to `stage-*`; stable required check **`CI Required`** |
| Real schema-only baseline (`20261228000000_baseline.sql`) | **Blocked (owner action)** | Export from `fjlkhqjsxtobsajtsegc` after Stage 0 merge; verify actual PostgreSQL major version first |
| Full RLS / Auth / Storage / accounting pgTAP suite | **Blocked (needs baseline)** | Waiting on real schema baseline export |
| `pos-pin-login` Edge Function source committed | Pending | Referenced by `Lubricants-pos_v8-beta.html`; not yet in repo |

## Environments & Safety Boundaries

- **V7.5 fallback (`Lubricants-pos_v7.html`):** Frozen. SHA-256 checksum-protected by CI.
- **Deploy workflow (`.github/workflows/deploy-pos.yml`):** Frozen. SHA-256 checksum-protected by CI.
- **V8.19.16 beta:** Unchanged during Stage 0 scaffolding.
- **Dev Supabase DB (`fjlkhqjsxtobsajtsegc`):** Read-only future schema export only; never reset or modified by CI.
- **Production DB:** Not created and not accessed.

## Next Owner-Only Actions

1. Provide the **finalized** markdown files for `docs/ARCHITECTURE.md` (v1.1) and `docs/IMPLEMENTATION_CONTRACT.md` (v1.1) so they can be committed verbatim without modifying wording.
2. Have Claude review the revised `stage-0-baseline` branch and merge the PR to `main` once approved.
3. Configure GitHub branch protection on `main` requiring status check **`CI Required`**.
4. Configure repository secret `SUPABASE_DEV_DB_URL` (pointing to dev project `fjlkhqjsxtobsajtsegc`, ideally using a read-only role; never production and never pasted in chat/code).
5. After merge to `main`, manually trigger **Export Schema Only (Manual)** (`workflow_dispatch`) with confirmation `EXPORT_SCHEMA_ONLY`, inspect the 1-day artifact for zero data rows / zero secrets / zero bcrypt hashes, note the detected PostgreSQL major version before setting `[db].major_version`, and commit the reviewed baseline as `supabase/migrations/20261228000000_baseline.sql`.

## PR #3 — Approved scope exception for isolated UI preview (2026-12-29)

- **Exception to sequence:** The owner has authorized preparing an isolated, browser-visible mock interface before Stage 0b, solely for UI review. This is an exception to the implementation order, not a declaration that Stage 0b is complete. Merge remains subject to PR approval and checks.
- **Exception to protected deployment workflow:** PR #3 changes `.github/workflows/deploy-pos.yml` only to include the `app/**` trigger and copy the new `app/` preview into the GitHub Pages site. The updated workflow fingerprint is pinned in `tests/protected-files.sha256`. Existing V7.5, beta, index, asset and backup code remains unchanged.
- **Preview is NOT Stage 4:** `/app/` is mock-only, with fictitious customers and sample amounts, no Supabase/database connection, authentication, persistent storage or financial posting. It must not be used for business transactions or interpreted as the production Stage 4 app.
- **Next implementation priority:** **Stage 0b (real database baseline)** remains the next priority after this narrowly scoped preview work, when the owner resumes database tasks. No real schema baseline has been exported yet.
- **Stage 4 safeguard:** Replace/remove `app/js/mock.js` when implementing the real production app, and add a release-blocking test that ensures demo fixtures do not ship to production.

## PR #5 — Reconciliation-first browser workspace (2026-12-31)

- **Status:** Draft PR for review; NOT a live, persistent POS release. All new records stay in browser session memory and are lost after refresh.
- **Purpose:** Owner requested simplified real-looking forms (without fictional customer data) plus separate sales, stock receipts, old invoice collections, cash, banks, expenses, pending deposits, tranche evidence, daily cash closing and week/month/quarter/year/custom reports.
- **Warehouse control:** A named warehouse employee enters receipts and prepares dispatch; in production the authorized admin controls setup, adjustments, permissions and deposit/stock approvals.
- **Evidence:** Photo, customer, employee, location, plate, waybill and positive quantity are required to create a **session-only tranche**. The photo is shown/printable in the current page but is **not uploaded, preserved or an approved dispatch**.
- **Accounting:** Session calculations tested against 1,000 cartons received, 500 sold, 50M ETB sales; account holders and banks are labels requiring owner verification. Pending deposits remain in transit until matched, never automatic bank receipts.
- **No legacy changes:** V7.5, V8 beta, deployment workflow, archived backups and Supabase data remain unchanged.
- **Next priority:** Stage 0b real schema baseline, then authenticated/atomic transaction posting, approved opening balances, RLS, audit log, protected photo storage, VAT/withholding validation, backups and real statements. Production switch is not authorized by this PR.
- **Review checklist:** Claude validates bank/cash semantics, customer-credit separation, photo requirements, privacy of the public page, print behavior, tests and the narrow preview scope before owner merge.

## PR #5 follow-up — Admin-owned master data (2026-12-31)

- Products: dynamic admin-managed catalog with the earlier beta's five packaging families; authoritative product SKUs/prices still need approval/source data.
- Customers: Admin registers Big/Cash and Credit; shop sales select customer type and registered customer. No shop customer-edit control.
- Warehouse: receiving, transfer and product setup restricted to Admin workspace; shops may only prepare requests (no live dispatch).
- Deployment: only official GitHub Pages `/app/` after approved PR+CI. No third-party preview domains. These are front-end-only restrictions, not authentication.

## Stock workbook review (2026-12-31)

- Latest owner-provided snapshot file: `Stock_3-12-2026 (2).xlsx`, dated **2026-12-03**.
- 35 grade+packaging records, 4 stated locations: Shop 1, Shop 2, Sedil, Store 2.
- Public app code adds product identifiers and packaging descriptions only. Exact physical quantities are supplied separately to owner as a private local JSON import, with row validation; no confidential inventory data committed to public repo.
- Snapshot is not a live count nor approved Jan 2027 opening. Flag packaging assumptions and ATF labeling for review before authorization.

## Preview audit fixes — Claude C1/C2/C3 (2026-12-31)
- **C1 credit:** Limit zero blocks any new unpaid sale. Include existing approved customer debt (as available in session) plus other session unpaid invoices and the proposed unpaid amount. Pure helper and regression tests added. Production must evaluate the real ledger atomically on the server.
- **C2 stock:** Removed the misleading total that summed piece/carton/pail/drum counts. Reports show product-specific quantities only; mixed stock formats must not be added.
- **C3 unit selection:** Sale form explicitly chooses individual units or a full pack (where `pieces_per_pack > 1`); entered pack quantity is converted to individual stock pieces while price is per selected selling unit. Tested 4-piece and 12-piece pack conversions.
- A browser navigation/refresh warning now appears when there are unsaved session records; there is still no persistence or authenticated ledger.
- **C4 and C5 pending owner review:** Decide if public preview can show bank holder labels; verify Nova classification, GL-5 product packaging and Bi-Fluid `0.25ml` text against source before approving master data.
- This is strictly a UI-test fix. **Stage 0b schema-only export is not complete; opening balances remain unauthorized.**

## Stage 0b — connector-based read-only schema inventory (2027-01-01)

- Direct metadata queries against existing dev Supabase project `fjlkhqjsxtobsajtsegc` succeeded without database writes or GitHub database credentials. Findings documented in `docs/STAGE_0B_READONLY_INVENTORY.md`.
- Verified PostgreSQL 17.12, 24 public and 6 private tables, 33 database functions, 24/24 public tables RLS enabled, 20 public schema policies, 13 noninternal triggers (scoped), private dispatch-proof storage bucket, active PIN Edge Function.
- **Stage 0b is PARTIAL, not complete:** schema-only DDL and exact production baseline migration are still missing. Original GitHub schema export failed due to unconfigured `SUPABASE_DEV_DB_URL`; connector read-only metadata access does not create or fill that GitHub secret.
- No dev/prod changes, opening balances, migrations or Tally imports. Exact next step: safely acquire reviewed DDL, reconcile architecture exclusions, and test a baseline migration in ephemeral CI before production integration.

## Stage 0b reconstruction candidate — 2027-01-01

- Existing 36 migration statements were found through read-only Supabase catalog access. Draft branch `stage-0b-baseline-prep` contains 22 exact operational migrations squashed into a CI-only baseline candidate; 14 later document-builder migrations intentionally excluded.
- Isolated CI uses PostgreSQL 17 and runs 37 additional pgTAP assertions, including six source function fingerprints. Results must be reviewed; Stage 0b is not complete until successful replay, explained differences, and owner/Claude sign-off.
- No live Supabase SQL writes, credential resets, approved January balances or production deployments.

## Stage 1 migration 01 — draft isolated implementation (2027-01-01)

- **Baseline Stage 0b:** PR #9 approved after full scoped SHA-256 parity and merged as commit `4518b54f578207497d5e6fbe4421afe9f4fff338`.
- **Stage 1 PR A (migration 01 only):** branch `stage-1-identity` adds `public.user_locations`, `profiles.home_location`, transition-compatible roles and `private.pos_can_post(location)`, with dedicated pgTAP P1/P3 and helper-only P7 checks.
- Existing `admin`/`employee` logins and the former posting RPCs are preserved; **the new roles cannot use legacy posting functions until follow-up Stage 1 migrations integrate authorization**. This is intentionally a backend-only PR; no frontend or hosted database writes.
- Full P7 restriction of all `public.pos_*` and `private.*` functions is **deferred to Stage 1 migration 04**; current historical `private.pos_issue_invoice()` anon grant remains tracked as an open finding.
- `gp-pos-test` must be created and approved separately before test project migrations or authenticated browser testing. Source `fjlkhqjsxtobsajtsegc` remains read-only. Opening balances are **not approved**.

- Stage 1 migration 01 rebased onto the current approved main after interface-plan PR #12 merged; the previous draft PR #11 is superseded by its fresh-base PR.

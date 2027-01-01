# Stage 0b — passwordless baseline preparation (2027-01-01)

**Status: IN PROGRESS / NOT APPROVED FOR PRODUCTION.**
This branch includes a **reconstructed operational SQL baseline candidate**, exact source fingerprints and PostgreSQL 17 isolated CI checks. The candidate has passed its initial replay but comprehensive parity and review must pass before merging. No existing Supabase project was modified.

## Newly established direct evidence

- Existing Supabase project `fjlkhqjsxtobsajtsegc` runs PostgreSQL **17.12**.
- The `supabase_migrations.schema_migrations` catalog has **36 applied migrations**, and **all 36 retain original `statements` arrays with nonempty SQL text** (36 entries total). This means we can recover exact original SQL *read-only*, without guessing implementation details or resetting the database password.
- Evidence manifests:
  - `docs/stage0b-source-fingerprints.json`: migration-source SHA-256 hashes, 33 current function-body hashes, 20 public policy hashes, 30 table-column hashes.
  - `docs/stage0b-secondary-fingerprints.json`: 42 index hashes, 104 constraint hashes, 13 trigger hashes, current table grants, 3 Storage policy hashes, extension list.
- Fingerprint collection uses only `SELECT` and PostgreSQL metadata/catalog functions; **no DML, DDL, row dumps, private credential values or passwords**.
- All 24 currently exposed application tables under `public` have RLS enabled. This does **not** prove authorization correctness.
- Known security finding to test in Stage 1: `anon` presently has EXECUTE privilege on `private.pos_issue_invoice()`. It is not a production authorization model; review and revoke in a subsequent controlled migration.
- Existing `products` has `piece_price_cents` and `carton_price_cents`; `invoice_sequences` and unique request keys already exist.

## Source SQL recovery and public-repository review

The repo is **public**. The 22 recovered operational migrations **have been committed to this unmerged draft PR** after a pattern-based scan for secrets, real data and password hashes. Claude also reviewed the candidate and did not identify secrets. The remaining 14 document-builder migrations are not committed because they are outside the approved target architecture. A security review is still required before merging privileged function code into the public default branch.

The initial local PostgreSQL 17 replay and 001 pgTAP checks passed in PR #9's original CI run. Exact operational parity was **not** established by 001 alone: 002 now checks all scoped source definitions. Both successful CI and Claude approval are required.

## Testing and remaining work

- `supabase/config.toml` uses `major_version = 17` **only for temporary local/CI**; this does not upgrade the existing Supabase project.
- `tests/test-stage0b-manifest.cjs` checks fingerprint structure, completeness of captured sections, and the known excessive privilege. It does **not** compare a rebuilt database to the source.
- CI must start a fresh PostgreSQL 17 stack successfully before approving even this preparation PR. The existing 000 smoke test checks the platform; 001 checks sampled operational structure; new 002 checks the operational structural fingerprint catalog. These do **not** substitute for required F4/F7 business transaction tests.
- **Stage 0b baseline PR still requires:** new 002 parity test to pass in temporary PostgreSQL 17, all discrepancies to be explained, business smoke tests F4/F7 and authorization tests in an isolated environment, and Claude review. The operational SQL was recovered exactly; the full source also contains excluded document-builder objects.
- Future business changes (customer ledger, in-transit deposits, warehouse roles, ledger reservations, document-builder exclusion) must be migrations **after** the trusted baseline, not inferred changes in this read-only stage.
- **No January 2027 opening balances have been approved.**

## Safety gate

Do not merge any change that silently applies old migrations to the connected source project. Do not include private PIN hash rows, credentials, live bank/customer/sales data, document branding payloads or unreviewed raw private functions in the public repository.

## Operational replay candidate now included (unmerged)

- `supabase/migrations/20261228000000_baseline.sql` concatenates **22 exact migration statements** from the 2026-12-10 to 2026-12-22 source history, in their original chronological order, with source labels preserved. The SQL was not invented or manually rewritten.
- Source safety review scanned the entire 91 KB SQL payload for embedded PostgreSQL credentials, Supabase secret keys, PIN/bcrypt hashes, imports of auth user data, Storage object rows, host file access and role manipulation; **no matching patterns were detected**. It contains schema/function definitions and historical static setup rows for shops and account identifiers, but no business balances or customer records.
- Later **14 document-builder migrations are excluded**, as approved in the architecture; this intentionally is not a byte-for-byte replay of the entire source database. Their legacy tables remain untouched in the hosted database.
- `supabase/tests/001_gp_operational_baseline.test.sql` is a 37-assertion pgTAP test checking the 18 operational public tables, private PIN table presence (not data), RLS, important constraints, function existence and 6 source function hashes.
- **CI replay and fingerprint match must pass before this PR can be approved.** Old `pos_pin_credentials` migration recreates an empty role-only verifier table in CI, not real PIN hashes.
- This draft must be reviewed for privilege exposure before merging to the public repository's default branch. The current source project receives **zero database changes**.

## Explicit exclusion registry (scoped baseline parity)

**The source includes 24 public tables and six private tables. Operational parity includes 18 public POS tables and the private PIN verifier table.** The following objects are intentionally excluded from the operational target:

**Six public document-builder tables:**
- `public.pos_document_bank_presets`
- `public.pos_document_branding`
- `public.pos_document_company_sequences`
- `public.pos_document_drafts`
- `public.pos_document_sequences`
- `public.pos_document_term_presets`

**Ten document-builder functions** (includes two overloads of `pos_document_create`):
- `public.pos_doc_bank_preset_delete`, `public.pos_doc_bank_preset_list`, `public.pos_doc_bank_preset_save`
- `public.pos_doc_bank_presets_touch`, `public.pos_doc_term_presets`
- `public.pos_document_branding_save`, `public.pos_document_create` (2 overloads)
- `public.pos_document_pdf_letterhead_save`, `public.pos_document_save`

**Five private document backup tables:**
- `private.pos_doc_branding_pre_repair_20261223`
- `private.pos_doc_cross_company_bank_backup_20261225`
- `private.pos_doc_letterheads_before_reset_20261225`
- `private.pos_doc_stamp_backup_before_semira_repair_20261224`
- `private.pos_document_nova_duplicate_pdf_backup_20261225`

**Three document-table policies**, excluded alongside their parent tables:
- `public.pos_document_bank_presets.doc_bank_presets_admin`
- `public.pos_document_branding.pos_document_branding_admin_read`
- `public.pos_document_drafts.pos_admin_docs_read`

**Document-related triggers and index/constraint definitions:** `pos_doc_bank_presets_touch` on `public.pos_document_bank_presets`; all document-table indexes and constraints. No operational `public` table is excluded.

**Storage:** The source has three `storage.objects` policies named `gp_proof_upload`, `gp_proof_read`, `gp_proof_delete_orphan`; **all three are included** in parity. The historical migration `gp_pos_invoice_numbers_and_dispatch_proof` creates the `gp-dispatch-proof` bucket and its original policies. Document-builder migrations add document branding and bank-related storage; their policy and bucket definitions were not yet independently proven harmless and must be inspected before approval. Supabase-managed built-in Storage triggers are supplied by the isolated Supabase stack; they are not a GP migration target.

**Dependencies:** The 22 included migrations recreate all 23 source operational functions (20 `public`, 3 `private`), and operational RLS policies. The new 002 test will detect differences in their definitions or grants; document schema objects themselves are not required by any operational function identified so far. A separate static-code reference scan should confirm none of the operational frontend API calls depend on excluded document tables or document functions. Legacy document-builder UI is intentionally outside the approved target production scope.

**Security:** `private.pos_issue_invoice()` currently grants `anon` EXECUTE in the source. The baseline reproduces this historical flaw; Stage 1 migration 04 must explicitly revoke it and P7 must prove `anon` cannot execute `public.pos_*` or `private.*`.

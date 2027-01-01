# Stage 0b — passwordless baseline preparation (2027-01-01)

**Status: IN PROGRESS / NOT APPROVED FOR PRODUCTION.**
This branch documents verified source fingerprints and switches **isolated test runtime only** to PostgreSQL 17. It does **not** contain a reconstructed SQL baseline. No existing Supabase project was modified.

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

## Why exact SQL is not yet committed

The repo is **public**. Some original migration scripts define private PIN verifiers, privileged functions, and historical document repair actions; raw migrations have not been reviewed for secret literals or confidential content. An unreviewed migration history **must not** be bulk committed into `supabase/migrations/`, and historical document-builder migrations are explicitly outside the approved target architecture.

Without exact, reviewed DDL and successful replay, neither source fingerprints nor a matching local major version constitute a rebuilt baseline. Avoid a misleading success claim.

## Testing and remaining work

- `supabase/config.toml` uses `major_version = 17` **only for temporary local/CI**; this does not upgrade the existing Supabase project.
- `tests/test-stage0b-manifest.cjs` checks fingerprint structure, completeness of captured sections, and the known excessive privilege. It does **not** compare a rebuilt database to the source.
- CI must start a fresh PostgreSQL 17 stack successfully before approving even this preparation PR. Current pre-baseline pgTAP remains a platform smoke test, not POS transaction testing.
- **Stage 0b baseline PR still requires:** carefully reviewed, secret-free operational SQL from the exact migration history; replay in temporary PostgreSQL 17; schema/function/policy/index/constraint/grant fingerprint comparison against the captured source (or an explicitly scoped target baseline with justified exclusions); proper authorization tests; Claude review.
- Future business changes (customer ledger, in-transit deposits, warehouse roles, ledger reservations, document-builder exclusion) must be migrations **after** the trusted baseline, not inferred changes in this read-only stage.
- **No January 2027 opening balances have been approved.**

## Safety gate

Do not merge any change that silently applies old migrations to the connected source project. Do not include private PIN hash rows, credentials, live bank/customer/sales data, document branding payloads or unreviewed raw private functions in the public repository.

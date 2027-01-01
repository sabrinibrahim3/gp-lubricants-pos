# Stage 0b — Read-only Supabase structure inventory

**Status: PARTIAL — schema discovery verified, complete DDL/migration NOT exported or approved.**

**Checked:** 2027-01-01. **Source:** connected Supabase project `fjlkhqjsxtobsajtsegc` using metadata-only read queries and documented read-only connector actions. No database changes, row-level business-data export, secret handling, or production migrations.

## Verified inventory

| Object | Finding |
|---|---|
| PostgreSQL | Server version 17.12 |
| Ordinary tables in `public` | 24 |
| Ordinary tables in `private` | 6 |
| Database functions in `public` | 30 |
| Database functions in `private` | 3 |
| Public-schema RLS coverage | 24/24 ordinary tables have RLS enabled |
| `public` policies | 20 policy definitions (some SELECT, one ALL) |
| Auth/storage/private policies and grants | Require complete DDL review; policy count scoped to public/private/auth/storage was 23 |
| Noninternal triggers across public/private/auth/storage | 13 |
| Installed extensions | 5 |
| Storage | One private bucket, `gp-dispatch-proof` |
| Edge Functions | `pos-pin-login` active (version 1) |
| Applied Supabase migrations | Migration history exists in the dev environment, including POS V8, invoices/dispatch, customer receipts and documents |

## Structure confirmed to exist

`public.locations`, `profiles`, `customers`, `products`, `inventory`, `stock_movements`, `accounts`, `account_transactions`, `sales`, `sale_items`, `payments`, `customer_receipts`, `receipt_allocations`, `tranche_dispatches`, `tranche_dispatch_items`, `daily_closes`, `audit_logs`, `invoice_sequences`.

The development database also contains older **document-builder objects** that the approved architecture excludes from the new production schema. The existing `public` schema has privileged POS posting functions; their SQL source, ownership, grants, search paths and server-side role checks must be reviewed before reuse. **RLS being enabled is not proof that role isolation or posting authorization is correct.**

## Architecture differences to resolve from the verified database

- Existing `products` already has **`carton_price_cents`, `piece_price_cents`, `pieces_per_pack`**. New app must use the authorized product and price source, not one mock price.
- Existing `accounts.kind` permits `bank`, `sales_cash`, `petty_cash`, `safe`; the target architecture requires **`cash_in_transit`**, bank-holder classification and approved separate company treatment. Nova is an **external company associated with Aman**, not a bank.
- Existing `profiles.role` permits `admin`/`employee`; the target architecture requires per-employee roles and location permissions.
- Existing `inventory` includes `quantity_pieces` but the target needs reserved quantity and an append-only reservation ledger.
- Existing `sales` and `pos_complete_sale` exist. Production must retain and safely modify verified posting functions with idempotency, customer ledgers, invoice/receipt allocations and business-date controls.
- Legacy dispatch/void/payment functions exist in dev; the approved architecture explicitly excludes them from a fresh production schema.
- Opening balances are still **NOT APPROVED**. The December 3 stock workbook is historical, not an authorized January opening snapshot.

## GitHub export workflow blocker

GitHub workflow `Export Schema Only (Manual)` run #2 stopped at **Validate SUPABASE_DEV_DB_URL** because the repository secret was not configured. No connection or database modification occurred. GitHub connector access **cannot set that Actions secret**. A successful connector metadata query is not a substitute for the exact PostgreSQL schema-only DDL.

## Next gate before Stage 0b can be complete

1. Obtain and privately review schema-only **public and private DDL**, relevant auth/storage policy and trigger DDL, extension/server metadata, function bodies/grants, and Edge Function source. Do **not** publish unreviewed SQL, credentials, password hashes or business data to a public repo.
2. Compare against `docs/ARCHITECTURE.md`; record baseline exclusions (document builder and legacy unsafe functions) explicitly.
3. Produce a reviewed, reproducible baseline migration in a **separate PR**, with a fresh-CI database smoke test; do not claim completeness until it passes.
4. Keep the existing dev Supabase database read-only; do not write, reset, link a production project, or approve opening balances as part of discovery.

**This document is structure metadata, NOT an import, schema dump, migration, or authorization for production.**

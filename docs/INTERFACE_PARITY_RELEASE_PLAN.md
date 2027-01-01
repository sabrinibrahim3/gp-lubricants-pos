# GP Lubricants POS — Existing Feature Parity, Architecture & Safe Release Plan

**Design for owner review.** 2027-01-01. No change to source POS or hosted database. Stage 0b PR #9 was approved and merged; application authentication and posting still require their own tested Stage 1–5 releases.

## Primary principle

Restore the familiar V7.5/V8 experience in `/app/`, **not** a second independently implemented POS backend. `/app/` becomes an accessible, responsive shell around the approved centralized Supabase posting/report functions. UI cannot invent stock, posted money, sales numbers, customer balances or account balances.

## Required pages and behavior

| Staff role | Page / capability | Feature parity acceptance | Server-side authority / rollout gate | Scope |
|---|---|---|---|---|
| Shop 1 / Shop 2 | Home | Available stock, last sales, cash at shop, prominent action tiles | Per-location RLS; no global customer/bank disclosure | Pilot |
| Shop | New sale | Walk-in or named Big/Credit; pack or piece; price, **current VAT 15% and withholding 2% behavior retained pending accountant written confirmation (launch gates G1/G2)**, split cash/bank/credit; invoice number, **fiscal receipt number for VAT sales**, print/PDF | `pos_complete_sale` v2; one idempotent request per action, atomic ledger posting; fiscal compliance sign-off | Pilot |
| Shop | Stock availability | Search by product, pack size and all authorized locations, no mixed carton/piece totals | Warehouse permission and piece-based server projection | Pilot |
| Shop | Tranche request | Shop creates the tranche sale and **reserves stock only**; displays request status and warehouse handoff | Server-side atomic sale/reservation; **shop staff cannot dispatch warehouse stock** | Pilot |
| Warehouse staff | Tranche dispatch | Warehouse reviews reserved stock and dispatches the approved quantity; employee identity, driver, plate, waybill and dispatch photo are mandatory | `pos_dispatch_verified` v2, location authorization, private proof and atomic stock release | Pilot |
| Shop | Receive customer payment | Customer advance/unallocated payment, invoice allocation, partial repayment, running statement | Customer ledger, allocation and receipt RPCs (no double count) | Pilot |
| Shop | Deposit / cash | Cash to bank, depositor/slip, pending vs confirmed, cash in transit | Deposit ledger and bank confirmation functions | Pilot; transfers in transit post-pilot |
| Shop | Expenses / petty | Petty cash transactions, cash balance, printable details | Authorization and append-only ledger | Pilot |
| Shop | Close Day | Expected vs counted cash, discrepancy reason, date, reprint | Shop-only daily close, locked month rules | Pilot |
| Shop | Reports | Date range: sales vs collections, payment split, invoice details, stock statement without prices, printable PDF | Server-side reports by business timezone Africa/Addis_Ababa | Pilot |
| Admin | Home | Clickable compact navigation; concise balances, stock exceptions, receivables, daily activity | Authenticated owner/manager aggregation | Pilot |
| Admin | Banks & accounts | Bank/holder/location differentiation, balance, clickable transaction statement, print, period filters | Authenticated account-ledger reports; Nova classified as external company, **not bank** | Pilot |
| Admin | Customers | Add/edit Big/Credit; limits, advances, invoice allocation, running statements; no manual credit-limit override | Authorized customer management, credit-limit rules | Pilot; credit-limit override post-pilot |
| Admin | Products | Add/edit product and packaging; separate carton and piece prices | Audited product settings; effective-dated price history deferred | Pilot; effective-date price history post-pilot |
| Admin / Warehouse | Stock | Available first; product/location quantities, authorized transfers, supplier receipts and exception reporting | Server-validated movement and reservation ledger | Pilot; count sessions, returns/credit notes and transfers in transit post-pilot |
| Admin | Staff & audit | Individual identities; assign locations and roles; filter audit trail | Stage 1 personal auth, least-privilege permissions | Pilot |
| Admin | Reports/reconcile | Sales / customer collections / internal money flows separated; day/month/quarter/year; stock & financial exceptions | Drift checks, account transactions, detailed statements | Pilot |

## Current /app/ limitations

The existing GitHub Pages `/app/` has an attractive **session-only** prototype with role selector, new sale, tranche, payment, money flow, stock, deposit, closing, admin and reports. It is not authenticated. Data entered in it disappears on refresh; the role selector is not authorization. Never use it for real sales or customer data, and do not claim production readiness.

## Target frontend folder layout (plain HTML + JavaScript)

```
app/
  index.html                  # accessible shell, login/session states, home
  config.js                   # publishable public key + environment; no secrets
  js/auth.js                  # Supabase user session & individual employee identity
  js/api.js                   # one place for RPCs, idempotency keys, server paging
  js/ui.js                    # shared formatting, confirmations, notices, invoice print
  js/shop/{sales,payments,closing,deposit}.js
  js/warehouse/{availability,dispatch,receipts,transfer}.js
  js/admin/{home,customers,products,accounts,reports,staff}.js
  css/app.css
```

**Do not** rewrite existing atomic SQL posting functions in browser JavaScript. Existing modules may be extracted gradually from `app/js/main.js` with behavior tests, not by duplicating math.

## Smart deployment / staging

1. **Immutable protections:** never edit `Lubricants-pos_v7.html`, `index.html` V7.5, or `Lubricants-pos_v8-beta.html`. Continue independent Pages deployment of old assets.
2. **Draft PR per cohesive milestone:** changes to `/app/` get `stage-ui-*` branches, screenshots for phone and desktop, role-based E2E smoke tests, protected checksum tests and `CI Required` green. `stage-ui-parity-design` is a docs-only planning PR.
3. **Reviewable app URL:** once an approved PR merges, show changes at the official GitHub Pages `/app/` URL with a cache-busting version query. No ZIP/PowerShell. For pre-merge previews, use CI preview artifacts or GitHub Pages isolated preview path *only after an explicit workflow implementation*; do not promise a preview path that is not deployed.
4. **Environments (strict binding):** **`/app/` connects only to the NEW `gp-pos-test` Supabase project until Stage 5**; source Supabase `fjlkhqjsxtobsajtsegc` remains read-only for schema inspection and receives **no postings, even for preview**; isolated CI PostgreSQL 17 verifies migrations. The **production `app/config.js` endpoint/key must be added only at Stage 5 go-live** after required sign-offs. No source-project API URL or keys in the preview config.
5. **Backend promotion:** only approved migrations are applied to the dedicated test project. Reconcile stock, tax, credit, bank cash, deposits and statement invariants against synthetic fixtures, then approve a separate production release. Schema changes, release gating and rollback steps must be documented.
6. **Safety flags:** UI must display the actual environment (preview/test/production) and disable posting when no authorized live backend is configured. Never silently fall back to local session storage when posting supposedly succeeded.
7. **Performance:** indexed server-side keyset paging, debounce product search, small payloads, only refresh affected views and every 60 seconds while visible, no full-history download, mobile print/export supported.
8. **Deployment gates:** approved opening balances + backup/restore test + personal employee access + role tests + one-shop pilot + bank/stock reconciliation + report totals + receipt/PDF tests. Date-based deadlines alone never authorize production.

## Implementation sequence after Stage 0b

- **Milestone A — Authentication foundation (Stage 1):** migration 01 user_locations/profiles, then 02 personal PIN, 04 grants/RLS, tests P1/P3/P7. Build login screen but do not expose posting until authorization proven.
- **Milestone B — Shop daily workflow:** products/stock lookup, walk-in/credit sale and print, payment/allocations, close day, then deposits and expenses. One vertical slice at a time, each with synthetic integration tests.
- **Milestone C — Inventory & dispatch:** reservations, warehouse receipts/transfers, photo-proof dispatch and stock variance.
- **Milestone D — Admin/owner dashboard:** bank accounts, cash & petty, customer statement, sales/collections/reconciliation, export/print.
- **Milestone E — One-shop pilot:** approved opening batches, controlled deployment, signed reconciliation checks and rollback.

## Pilot versus post-pilot scope

The table's **Scope** column is authoritative: pilot features must pass their applicable tests and launch gates before one-shop use. **Post-pilot** features include returns/credit notes, stock count sessions, transfers in transit, manual credit-limit override and effective-date price history (Implementation Contract §6). These are not deadlines or blockers for the initial pilot. Tax/fiscal requirements are launch blockers until accountant confirmation G1/G2.

## Explicit non-goals

No Tally history import before pilot, no document builder, no offline posting, no combined-total inventory quantities across mixed pack sizes, no fabricated real customer/bank balances, no undocumented direct table writes from browser.

**Acceptance:** Owner recognizes the former V7.5 feature workflows, yet every persisted operation is authorized, transactional, auditable and reconcilable. The V7/beta versions remain operational and byte-identical.

# GP Lubricants POS — Reconciliation-first acceptance contract (2026-12-31)

## Scope and status
This document defines the owner-requested workflow and test criteria. The `/app/` work in this PR is **session-only**: no Supabase posting, no cross-device persistence, no actual bank/stock confirmation, no authorization. Do **not** enter confidential customer information or use it for real shop transactions.

Production go-live requires completion/review of Stage 0b real schema baseline, database permissions and migrations, posted-ledger and transaction tests, real account setup, approved opening balances, audit history, verified tax handling (VAT 15%, withholding 2% as applicable), mobile print testing and recovery/backup. A public GitHub Pages page must never trust the role picker as authentication.

## Clear responsibilities

| Workspace | Responsible person | Allowed workflow (production target) |
|---|---|---|
| Shop 1 and Shop 2 | Authorized shop employee | Make sale, receive a customer's payment, record expenses, cash-to-bank handoff and physical day-end count; view stock across locations |
| Warehouse | Named warehouse operator | Record received supplier goods, prepare goods for dispatch, provide plate, customer, location, waybill and image evidence; see stock |
| Admin / Owner | Aman or delegated authorized manager | Approve opening stock and bank balances, physical count adjustments, warehouse employee access, sensitive corrections, deposit matching, audit exceptions and consolidated reports |
| Accountant / reviewer | Authorized reviewer | Inspect statements and reconciliation differences; no silent deletion of approved postings |

No warehouse dispatch is final without **customer, item, quantity, dispatch location, employee, plate number, waybill number and an uploaded photo**. Driver name and notes are optional. A selected photo in the session-only preview **is not uploaded proof** and is not a completed dispatch. In production, store protected evidence and a unique transaction reference atomically with the stock movement.

## Customers
- Walk-in: pickup sale (no unpaid credit).
- Big / Cash: large customer with explicit name and invoices; no implicit credit.
- Credit: registered customer with ledger-based open invoices, advances, partial receipts and credit limits.
- No fictional customers or invented opening credit balances in public /app/ catalog.

## Accounts and transaction types
- Banks: CBE, Awash, Abyssinia, Dashen, Cooperative Oromia, Nova.
- Account holders: Semira Umer, Aman, Bilal and Hamid.
- Other accounts: Shop 1 cash, Shop 2 cash, each shop's petty cash, and **Deposits in Transit**.
- A bank-and-holder combination in setup is a **candidate label**, not proof that the actual account exists. Verify each with the owner. Do not fabricate account numbers or balances.
- Record each amount with date (Ethiopia time), account, customer or payee, employee, category, slip/reference, and type.
- Sales, customer collections for current invoices, old-debt collections, expenses, internal transfers, deposits in transit and confirmed bank deposits are **different categories**.
- A cash-to-bank deposit reduces shop cash and increases deposits in transit. It must **not increase the target bank balance** until matched to bank evidence by an authorized reviewer. Do not count it as new sales or customer collection.
- Physical cash closing requires owner-authorized opening balance, money in/out entries, physical count and a reason for every difference.

## Inventory and reconciliation
- Stock is controlled by a ledger of received quantity, transfer in/out, delivered quantity, sold quantity, returned quantity and approved count adjustments; by SKU + packaging size + location.
- Tranche creation/reservation is not the same as dispatch completion. A draft tranche must not silently deduct inventory.
- No stock reconciliation is valid without an authorized opening balance and location-level movements.
- A customer sales transaction must be atomic across invoice, payment allocation and stock posting. Changes need approvals and reversal entries, not silent overwrites.
- Make every operational report printable / Save to PDF on desktop and mobile. The print must include applied period and identifiers.

## Acceptance example (synthetic testing only)

For one packaging SKU, in one time period:

| Event | Quantity (cartons) | Money (ETB) | Classification |
|---|---:|---:|---|
| GP goods received | +1,000 | — | Supplier stock receipt, not revenue |
| Sales issued | -500 | 50,000,000 | Sales before tax |
| Money collected for current sales | — | 30,000,000 | Customer receipts |
| Unpaid balance of these sales | — | 20,000,000 | Customer receivables |
| Cash to bank, awaiting verification | — | 10,000,000 | Internal movement; bank not yet credited |
| Expense from cash | — | 1,000,000 | Expense; separate from sales |
| Old invoice receipt | — | 4,000,000 | Collection from prior sales, not this period's sales |

**Quantity movement difference = 1,000 − 500 = 500 cartons.** This is not physical closing stock until opening, transfers, returns and counts are verified.

**Sales reconciliation = 50,000,000 − 30,000,000 − 20,000,000 = 0 ETB unexplained** (before tax). Older debt receipts do not alter current sales.

Shop cash net movement from these example transactions = 30,000,000 + 4,000,000 − 10,000,000 − 1,000,000 = **23,000,000 ETB**. This is **not closing cash** without the authorized opening amount. The 10,000,000 ETB deposit remains in transit until bank match.

## Reporting periods and sign-off
- Today, yesterday, week, month, quarter, year, custom range and all-time.
- Every report shows sales amounts, payment/collections, unpaid invoices, expenses, cash movement, bank movement and bank deposits in transit separately.
- Group by shop, warehouse, product/grade/packaging, bank, bank account holder, employee and customer.
- Exceptions visible for unmatched deposits, missing photos, negative stock, duplicate invoices, cash variance, missing opening balances and oversold inventory.
- Printed statements must reconcile to authorized, immutable server records; the current session-only preview is only a validation surface.

## Production gate
No production switch or direct database integration in this PR. Finish Stage 0b (real schema baseline and security). Verify permissions, atomic server posting, proof upload, price/tax history, bank matches, customer allocations, test migration/rollback and backups before replacing the older authorized POS.

## Owner revision — Admin-only master data and official deployment (2026-12-31)

- Admin/Owner manages **Big / Cash and Credit customer master records**. Shop employees can select registered customer type and customer in New Sale, but do not add or edit customer master data. Walk-ins are for immediate-payment pickup sales.
- Admin/Owner manages **warehouse receiving, stock transfer setup and product catalog**. Shops can prepare **unsubmitted tranche requests**, without authorization to complete stock dispatch or edit warehouse stock. A warehouse employee can be named in evidence fields, but the untrusted browser role selector is not an access control.
- The old beta supports **4×4L carton, 12×1L carton, 4×5L carton, 25L pail and 208L drum**. Product grades and actual SKU/packaging combinations require verified source data. The UI has an Admin-only expandable, searchable catalog; no claim is made that the 5 initial examples are the entire GP product inventory.
- **Official deployment only:** use existing `https://sabrinibrahim3.github.io/gp-lubricants-pos/app/` after the reviewed PR is merged and the protected Pages deployment passes. Do not use third-party raw GitHub preview hosts. PR branch is not live until approved/merged.
- **Backend integration gate:** role permissions must be enforced by Supabase Auth/RLS/Edge Functions before live customer, product, warehouse or financial operations. Stage 0b schema-only baseline and verified opening balances remain prerequisites.

## Dated inventory source — 3 December 2026 (private local import)

- Owner provided `Stock_3-12-2026 (2).xlsx`; `Consolidated` records **35 grade/packaging combinations**, with location columns Shop 1, Shop 2, Sedil and Store 2. These are **the locations documented by this workbook**, not an invented third warehouse.
- Product grade/packaging names are committed in `app/js/products.js`; **quantities are intentionally not committed to the public GitHub Pages repository**. Admin loads a private, validated JSON snapshot through Products. No network or persistent browser storage is used.
- The Excel counts for multi-piece cartons are converted to individual pieces; containers/pails/drums are individual items. Never interpret the sum of mixed units as a number of cartons.
- Source notes require human verification: GL-5 packaging was assumed; 15W40 4x5 had inconsistent label formats between shops; ATF Dex IV may have been mislabeled. Preserve the raw names and notes instead of silently normalizing them.
- Stock at 2026-12-03 is **historical reference**, not a verified 2026-12-31 closing balance or approved 2027-01-01 opening. Stock movements after this date require complete, approved ledgers; do not overwrite current verified production records with this file.
- Production inventory import must be server-side, authenticated, location-scoped and audit-logged, with explicit owner approval and duplicate snapshot prevention.

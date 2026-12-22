# GP Lubricants POS — Feature Freeze & Usability Specification
**Baseline: V8.17 Mobile Layout Beta. Decision: Finalize core features and responsiveness first; integration, individual employee credentials, bank setup, real stock/account opening balances, and optional Tally historical import are deliberately deferred.**

## Main operating rule
The shop operator must be able to finish a normal sale with a few clear steps. Every write is validated and confirmed by Supabase. Sales, money received, bank transfers and stock movements are distinct entries. Never create a balancing sale just to reconcile a statement.

## Final interface modules and functional acceptance
### 1. Sell
- Shop and customer choice (walk-in, big, credit); searchable product/grade/packaging; show on-hand by location before checkout.
- Quantity in cartons or loose pieces with proper conversions and no unauthorized negative stock.
- One invoice per successful sale; a readable internal invoice number plus stable internal ID; inspect/print/void with reason.
- Cash, bank, credit and split payment. The final split amount is calculated automatically and checks totals; don't allow an accidental zero row.
- Tax treatment must be configured/verified before actual fiscal invoicing; never portray withholding as a normal price discount.
- Print a clear invoice with item details and split methods. On an uncertain network outcome, retrieve the receipt by request ID rather than retry blindly.
### 2. Tranche / dispatch
- Show ordered, loaded and still-to-load quantities per sale; carton + loose unit entry.
- Driver, plate, waybill, named employee and private image proof mandatory, validated server-side.
- Keep unshipped order quantities separate from physical on-hand; enforce available-to-promise before final go-live.
- Print a dispatch note and let authorized roles view proof history.
### 3. Stock
- Single dedicated Stock page for Shops 1, 2 and Warehouses 1–3, readable by shops across all locations without permission to edit other locations.
- Compact overview then expandable/searchable per-grade and packaging detail without selling prices.
- Receive, transfer, inspect movement history, physical count at a recorded cutoff, report variances and approve adjustments. Returns/damage/loss require type and reason.
- Show on-hand, reserved/not yet loaded, and available separately when reservation logic is built.
### 4. Customers & credit
- Add/edit/search customers, types and credit limits; server-side credit-limit enforcement before new credit sales.
- Detailed statement with opening balance, invoices, collections, allocations, advances and outstanding balance (including dates).
- Payment may be before, on or after the sale; support a single receipt allocated to multiple invoices, and multiple receipts against one invoice.
### 5. Cash, deposits and banks
- Capture cash/bank payment account, reference, source shop, actual receipt date, recorded time, and owner review for unknown amounts.
- Cash-to-bank transfer is not new revenue. Deposits in transit retain cash departure date and bank posted date.
- Shop cash balances, petty expenses, receipt reference and bank transaction history; daily-close with physical cash count, discrepancy, reason and signoff.
- Bank account lists and actual opening balances will be approved at integration. Do not enter guessed banks or merge demo balances.
### 6. Reports & reconciliation
- A date-range report must use server-side filters and complete pagination rather than a silent 1,000-row truncation.
- Invoice-level report: one row per sale, with clear cash/bank/credit split, customer, items, amount and readable invoice reference.
- Customer payments for older dates/unallocated receipts and internal transfers appear in separate labeled sections. Print and CSV export work on mobile and desktop.
- Daily shop summary and period summaries: sales, collections by date, earlier debts collected, advances, VAT/withholding, cash, deposits, expenses and outstanding items.
- Actual bank CSV import, duplicate candidate, matched, partially matched and unmatched statuses remain required core accounting features but can be implemented after simple shop flows stabilize.
### 7. Audit & safeguards
- All voids, returns, receipts, stock corrections, account adjustments and reversals require reasons and immutable audit trails.
- No silent editing/deleting of posted historical financial transactions. Tests include duplicate checkout, multi-device concurrency, offline/timeout ambiguity and unauthorized writes.
- Automated backups and a successful test restore are required before financial production use.

## Ease-of-use and performance — acceptance criteria
- Keep V8.17 familiar desktop layout and mobile two/three-column navigation with no clipped fields.
- iPhone-sized screens: date fields never overlap, inputs remain inside cards, reports/buttons line up; 44px touch targets and no horizontal page overflow.
- Avoid unnecessary form rerenders while a person types or selects products; preserve in-progress entries and focus.
- Do not load an unlimited full year of sales/payments/ledger rows every 30 seconds; replace global sync with efficient selective updates. **Current V8.17 still does full-table page loads every 30 seconds**. This is a real performance risk and is not yet fixed.
- Use filtered queries with pagination for history and reports; keep common sale/stock operations fast. Show loading/saved/error state truthfully.
- Test performance with realistic scale: thousands of sales, multiple devices and a slower shop Internet connection. Do not assert an app is lag-free from a few demo records.
- Confirm CSV exports open cleanly in Excel, with sensible labels, amount formatting, readable references and split payments in one invoice row.

## Feature freeze boundaries / later integration decisions
- **Defer:** individual employee account provisioning/passwords/PINs and role assignments, final bank/account inventory, real opening stock, real customer balances, official bank statements, and Tally history import.
- **Keep optional:** Tally import, with verified opening balances at a later authorized cutoff.
- Backend still requires enough role safety and transaction auditability even in beta; delaying personal credentials does not authorize real production use with shared credentials.
- Freeze branding/layout, stop adding unrelated modules. New additions must correct a confirmed usability gap, an accounting correctness issue or a safety/recovery blocker.

## Test cases required before declaring feature-complete
1. Two customers at Shop 1 and Shop 2 make sales concurrently; no duplicate payment or negative inventory.
2. 9,600 ETB invoice split 2,000 Cash + 7,600 Bank; final row auto-fills and exported invoice displays the split.
3. Advance of 100,000 ETB allocated to a future 150,000 ETB invoice; 50,000 ETB remains due, without duplicated sales.
4. Today's 200,000 ETB in sales and 50,000 ETB older-invoice receipt produce 250,000 ETB in collections, not 250,000 ETB sales.
5. Dispatch cannot complete without employee/driver/plate/waybill/photo, and stock is correctly deducted at loading.
6. Cross-location read-only stock visibility for shops; no cross-shop modifications.
7. Period report includes more than 1,000 entries without omission; CSV has one row per invoice and separate other receipts/transfers.
8. Closing cash explains discrepancies, records author and cutoff, and reconciles transfers/deposits.
9. Network loss after pressing Complete Sale cannot produce an unnoticed duplicate on retry.

## Stage planning
**Do not assign integration dates or treat this as a go-live signoff yet.** First confirm this feature freeze; then implement and test feature gaps and speed. After acceptance decide identity, bank setup, opening balances, optional Tally, production hardening and rollout stages.
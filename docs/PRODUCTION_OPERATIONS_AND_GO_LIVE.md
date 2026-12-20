# GP Lubricants POS — Production Operations and Launch Specification
**Target controlled launch: 1 January 2027**  
**Status: working plan / not production acceptance**

## Business principles
1. **Sale date** and invoice/receipt ID identify *what was sold*, with item/packaging, quantity, unit price, tax, shop, employee and customer.
2. **Money receipt date** is independent of sale date. Money received may be settlement of today's invoice, older invoice, advance, unidentified customer funds, or non-sales funds. Never create or change a sale to force cash and bank totals to match.
3. **Bank deposit date** is independent of money receipt date. Transferring collected cash to a bank is a transfer between accounts; it is not another sale or revenue.
4. **Bank statement posting date** may differ from payment initiation and receipt date. Bank reconciliation requires import and match, never an arbitrary offset.
5. Every transaction must carry **shop ID, employee ID, transaction timestamp, customer where known, account, amount, reference and immutable audit history**. Changes use reversals or authorized adjustments with reasons.
6. Cash and inventory are **location-specific**; shop users cannot modify another shop.
7. Separately account for **credit sales, customer deposits/advances, payments after a sale, partial payments, withholding, VAT, bank fees, refunds, and transfers**. Tax and revenue recognition rules are to be confirmed with the business accountant.
8. "Unmatched" is a legitimate status; do not invent an attribution. Owner should review unmatched or unattributed receipts daily.

## Example: Shop 1
- 20 December: sell 200,000 ETB worth of goods => **sales today 200,000 ETB**.
- On 20 December also receive 50,000 ETB from a customer settling a prior-period invoice => **cash/bank customer collections today 250,000 ETB**, if the full 200,000 ETB was also collected today.
- A subsequent 250,000 ETB transfer from Shop 1 cash to CBE => **cash down 250,000, CBE up 250,000; no new sale**.
- If that 50,000 ETB cannot be attributed, record it as **unallocated receipt awaiting investigation**, not a balancing sales entry.

## Minimum permanent data model (planned; NOT yet deployed)
- **business_days**: shop, date, employee opened/closed, opening/closing counted cash, discrepancy and sign-off.
- **sales / sale_items**: dated invoices, line-level items, discounts/taxes, customer, shop, author; original posted entries immutable.
- **customer_receipts**: unique receipt ID, customer nullable, payer, received-at timestamp, effective date, shop nullable, account, amount, reference, classification (invoice payment / advance / unidentified), proof attachment reference, created-by. Must not automatically imply sales.
- **receipt_allocations**: amount linked to **one or more sales**, allowing partial payments, many payments to one invoice, and one advance against future invoices. Remaining unapplied balance determined from receipts minus allocations; enforce nonnegative balances atomically.
- **customer_balances**: derived from posted invoices and allocations/credit notes rather than manually edited totals.
- **account_transactions / transfers**: journal legs (outgoing and incoming) linked by a single transfer ID with idempotency key and approved reason.
- **bank_statement_imports / bank_statement_lines**: import source/account, posting date, value date, amount, bank reference, unique deduplication key and raw source line; preserve original statement data.
- **bank_matches**: match ledger payments/transfers to statement lines, including many-to-one/many-to-many matching by allocation values, approver and timestamp. Difference requires investigation status, never silently posted.
- **inventory / stock_movements / tranche_dispatches**: location-specific quantity with atomic sale/transfer stock movement and employee identity.
- **audit_logs / profiles**: individual employees, role permissions, change history.

## Interface specification
### All users (desktop and mobile)
- One consistent PIN-style unlock screen, but long-term user identity must be individual, not one shared PIN per shop.
- Large touch controls, single-column mobile forms, full-size desktop forms, keyboard navigation, printable receipt and summary.
- Fixed top nav: Sell, Tranche, Cash, Stock, Customers, Reports; Admin role has extra Admin.
- Clear success only after database confirmation, never after button click alone. Network errors show **not saved** or **unknown confirmation — check transaction ID before retry**.
- Date/time shown in Ethiopia business timezone; store instants consistently (UTC timestamps, explicitly labeled local business date).

### Sell
- Select customer type and registered customer; show outstanding/available credit where applicable.
- Add product by grade/pack; show available stock at correct shop; quantities in cartons plus loose pieces.
- VAT 15% and withholding 2% fixed rates, toggled according to authorized transaction configuration.
- Post once with a unique idempotency key. Server atomically validates stock and creates receipt/payment/account ledger records.
- Do not confuse invoicing with collecting money. Unpaid/partially paid sale becomes receivable, not an imaginary receipt.

### Money received and customer statements
- **Receive money** screen: choose customer or mark unidentified, destination cash/bank, actual receipt date, amount, reference, shop and employee.
- Allocation choices: today's sale / prior sale / **customer advance / unapplied**.
- Invoice payment status: unpaid, partly paid, paid; advance may be allocated later to specific invoice(s).
- Customer statement shows all invoices, payments, allocations, advances and remaining outstanding.
- Never automatically assign a bank receipt to a shop if identity is not known.

### Cash/bank reconciliation
- Separate **Sales**, **Customer receipts**, **Transfers/deposits**, **Bank-posted transactions** and **Expenses** sections.
- Admin can import and review bank statements by account, reconcile unique references and identify unmatched records.
- Daily close report displays: net sales dated today, cash payments received today, older-invoice repayments, advances, shop cash balance, deposits in transit, bank posted totals, and unallocated/unmatched items.
- A difference is a review item requiring evidence, not a command to post an offset.

### Stock
- Compact location availability cards first.
- Expand **View all stock details** with grade/pack/location filter.
- Below: Receive Stock, Transfer Stock, Corrections (authorized with reason). Warehouse stock remains separate.
- Stock quantities are based on movements; negative stock requires a documented approved exception policy.

## Go-live plan
- **Dec 20–24:** fix blocking UI and transaction bugs, verify sale→stock→cash chain, implement/validate receipt classification and ledger workflows in staging.
- **Dec 25–27:** devices and printers; end-to-end role and concurrent sale tests; bank proof/duplicate testing; test recovery from lost connectivity.
- **Dec 28–30:** get actual opening counts per shop/warehouse, open customer balances, known advances and cash/bank balances; reconcile records from after demo backup; create signed opening balance file. Do not overwrite demo as if it were certified production data.
- **Dec 31:** separate production database/project and configuration; backups and restore test; freeze release and verify permissions.
- **Jan 1:** controlled pilot with one shop and small real volume if all financial invariants pass; keep manual fallback with unique transaction IDs. Expand to both shops only after reconciliation and owner approval.

### Non-negotiable acceptance
- Two devices see each other's authorized changes.
- One transaction cannot be posted twice, even after double-click or retry.
- Concurrent checkout cannot oversell the last remaining stock.
- Sale does not appear as successful when financial posting fails.
- Advance does not inflate sales; customer repayment does not become another sale.
- Shop cash-to-bank transfers don't inflate total receipts.
- Shop/date/customer/account links and bank reference can be followed end-to-end.
- Daily cash count discrepancies, unallocated receipts and unmatched bank lines remain visible until resolved.
- Backups successfully restored to a separate environment.
- Admin and employee access restrictions are tested, including backend.
- Print on both mobile and desktop and verify receipts and daily reports.

## Status and limitations (20 December)
- V8.14 responsive interface and read-only dated sales-versus-collections report implemented in GitHub Beta.
- Sales, stock, customer records and basic money movements are already Supabase-backed.
- **Advance/unallocated receipt allocation and bank statement line matching are not implemented**. Existing reporting cannot certify a bank reconciliation.
- The initial Supabase project contains demo/imported historical records; it is **not** automatically the approved January 1 production opening ledger.
- Full live browser tests, backups/recovery and security closure remain outstanding.
- Production publishing is gated by acceptance; release the website at a stable root link only once approved.

# GP Lubricants POS — Architecture Specification (v1.1)

Status: **v1.1 FINAL — approved by owner 27 Dec 2026.** Open business decisions are listed in section 12; each has a default that applies until the owner changes it in writing. A changed decision is recorded as v1.2. Prepared from the repository at commit `79c3448` and read-only exports of the dev Supabase project `fjlkhqjsxtobsajtsegc`.

Changes from v1.0: voids, refunds, returns and bounced payments defined separately (3.3); customer debt / invoice / advance calculation fixed with invariants (3.4); late entries, day close and month lock (3.5); reservation ledger and concurrency (4.1–4.2); every report separates sales, customer collections and internal movements (6.1); fiscal compliance, tax confirmation and backup/restore are launch gates (10.2).

This document is binding for implementation. **Antigravity (or any agent) must not make an architectural decision that is not written here.** If something is unclear or conflicts with the code, stop and ask the owner. Items marked **[DECISION]** are open; items marked **[VERIFY]** are assumptions not yet confirmed.

---

## 0. Goal and non-goals

GP POS must show, at any time and for any period:
1. how much we **sold**,
2. how much we **collected**, and why it differs from sales,
3. **where the money is** (each shop cash, petty cash, bank, cash in transit),
4. what each **customer owes** (or has paid in advance), invoice by invoice,
5. what **stock** is on hand, reserved and available at each location,
6. **which exact transactions** do not reconcile.

Non-goals for this version: a full accounting/GL package, payroll, supplier payables, purchase costing, offline posting, Tally history import, document builder, native mobile apps, microservices.

Principles:
- **Server is authoritative.** The browser never computes a stored balance.
- **Ledgers are append-only.** Corrections are new reversing entries with a reason, never edits or deletes.
- **Never force a match.** Differences are recorded and shown as exceptions.
- **Money in integer cents (ETB × 100). Stock in integer pieces.**
- **One business clock:** `Africa/Addis_Ababa`. Every entry has a *business date* (when it happened in the business) and a server `created_at` (when it was recorded).
- **Reuse what works.** The existing posting functions are kept and modified, not rewritten.

---

## 1. System structure

### 1.1 Architecture diagram

```mermaid
flowchart TB
  subgraph Devices["Phones / tablets / desktops (browser, GitHub Pages)"]
    SHOP["Shop app<br/>Sell · Receive payment · Deposit · Close day · Stock check"]
    WH["Warehouse app<br/>Dispatch · Receive stock · Transfer · Stock"]
    ADM["Admin app<br/>Home · Exceptions · Reports · Approvals · Setup"]
  end

  subgraph Supabase["Supabase project (one per environment)"]
    AUTH["Auth<br/>1 user per employee<br/>PIN switch via Edge Function"]
    POST["Posting functions (pos_*)<br/>1 DB transaction each · request key · role + location check"]
    RPT["Report functions (rpt_*)<br/>periods · statements · exceptions"]
    subgraph Ledgers["Source of truth (append-only)"]
      AT["account_transactions<br/>(money)"]
      CL["customer_ledger<br/>(customer debt)"]
      SM["stock_movements<br/>(stock)"]
      SR["stock_reservations<br/>(tranche)"]
    end
    DOCS["Documents<br/>sales · sale_items · payments · customer_receipts<br/>receipt_allocations · deposits · dispatches · daily_closes"]
    CACHE["Cached balances<br/>accounts.balance · customers.balance · inventory.qty"]
    CHK["Nightly drift check<br/>cache = ledger sum, else exception"]
  end

  SHOP & WH & ADM -->|sign in| AUTH
  SHOP & WH & ADM -->|writes only via| POST
  SHOP & WH & ADM -->|reads via| RPT
  POST --> DOCS & Ledgers & CACHE
  RPT --> Ledgers & DOCS
  CHK --> Ledgers & CACHE
```

### 1.2 Frontend decision

**Keep plain HTML + JavaScript. No framework, no build step.** Gradually split the current single file into ES modules. Reasons: the deadline, the existing V7.5-style UI is familiar to staff, and GitHub Pages serves static files with no build pipeline to break.

New production app lives in a **new folder `/app/`**. The beta page (`Lubricants-pos_v8-beta.html`) stays as is for family testing until replaced. **`Lubricants-pos_v7.html` / `index.html` (V7.5) are never edited.**

```
app/
  index.html            single entry, role-based screens
  config.js             environment: Supabase URL + publishable key (test or prod)
  js/api.js             all Supabase calls; request keys; error mapping
  js/auth.js            sign-in, PIN switch, idle lock
  js/ui.js              shared components (buttons, confirm sheet, toast, money/qty format)
  js/shop/*.js          sell, receive-payment, deposit, close-day, stock-check
  js/warehouse/*.js     dispatch, receive-stock, transfer
  js/admin/*.js         home, exceptions, reports, approvals, setup
  css/app.css
  assets/               GP logo etc.
```

### 1.3 Data loading and sync
- **Never download full history to the browser.** Lists use server-side filters and keyset paging (`created_at, id`). Totals come from `rpt_*` functions.
- After the user's own posting: refresh only the affected screen.
- Background: lightweight refresh every 60 s of small data (stock availability, account balances, pending dispatches) while the tab is visible. Supabase Realtime is optional later.
- Every posting keeps its **request key until success**, so a retry after a network error cannot double-post.

### 1.4 Offline and errors
- **No offline posting.** If offline, show a red banner and disable posting buttons.
- Outage procedure: paper receipt book. Later entry uses the original business date, a mandatory "late entry" reason and the paper number; it appears in the exceptions report.
- Every error message is plain English and states whether anything was saved.

---

## 2. Database and ledger architecture

### 2.1 Source of truth per figure

| Figure | Source of truth | How it is computed | Cache (must equal source) |
|---|---|---|---|
| Account balance (cash, petty, bank, in transit) | `account_transactions` | sum(`delta_cents`) | `accounts.balance_cents` |
| Account opening for a period | `account_transactions` | sum of entries with business date < period start | — |
| Customer debt | `customer_ledger` (NEW) | sum(`delta_cents`) | `customers.balance_cents` |
| Customer advance held | `customer_receipts` + allocations + refunds + reversals | see 3.4 | `customer_receipts.unapplied_cents` |
| Invoice outstanding | sale credit part, allocations, credit notes, void | see 3.4 | — |
| Stock on hand | `stock_movements` | sum(`delta_pieces`) per product + location | `inventory.quantity_pieces` |
| Stock reserved | `reservation_entries` | sum(`delta_pieces`) per product + location | `inventory.reserved_pieces` |
| Stock available | derived | on hand − reserved | — |
| Sales for a period | `sales` | net of sales by `sale_date` − voids by void business date | — |
| Collections for a period | `payments` | non-credit payments by `payment_date` | — |

The nightly check `rpt_drift_check()` compares every cache with its source. Any difference becomes an exception. **Caches are never "fixed" silently.**

### 2.2 Tables (existing = E, new = N, modified = M)

| Table | | Key columns / changes |
|---|---|---|
| `locations` | E | s1, s2, w1, w2, w3; add `kind` (shop/warehouse) if missing [VERIFY] |
| `profiles` | M | `user_id, display_name, role, home_location, active` (`shop_id` → `home_location`) |
| `user_locations` | N | `user_id, location_id, can_post` — locations a user may post for |
| `products` | E | `pieces_per_pack`, prices; price changes audited with old/new |
| `accounts` | M | `id, name, kind ∈ {shop_cash, petty_cash, bank, cash_in_transit}, location_id, active`. Banks are **rows**, not hardcoded |
| `account_transactions` | M | add `source_type, source_id, business_date` (rename of `transaction_date` not required; keep name), append-only trigger |
| `customers` | E | `credit_limit_cents`, `balance_cents` (cache) |
| `customer_ledger` | N | `customer_id, delta_cents, entry_type ∈ {opening, credit_invoice, allocation, allocation_reversal, void}, sale_id, receipt_id, business_date, recorded_by, reason` |
| `sales` | M | add `invoice_no` (human, unique), `vat_rate_bp`, `wh_rate_bp`, `voided_at, voided_by, void_reason, void_business_date`, `source_location` for tranche |
| `sale_items` | E | `quantity_pieces, loaded_pieces` |
| `payments` | M | every non-credit payment references a real `account_id`; method list comes from `accounts` |
| `customer_receipts` | E | `received_cents, unapplied_cents, receipt_no` (add human number) |
| `receipt_allocations` | M | append-only; reversal = negative row with reason |
| `deposits` | N | `deposit_no, from_account, to_bank, amount, business_date, slip_ref, depositor, status ∈ {pending, confirmed}, bank_posting_date, confirmed_by` |
| `refunds` | N | `refund_no, customer_id (nullable), account_id, amount, business_date, reason, reference, source_type ∈ {void, advance, credit_note}, source_id, approved_by` — money physically paid back |
| `receipt_reversals` | N | `receipt_id, amount, business_date, reason, bank_reference` — a customer payment that never really arrived (bounced cheque, reversed transfer) |
| `credit_notes` + `credit_note_items` | N (post-pilot) | goods returned after the sale |
| `period_locks` | N | `month (yyyy-mm), locked_at, locked_by` |
| `stock_movements` | M | add `movement_type, source_type, source_id, business_date`, append-only trigger |
| `inventory` | M | add `reserved_pieces`; CHECK `quantity_pieces >= 0`, `reserved_pieces >= 0`, `reserved_pieces <= quantity_pieces` |
| `stock_reservations` | N | one row per reserved sale line: `sale_item_id, product_id, location_id, status ∈ {open, closed}` |
| `reservation_entries` | N | append-only: `reservation_id, delta_pieces, entry_type ∈ {reserve, dispatch, release, move_out, move_in}, source_id, recorded_by` |
| `tranche_dispatches` | E | `recorded_by` is the employee; `employee_name` no longer typed |
| `daily_closes` | M | add petty cash count; late close by admin only |
| `opening_batches` | N | `cutoff_date, status ∈ {draft, approved, locked}, entered_by, approved_by` |
| `tax_rates` | N | `code ∈ {VAT, WH}, rate_bp, effective_from` (values unchanged: 1500, 200) |
| `audit_logs` | E | `actor, action, metadata (old/new values)` |
| `exceptions` (view) | N | union of all exception rules (section 5.3) |
| Document builder tables | — | **not created in production** (archived) |

### 2.3 Integrity rules enforced in the database
1. `account_transactions`, `customer_ledger`, `stock_movements`, `receipt_allocations`, `reservation_entries`, `refunds`, `receipt_reversals`, `daily_closes`, `audit_logs`: **UPDATE and DELETE blocked by trigger.** Status fields (`deposits.status`, `stock_reservations.status`, `sales.voided*`) change only inside posting functions, once.
2. Every multi-entry posting shares one `transaction_group` / `source_id`. Internal transfers sum to zero.
3. `request_key` unique on `sales`, `customer_receipts`, `deposits` [VERIFY existing unique constraints].
4. Stock cannot go below zero, and **available cannot go below zero** for sales, reservations, transfers and negative adjustments.
5. Business date cannot be in the future (Addis time). Employees may post only for today; earlier dates follow 3.5.
6. **Every money-ledger entry has a `category`**: `sale_payment`, `customer_receipt`, `receipt_reversal`, `refund`, `internal_transfer`, `deposit`, `expense`, `adjustment`, `opening`. Reports group by category; nothing is classified by description text.

---

## 3. Financial rules

### 3.1 Posting rules (what each action writes)

| Action | Money ledger | Customer ledger | Other |
|---|---|---|---|
| Cash sale 10,000 | shop cash +10,000 | — | sale, payment |
| Bank-transfer sale 10,000 | bank +10,000 | — | payment ref required |
| Credit sale 10,000 | — | +10,000 (credit_invoice) | credit limit check |
| Split sale (6,000 cash + 4,000 credit) | shop cash +6,000 | +4,000 | 2 payments |
| Customer receipt 50,000 | account +50,000 | — | receipt, unapplied 50,000 |
| Allocate 30,000 of a receipt to an invoice | — | −30,000 (allocation) | unapplied −30,000 |
| Reverse that allocation (admin, reason) | — | +30,000 (allocation_reversal) | unapplied +30,000 |
| Deposit 150,000 | shop cash −150,000; in transit +150,000 | — | deposit pending |
| Confirm deposit | in transit −150,000; bank +150,000 | — | bank posting date stored |
| Petty expense 500 | petty −500 | — | reason required |
| Cash → petty top-up | shop cash −; petty + | — | zero-sum group |
| Bank expense / payment (admin) | bank − | — | reason, reference |
| Admin account adjustment | account ± | — | reason; always listed in exceptions |
| Void sale (admin) | **none by itself** — see 3.3 | −credit part (void) | stock returned (NOW) or reservation released (TR) |
| Refund 2,000 (money actually paid back) | account −2,000 (refund) | — | refund document |
| Receipt reversal (bounced / reversed payment) 50,000 | account −50,000 (receipt_reversal) | + allocations it had made | receipt marked reversed |
| Opening balance | account + (opening) | + (opening invoice per customer) | stock + (opening) |

### 3.2 Rules
- **Sales ≠ collections.** Sales are counted by `sale_date`; collections by `payment_date`; transfers and deposits are neither.
- **Advances** are unapplied receipts (money we hold for the customer), never negative sales. Applied only by explicit allocation.
- **Allocations**: amount ≤ invoice outstanding and ≤ receipt unapplied; partial allowed; one receipt → many invoices and many receipts → one invoice.
- **Credit limit**: credit sale blocked if `customer debt + new credit > limit`. Pilot: hard block; admin may change the limit (audited with old/new). Override-with-approval workflow comes after the pilot.
- **No edits to posted documents.** A wrong sale is voided and re-entered. Voids, refunds, returns and bounced payments follow 3.3; dates and closed periods follow 3.5.
- **Deposits** stay in transit until confirmed. Confirmation amount must equal the deposit; otherwise leave pending and investigate (exception). Pending > 3 days = exception [DECISION: days].
- **Human references**: `S1-2027-000123` (invoice), `RC-2027-000045` (receipt), `DP-2027-000012` (deposit), `DS-2027-000020` (dispatch). Numbers are issued inside the posting transaction; voided numbers remain visible as voided.
- **Tax**: current behaviour is kept unchanged: VAT = 15% of subtotal, withholding = 2% of subtotal, net payable = subtotal + VAT − withholding. Rates move to `tax_rates` with effective dates and are **snapshotted on each sale**. Whether withholding should be a receivable cleared by certificate is **[DECISION — accountant]**; the stored data supports either treatment later.
- **Fiscal receipts**: if the accountant confirms VAT invoices must come from an approved sales register / fiscal machine (D2), the POS invoice is an internal record; each VAT sale stores the `fiscal_receipt_no` issued by the machine (required field for VAT sales, entered at sale or same day). The POS never claims to be a tax invoice until confirmed.
- **Business dates**: `Africa/Addis_Ababa`. Reports display Gregorian dates. [DECISION: Ethiopian calendar display.]

### 3.3 Voids, refunds, returns and returned payments — four different events

A ledger reversal never implies cash left the business. **Money goes out only through a refund document.**

| Event | Meaning | Who | Money ledger | Customer ledger | Stock |
|---|---|---|---|---|---|
| **Void** | sale should never have existed (entry error, cancelled before goods left) | admin, reason | **nothing automatic.** Each non-credit amount already paid must be settled in the same transaction by an explicit choice: **(a) Refund now** → refund document, account −; or **(b) Keep as customer credit** (registered customers only) → unapplied receipt created, no money moves | −credit part | NOW: returned to selling location; TR: reservation released |
| **Refund** | money physically paid back to a customer | admin (shop staff only for void-refund of their own same-day walk-in sale) | account − (category `refund`) | reduces advance held if refunding an advance | — |
| **Credit note / return** (post-pilot) | goods come back after a valid sale | admin | nothing automatic; refund optional and separate | −returned value (reduces debt, or creates credit if invoice was paid) | + `return` movement to chosen location |
| **Receipt reversal** | a recorded customer payment never really arrived (bounced cheque, reversed transfer, wrong entry) | admin, reason + bank reference | account − (category `receipt_reversal`) | its allocations are reversed: debt goes back up | — |

Rules:
- A void is **refused** if the invoice has net allocations > 0 (reverse them first) or any dispatch (use a credit note after the pilot).
- A void never deletes or edits the sale; it sets `voided_at/by/reason/void_business_date` once.
- Reports show voids, refunds and receipt reversals as their own lines; none of them is netted inside "sales" or "collections".
- **Pilot procedure for returns** (until credit notes exist): same day and not dispatched → admin void; otherwise record on paper and add to the exceptions list manually; enter as a credit note once built. [DECISION R1]

### 3.4 Customer debt, invoice outstanding and advances (no double counting)

Definitions per customer:
- **Invoice outstanding** = credit part of the invoice − allocations + allocation reversals − credit notes. A voided invoice is 0 (void requires no allocations).
- **Customer debt** = sum(`customer_ledger`) = **sum of invoice outstanding over all invoices** (invariant, tested).
- **Advance held (unapplied)** = receipts received − allocations + allocation reversals − refunds of advances − receipt reversals not yet allocated. Never negative.
- **Net position** = debt − advance held. Shown as a separate line only; **debt and advance are never netted automatically**, because netting requires an allocation.

Counting rules:
- A receipt is a **collection once, on its receipt date**. Allocating it later is **not** a collection and does not change any money account.
- A credit sale is **sales** on its sale date and **debt**, never a collection.
- Customer statement columns: Date · Reference · Description · Invoice (+) · Allocation/credit (−) · Debt balance · Advance held. Footer: open invoices list whose total must equal debt.

### 3.5 Business dates, late entries and closed periods

| Period state | Who can post with that business date | How it appears |
|---|---|---|
| Today, not closed | staff and admin | normal |
| Earlier day, **not closed**, current month open | admin only, reason required | flagged **Late entry** |
| Day **closed** (daily close done), month open | admin only, reason required | flagged **Posted after close**; listed under that day's close |
| Month **locked** | **nobody** | correction is posted in the open period with today's date, referencing the original document |

- **Daily close** is a snapshot (expected, counted, difference, reason). It is never edited. If admin posts later for that day, the close report shows: snapshot expected · entries after close · current expected · counted · difference.
- **Month lock**: admin locks a month after review (target by the 5th of the next month [DECISION P1]). **No unlock.** Reports for a locked month are final and print "FINAL"; reports for open periods print "PROVISIONAL — may change".
- Every report header shows: period, location, time zone, generated-at time, and FINAL/PROVISIONAL.

### 3.6 Worked examples (each is an automated test)

| ID | Scenario | Expected |
|---|---|---|
| F1 | Today: cash sales 200,000; receipt 50,000 allocated to an old invoice | Sales 200,000; collections 250,000; bridge = 200,000 today's sales paid + 50,000 old invoices = 250,000; difference 0 |
| F2 | Dec 20 credit sale 80,000; Dec 25 receipt 30,000 allocated | Customer debt 50,000; invoice outstanding 50,000; Dec 25 collections 30,000; Dec 25 sales 0 |
| F3 | Dec 20 advance 100,000; Dec 23 credit sale 150,000; allocate 100,000 | Dec 20: debt 0, advance 100,000. After: debt 50,000, advance 0 |
| F4 | One receipt 200,000 → invoices 80k + 70k + 50k | 1 receipt, 1 money entry, 3 allocations, debt −200,000 |
| F5 | Deposit 150,000; confirm next day | Day 1: shop cash −150,000, in transit +150,000. Day 2: in transit 0, bank +150,000. Sales and collections unchanged both days |
| F6 | Void credit invoice 80,000 with 30,000 allocated | Void refused. Reverse allocation (advance +30,000) → void succeeds → debt −80,000 on void date; original period total unchanged |
| F7 | Same sale request sent twice | Exactly 1 sale, 1 set of entries |
| F8 | Split sale 6,000 cash + 4,000 credit | Cash +6,000; debt +4,000; sales 10,000; collections 6,000 |
| F9 | Credit sale exceeding limit | Refused; nothing written |
| F10 | Daily close: expected 52,000, counted 51,500 | Close saved with −500 difference and reason; balance unchanged; exception listed |
| F11 | Any period | Account opening + in − out = closing, where opening is computed from ledger entries before the period |
| F12 | Nightly drift check after all tests | 0 differences |
| F13 | Void cash walk-in sale 5,000 with "Refund now" | Customer debt unchanged; refund RF-… −5,000 from shop cash; report shows sales 5,000, void −5,000, refunds 5,000, collections 5,000 (collections are not reduced) |
| F14 | Void credit customer's bank-paid sale 20,000 with "Keep as credit" | No money movement; advance held +20,000; bank balance unchanged |
| F15 | Receipt 50,000 allocated to invoice A (60,000 credit), then reversed as bounced | Bank −50,000 (receipt_reversal); invoice A outstanding back to 60,000; debt +50,000; collections on receipt date unchanged, reversal shown on its own date |
| F16 | Any customer at any time | debt = sum(open invoice outstanding) and advance = receipts − allocations + reversals − refunds − receipt reversals |
| F17 | Admin posts a sale for a closed day; staff tries the same | Admin: saved, flagged "Posted after close", close snapshot unchanged. Staff: refused |
| F18 | Any posting with business date in a locked month | Refused for everyone |

---

## 4. Inventory rules

- **Unit**: stock is stored in pieces. `pieces_per_pack` per product (e.g. 4×4L carton = 4; 25L pail = 1; 208L drum = 1). Display always as `X ctn + Y pcs`.
- **Product identity**: category + grade + packaging. A grade in two package sizes = two products.
- **Movement types**: `opening, supplier_receipt, sale, dispatch, transfer_out, transfer_in, adjustment, count_variance, void_return`.
- **Immediate sale (NOW)**: deducts on-hand at the selling shop, only if available ≥ quantity.
- **Tranche sale (TR)**: the seller chooses the **source location** at sale time; the system **reserves** the quantity there (available must be ≥ quantity). No on-hand change.
- **Dispatch**: only from the reserved location; reduces on-hand **and** reservation by the same quantity; requires the logged-in employee (automatic), driver, plate, waybill and a photo uploaded by that user. Never deducts twice.
- **Moving a reservation** to another location: admin only, with reason (release + new reservation).
- **Void of an undispatched TR sale** releases its reservation.
- **Supplier receipt**: warehouse staff or admin; supplier name and reference required; no costing in this version.
- **Transfer**: admin or warehouse staff for their own location; one zero-sum group (out + in). Pilot: instant. In-transit transfers come after the pilot.
- **Adjustment**: admin only, reason required, listed in exceptions.
- **Physical count** (after pilot): count session freezes system quantity at a cutoff time; counted quantity entered; variance posted as `count_variance` only after admin approval. Pilot uses the opening count only.
- **Shop staff can view** stock availability at all locations but **post only** for their own location.

### 4.1 Reservation ledger
- A TR sale line creates one `stock_reservations` row (product, location, sale line, status open) and a `reservation_entries` row `+qty (reserve)`.
- Dispatch writes `reservation_entries −qty (dispatch)` **and** `stock_movements −qty (dispatch)` in the same transaction.
- Void of undispatched quantity writes `−remaining (release)`. Moving to another location writes `move_out` and `move_in`.
- Reservation remaining = sum of its entries; when 0, status → closed.
- `inventory.reserved_pieces` = sum of open entries per product + location (cache, drift-checked).

### 4.2 Concurrency (no overselling, no double deduction)
Every function that reduces availability (NOW sale, TR reserve, transfer out, negative adjustment, dispatch) uses **one conditional UPDATE per inventory row**:

```sql
-- reserve
update inventory set reserved_pieces = reserved_pieces + :q
 where product_id = :p and location_id = :l
   and quantity_pieces - reserved_pieces >= :q;   -- not found → refuse
-- sell now / transfer out / negative adjustment
update inventory set quantity_pieces = quantity_pieces - :q
 where product_id = :p and location_id = :l
   and quantity_pieces - reserved_pieces >= :q;
-- dispatch
update inventory set quantity_pieces = quantity_pieces - :q,
                     reserved_pieces = reserved_pieces - :q
 where product_id = :p and location_id = :l
   and reserved_pieces >= :q;                      -- plus reservation remaining >= :q (row locked FOR UPDATE)
```

- PostgreSQL row locks serialize concurrent updates on the same row; the second transaction re-checks the condition after the first commits, so two employees can never take the same last units.
- Multi-line documents process lines **sorted by (product_id, location_id)** to avoid deadlocks.
- CHECK constraints on `inventory` are the final guard.
- The ledger rows (`stock_movements`, `reservation_entries`) are written in the same transaction as the UPDATE; the drift check proves cache = ledger.
- Test **I8**: two parallel sessions each try to sell/reserve the last 10 units → exactly one succeeds; ledger and cache agree.

| ID | Scenario | Expected |
|---|---|---|
| I1 | On hand 100; TR sale reserves 30 | On hand 100, reserved 30, available 70 |
| I2 | Dispatch 20 from I1 | On hand 80, reserved 10, available 70 |
| I3 | Dispatch more than remaining reservation | Refused |
| I4 | NOW sale of 75 when available is 70 | Refused (even though on hand is 80) |
| I5 | Transfer 100 W1 → S1 (W1 500, S1 80) | W1 400, S1 180, total 580; no sale |
| I6 | Dispatch without photo or by user without location rights | Refused |
| I7 | Stock as of any past date | Equals sum of movements up to that date |
| I8 | Two parallel sessions take the last 10 units (sell or reserve) | Exactly one succeeds; no negative available; cache = ledger |
| I9 | Void TR sale with 30 reserved, 10 already dispatched | Void refused (dispatch exists); admin releases remaining 20 only via reservation release with reason |

---

## 5. Employee access and security

### 5.1 Roles

| Role | Can post | Can read |
|---|---|---|
| `admin` (owner) | everything, approvals, setup, opening balances | everything |
| `shop_staff` | sales, receipts, deposits, petty expenses, daily close — **own shop only** | own shop finance; stock availability everywhere; customers |
| `warehouse_staff` | dispatch, supplier receipt, transfer out — **own warehouse(s) only** | stock everywhere; pending tranches for their location |
| `viewer` (family/auditor) | nothing | everything (read-only) |

Location rights come from `user_locations`, never from the browser.

### 5.2 Sign-in
- **Every employee has their own Supabase Auth user.** No shared role logins in production.
- **Admin and viewer**: email + password (strong). Not PIN-only.
- **Shop/warehouse staff on shared devices**: "Who is working?" screen shows active employees for that location → tap name → enter personal 4–6 digit PIN → Edge Function `pos-pin-login` (existing, modified from role-based to employee-based) verifies the bcrypt hash and issues a session for **that** employee. 5 wrong PINs = 5-minute lock for that employee.
- **Switch user** button always visible; **idle lock after 5 minutes** [DECISION: minutes].
- Every posting records `recorded_by = auth.uid()`. Typed names are never used for accountability (driver name is still typed because drivers are not users).

### 5.3 Server-side authorization
- All `pos_*` functions: `SECURITY DEFINER`, `SET search_path = ''`, check role and location inside (current pattern, kept).
- `EXECUTE` revoked from `PUBLIC` and `anon`; granted to `authenticated` only for functions the app uses.
- **Legacy functions (`pos_customer_payment`, `pos_dispatch`, `pos_void_sale`) and all document builder objects are not created in production.**
- RLS: SELECT policies only (current pattern, kept and extended to `user_locations`); no INSERT/UPDATE/DELETE policies on business tables.
- Storage `gp-dispatch-proof`: upload only into own user folder; read by admin, viewer and the dispatch's locations (current policies, adjusted to `user_locations`).
- Secrets (service role key, DB passwords) live only in Supabase and GitHub Secrets. Never in code, chat or Antigravity prompts.

---

## 6. Reporting and automatic reconciliation

### 6.1 Three separate measures in every report

Every financial report has three clearly separated sections, never added together:

| Section | Contains | Never contains |
|---|---|---|
| **A. Sales** | invoices by sale date (cash, bank, credit parts), VAT, withholding, voids (own line, by void date), credit notes | receipts, deposits, transfers |
| **B. Customer collections** | money actually received: payments at sale + customer receipts; then receipt reversals and refunds as own lines → net collections | allocations, transfers, deposits |
| **C. Internal movements** | deposits (cash → in transit → bank), cash ↔ petty, bank ↔ bank, expenses, adjustments | anything counted as sales or collections |

Bridge shown under A and B: credit sales not yet collected · collections for older invoices · advances received · voids refunded/credited → explains Sales − Collections exactly; any unexplained remainder is an exception.

### 6.2 Report functions (server-side, complete totals, Addis dates)

| Function | Returns |
|---|---|
| `rpt_sales(from, to, location)` | gross sales, voids, net sales; by payment type (cash/bank/credit); VAT, withholding; by product/packaging |
| `rpt_collections(from, to, location)` | money received by account, split into: for today's invoices · for older invoices · advances · unallocated |
| `rpt_sales_vs_collections(from, to, location)` | sections A, B, C and the bridge (6.1), every line traceable |
| `rpt_account_statement(account, from, to)` | opening, each entry with running balance, money in, money out, closing |
| `rpt_customer_statement(customer, from, to)` | opening, invoices, receipts, allocations, reversals, closing debt, advance held, open invoices |
| `rpt_stock_position(location, as_of)` | on hand as of date; reserved and available (current) |
| `rpt_stock_movements(from, to, location, product)` | every movement with type, reference, user |
| `rpt_daily_close(from, to, location)` | expected, counted, difference, reason, closed by |
| `rpt_exceptions(from, to)` | see 6.3 |

Period shortcuts in the UI: Today · Yesterday · This week · This month · This quarter · This year · Custom. Week starts Monday [DECISION]. Every report shows its scope (dates, location, time zone) in the header and prints.

### 6.3 Exceptions (each row links to the exact transactions)
1. Cache ≠ ledger (account, customer, stock).
2. Daily close difference ≠ 0, or day not closed.
3. Deposit pending > 3 days.
4. Admin account adjustment or stock adjustment in the period.
5. Posting after close / late entry.
6. Unapplied receipt older than 30 days [DECISION].
7. Customer debt above credit limit.
8. Dispatch reservation older than 30 days [DECISION].
9. Void, refund or receipt reversal in the period.
10. Late entry or posting after close.
11. Debt ≠ sum of open invoices, or advance held < 0 (invariant failure — critical).
12. VAT sale without fiscal receipt number (if D2 confirms fiscal machines are required).
13. Bank statement line unmatched (after pilot).

---

## 7. User experience

- **Language**: short plain English ("Receive payment", not "Record customer receipt allocation").
- **Shop home** (big buttons): **New sale · Receive payment · Deposit cash · Close day · Check stock**, plus a small "Today" summary.
- **Sale flow (≤ 3 screens)**: search product (type 2+ letters, instant) → quantity in ctn/pcs, price auto-filled → **Pay** screen: customer (walk-in default), Cash pre-filled with the full amount; adding a second method auto-fills the remainder → **Confirm** sheet showing total, payments and customer → **Done** with invoice number and Print/Share.
- **Warehouse home**: **Dispatch (pending list) · Receive stock · Transfer · Stock**.
- **Admin home**: today's sales, collections, cash and bank position, **exceptions count** (tap to open), approvals waiting. Menu: Reports · Customers · Products · Accounts · Staff · Opening balances. No wall of balances.
- **Confirmations** before every posting; success screen always shows the human reference.
- **Mobile**: one column on phones, inputs ≥ 16 px, buttons ≥ 44 px, sticky bottom action bar.
- **Print**: browser print with dedicated print CSS: A4 reports and receipts [DECISION: thermal receipt printer?]. GP logo from `assets/`.
- **Performance**: first screen < 2 s on 4G; no screen downloads more than 200 rows.

---

## 8. Production architecture and workflow

### 8.1 Environments

| Environment | What | Who writes | Data |
|---|---|---|---|
| CI (temporary) | Supabase started on a GitHub Actions runner (Docker on runner only) | automated tests | test fixtures, destroyed after run |
| `gp-pos-test` (new Supabase project) | browser testing in Antigravity | migrations via `supabase db push` from laptop (no Docker needed) | fake data, may be reset |
| `fjlkhqjsxtobsajtsegc` (current dev) | family testing of the beta | **read-only for this project** (structure export only); never reset without owner approval | existing test data |
| `gp-pos-prod` (new, created in Stage 5) | real business | migrations only, applied manually by the owner | opening balances only |

The production database is built **only from migrations in GitHub**. No test records are copied.

### 8.2 Repository layout
```
supabase/
  config.toml
  migrations/            0001_baseline.sql, then one file per change (never edit an applied file)
  tests/                 pgTAP tests: finance_*.sql, inventory_*.sql, permissions_*.sql
  seed.sql               test fixtures for CI and gp-pos-test only
app/                     new production frontend (section 1.2)
docs/ARCHITECTURE.md     this file
docs/PROJECT_STATUS.md   updated at the end of every stage
.github/workflows/
  ci.yml                 PRs to main + pushes to stage-*: JS tests, protected-file checksums,
                         secret/dump guardrails, temporary Supabase + `supabase test db`; gate job "CI Required"
  deploy-pos.yml         existing deploy (main only, checksum-protected); V7.5 file copied unchanged
  export-schema-only.yml manual: read-only structure export from fjlkhqjsxtobsajtsegc only (secret SUPABASE_DEV_DB_URL)
tests/protected-files.sha256   SHA-256 of Lubricants-pos_v7.html and deploy-pos.yml
```

### 8.3 Branches and approvals
- `main` is protected: pull request required, status check **CI Required** must pass, owner approves and merges. Only `main` deploys to GitHub Pages.
- One branch per stage (`stage-0-baseline`, `stage-1-identity`, …). One pull request per stage. Claude reviews the diff; owner merges.
- Production migrations: owner runs `supabase link --project-ref <prod>` + `supabase db push` manually after merge, then runs the smoke checklist.
- `app/config.js` for production is committed only in Stage 5.

### 8.4 Backups and restore
- Production on a paid Supabase plan for automatic daily backups [VERIFY plan features and retention before Stage 5].
- Additional weekly schema+data dump to **private** storage controlled by the owner. **Never upload data dumps to GitHub** (the repository is public [DECISION]).
- **Restore drill before launch**: restore into a scratch project, run `rpt_drift_check()` and compare account, customer and stock totals with production. Must match exactly.

### 8.5 Opening balances (no Tally import)
1. Choose cutoff date D (end of business day).
2. Count cash per shop and petty cash; take bank balances from bank statements at D; physical stock count per location; list each customer's outstanding debt (one opening invoice per customer, so later receipts can be allocated) and advances held (one opening receipt).
3. Owner enters an `opening_batch` (draft); a second family member reviews and approves; batch is locked. After locking, opening functions are disabled.
4. Totals of the batch are printed and signed on paper.

---

## 9. KEEP / MODIFY / REMOVE / BUILD

| Component | Decision | Notes |
|---|---|---|
| Supabase + PostgreSQL + RLS + SECURITY DEFINER functions | KEEP | pattern verified correct |
| `pos_complete_sale` | MODIFY | invoice_no, tax snapshot, accounts table for methods, TR reservation, customer ledger, user_locations |
| `pos_record_customer_receipt`, `pos_allocate_customer_receipt` | KEEP + MODIFY | receipt_no, customer_ledger rows, allocation reversal |
| `pos_void_sale_reason` | MODIFY | block when allocations/dispatch exist; explicit refund-or-credit settlement for paid amounts (3.3); customer ledger; reservation release |
| `pos_dispatch_verified` | MODIFY | dispatch from reserved location only; employee = logged-in user; release reservation |
| `pos_transfer` | MODIFY → split | `pos_deposit` + `pos_confirm_deposit` for bank; `pos_transfer` for cash↔petty only |
| `pos_petty_expense`, `pos_account_out`, `pos_account_adjust` | MODIFY | business date, source_type, audit |
| `pos_stock_adjust`, `pos_stock_transfer` | MODIFY | movement types, location rights, available check |
| `pos_close_day` | MODIFY | petty count, block later employee postings, admin late close |
| `pos_product_save`, `pos_customer_save` | KEEP + audit old/new | |
| `pos_pin_verify`, `pos_pin_attach`, `pos-pin-login` Edge Function, `pos_change_pin` | MODIFY | per employee instead of per role |
| `account_transactions`, `stock_movements` | KEEP + MODIFY | add source columns, append-only triggers |
| Money Flow (`gp-money-flow*.js`) | REMOVE | replaced by `rpt_account_statement` (its opening calculation cannot detect errors) |
| Full-history `refresh()` in beta | REMOVE (in new app) | replaced by report functions and paging |
| `pos_customer_payment`, `pos_dispatch`, `pos_void_sale` | REMOVE | not in production schema |
| Document builder (`gp-documents*.js`, `pos_document_*`, `pos_doc_*` tables/functions) | REMOVE from production | archived in repo; separate app later |
| `Lubricants-pos_v7*.html`, `backups/` | KEEP UNTOUCHED | |
| `Lubricants-pos_v8-beta.html` | KEEP (frozen) | family testing only; no new features |
| `customer_ledger`, `stock_reservations`, `reservation_entries`, `deposits`, `refunds`, `receipt_reversals`, `period_locks`, `user_locations`, `opening_batches`, `tax_rates` | BUILD | with functions `pos_refund`, `pos_reverse_receipt`, `pos_reverse_allocation`, `pos_release_reservation`, `pos_lock_month`, `pos_deposit`, `pos_confirm_deposit` |
| `rpt_*` report functions, exceptions, drift check | BUILD | |
| `app/` frontend | BUILD | reuse beta UI pieces and styles |
| pgTAP tests + CI workflow | BUILD | |

---

## 10. Roadmap and launch gates

### 10.1 Pilot scope
**One shop (S1 or S2 [DECISION]) and the warehouse that supplies it**, from 15 Jan 2027, with paper records kept in parallel for 2 weeks. The second shop and remaining warehouses join after two clean weeks.

### 10.2 Must be done before the pilot

| Stage | Target dates | Deliverables | Gate (all must pass) |
|---|---|---|---|
| 0 Foundation | 28–30 Dec | `ARCHITECTURE.md` + `PROJECT_STATUS.md` committed; baseline migration from dev structure; `gp-pos-test` project; CI with pgTAP running on GitHub; `main` protection | Fresh CI database built from migrations; smoke test of current sale and receipt functions passes |
| 1 Identity & security | 31 Dec–3 Jan | employees, `user_locations`, PIN switch, roles, legacy removal, EXECUTE revokes, append-only triggers, business-date rule | P1–P6 |
| 2 Finance | 3–6 Jan | customer ledger, invoice/receipt numbers, void with refund/credit choice, refunds, receipt reversal, allocation reversal, deposits + in transit, bank accounts table, tax snapshot + fiscal number, daily close, late-entry and month-lock rules, opening batch | F1–F18 |
| 3 Inventory | 6–8 Jan | reservation ledger, concurrency-safe updates, dispatch rules, supplier receipt, movement types, transfer rights | I1–I9 |
| 4 Reports & UI | 8–11 Jan | `rpt_*`, exceptions, drift check; `app/` shop, warehouse (dispatch, receive) and admin home | R1–R5, U1–U4 |
| 5 Go-live readiness | 11–14 Jan | prod project from migrations, backups, **restore drill**, staff accounts, training, one full dry-run day on `gp-pos-test`, opening batch approved | O1–O5 + go/no-go signed by owner |
| Pilot | 15 Jan | one shop live | daily close differences explained every day |

**Hard launch gates (all must be "yes", signed by the owner on 14 Jan):**

| Gate | Evidence |
|---|---|
| G1 Tax confirmed | Accountant's written confirmation of VAT/withholding rates, treatment (D1) and thresholds |
| G2 Fiscal compliance | Accountant's written answer on fiscal machine requirement (D2); if required, pilot procedure tested: every VAT sale has a fiscal receipt number |
| G3 Backup & restore | Paid plan backups active; restore drill passed (O2) and documented with date and totals |
| G4 Security | P1–P6 pass on production after migration; no shared logins; legacy functions absent |
| G5 Accounting | F1–F18, I1–I9, R1–R5 pass in CI on the exact release commit |
| G6 Opening balances | Batch approved by two people and locked (O3) |
| G7 People | Every pilot employee signed in with own PIN and completed one dry-run day |

If any gate fails, **the date moves, not the standard.**

### 10.3 After the pilot (desirable, Jan–Feb)
Second shop and warehouses · bank statement CSV import and matching · physical count sessions with approval · credit notes and sales returns · transfers in transit · credit-limit override approval · Excel export · installable home-screen app (PWA) · Ethiopian calendar display.

### 10.4 Optional later
Owner dashboard charts and alerts · supplier purchases and costing/margins · Tally history import · separate document app · Realtime push updates · offline posting (only with proven sync).

### 10.5 Other acceptance tests

| ID | Test |
|---|---|
| P1 | S1 staff cannot post sale, receipt, deposit, expense or close for S2 |
| P2 | Warehouse staff cannot dispatch from a location not in `user_locations` |
| P3 | Viewer cannot call any posting function |
| P4 | Direct INSERT/UPDATE/DELETE on any business table by `authenticated` fails |
| P5 | UPDATE/DELETE on any ledger table fails even for admin |
| P6 | Every posting row has `recorded_by` = the signed-in employee; PIN switch changes it |
| R1 | Report with > 1,000 underlying rows equals direct SQL sum |
| R2 | Sum of daily reports = weekly = monthly = quarterly = yearly totals |
| R3 | Account statement closing = account balance; opening = previous period closing |
| R4 | Customer statement closing = customer debt; open invoices sum = debt |
| R5 | Every exception row links to its source transactions |
| U1 | Cash walk-in sale completed in ≤ 3 screens on iPhone Safari |
| U2 | Split payment remainder auto-filled; cannot confirm unless paid = total |
| U3 | Network cut during posting → retry produces one sale; clear message shown |
| U4 | Receipt and daily report print correctly from iPhone and desktop |
| O1 | Production built from migrations only; no test rows (counts = 0 before opening batch) |
| O2 | Backup restored to scratch project; drift check 0; totals identical |
| O3 | Opening batch approved by two people and locked |
| O4 | Every pilot employee signs in with own PIN on the shared device |
| O5 | V7.5 page byte-identical to before (checksum) |

---

## 11. Rules for Antigravity (and any coding agent)

1. Work only on the current stage branch. Never commit to `main`.
2. Never edit `Lubricants-pos_v7*.html`, `index.html` source, or `backups/`.
3. Never run `supabase db push`, `db reset` or SQL writes against `fjlkhqjsxtobsajtsegc` or production. Only `gp-pos-test`, and only when the owner says so.
4. Every database change is a **new** migration file. Never edit an applied migration.
5. Every new or changed function has pgTAP tests in the same pull request, including the relevant IDs above.
6. No new frameworks, build tools or npm runtime dependencies without owner approval.
7. Never put keys, passwords, customer data or data dumps in the repository.
8. If this document is ambiguous or conflicts with the code, **stop and ask**; do not decide.
9. At the end of each stage, update `docs/PROJECT_STATUS.md`: done, files changed, migrations, tests and results, open risks, exact next step.

---

## 12. Open decisions and assumptions

### Decisions for the owner / accountant
| # | Decision | Default if not decided |
|---|---|---|
| R1 | Returns during the pilot before credit notes exist | same-day undispatched → void; otherwise paper + manual exception |
| P1 | Month lock deadline | by the 5th of the following month; no unlock |
| RF1 | Who may approve refunds | admin only (shop staff: own same-day walk-in void refund) |
| D1 | Withholding: reduce payable (current) or receivable cleared by certificate | keep current; flag on reports |
| D2 | Confirm VAT/withholding rates, thresholds, and **whether VAT invoices must come from an ERCA-approved sales register/fiscal machine** (if so, POS receipts are internal records, not tax invoices) | treat POS receipts as internal until confirmed |
| D3 | Pilot shop and its supplying warehouse | S1 + its main warehouse |
| D4 | Cutoff date D for opening balances and second approver | D = 14 Jan 2027 close; second approver = a family member |
| D5 | Repository public or private (GitHub Pages from a private repo needs a paid GitHub plan) | stay public; no data or secrets ever committed |
| D6 | Supabase paid plan for production | required before Stage 5 |
| D7 | Receipt printer type (A4/A5 vs thermal) | A4/A5 browser print |
| D8 | Week start day; Ethiopian calendar display | Monday; Gregorian |
| D9 | Thresholds: pending deposit days (3), stale advance days (30), stale reservation days (30), idle lock (5 min) | as shown |
| D10 | Can shop staff record customer payments made directly into a bank account? | yes, with reference; shown for bank matching |

### Assumptions to verify (Stage 0)
- A1 Unique constraints on `request_key` columns exist.
- A2 `sales.invoice_no` exists and how it is generated (referenced by `pos_allocate_customer_receipt`).
- A3 `private.pos_role()` / `private.pos_shop()` read from `profiles` only.
- A4 Default values of `transaction_date`, `payment_date` (server UTC vs Addis).
- A5 Triggers present in dev; Edge Function `pos-pin-login` source.
- A6 Antigravity agent can be restricted to approval-before-execution.
- A7 Supabase CLI `db push` works from the laptop without Docker for the pinned CLI version (3.8.0).
- A8 `supabase db dump --remote=<url>` (CLI 3.8.0) accepts a connection URL; confirmed on the first export run.
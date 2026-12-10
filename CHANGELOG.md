# GP Lubricants POS changelog

## v7.0 — 2026-12-07
- Baseline snapshot of the original HTML prototype.
- Backup: `backups/Lubricants-pos_v7.0.html`.
- Live entry point remains `Lubricants-pos_v7.html`.

## Update procedure
Before each feature update, preserve the current live source in a uniquely versioned backup if not already saved. Record changes and test status here. Keep the live entry point unchanged. Browser localStorage data is not included in source backups.

## v7.1 — 2026-12-07
- Add big and credit customer classifications; existing customers default to credit without changing balances.
- Walk-in customers must take goods now; registered customers may take now or load later.
- Save customer type on new receipts. Existing credit payment rules remain unchanged.
- Source verified after commit; browser acceptance testing pending.

## v7.2 — 2026-12-07
- Backup v7.1 verified before update.
- Printable daily reports and date-specific petty cash closing balance.
- Optional manually entered VAT and withholding rates default to zero; both calculated on pre-tax subtotal. VAT increases invoice total and withholding reduces net payable. Receipt and report tax breakdowns included.
- No statutory tax rates assumed; browser testing and accounting approval pending.

## v7.3 — 2026-12-08
- Verified v7.2 backup at backups/Lubricants-pos_v7.2.html.
- Added visible version label and separate Print report / Save as PDF controls for both shops and admin. PDF uses browser print dialog, not direct PDF generation.
- Source verified; browser testing and Pages deployment pending.

## v7.4 — 2026-12-08
- Verified v7.3 backup. Required dispatch employee, timestamp, shop and loading location; legacy missing fields remain unknown.
- Admin petty expense detail in daily reports; required expense reason; exclude transfers from expense total.
- Printable full filtered account statements and admin bank shortcuts.
- Admin customer detail and ID-preserving edits, sales and payment history; legacy payments matched by exact name.
- JavaScript syntax and committed source verified; browser and deployment testing pending.

## v7.5 — 2026-12-10
- Verified v7.4 backup; added explicit customer type selector and registered customer filtering.
- Optional fixed VAT 15% and withholding 2%, both on pre-tax subtotal.
- Daily item-level sales detail; current quantity-only stock statement with packaging grouping and print.
- Admin bank expense/payment outflows with PIN, reason, date, reference and balance check.
- JavaScript syntax and committed source verified; browser acceptance pending. Stock report is current snapshot, not historical. Bank payments are ledger outflows, not supplier payable settlements.

## v8.0 Beta — 2026-12-10
- Separate Supabase-backed test page: `Lubricants-pos_v8-beta.html`, deployed alongside unchanged V7.5 production.
- Connected with Supabase publishable key and email/password Auth. New users remain pending until administrator activates their profiles; no admin account has been activated yet.
- Shared database reads and transactional RPC write paths for customers, sales, stock, tranche dispatches and cash/bank operations.
- Verified imported customers/products/sales remain present, tested unauthorized customer edit/sale rejection, and corrected NULL-role authorization behavior.
- JavaScript syntax checked and GitHub Pages Deploy POS #4 completed successfully. End-to-end signed-in and concurrent transaction testing still pending. Privileged-RPC security scan warnings require further review before production release.

## V8.3 Beta — V7.5-style shared POS
- Restored familiar V7.5 navigation, colors, balances and primary Sell, Tranche, Cash, Stock, Customers and Reports forms.
- Uses Supabase for shared reads/writes. Refreshes approximately every 12 seconds when the browser is visible, and on tab return. Changes to editing forms are not silently overwritten during customer entry.
- Extended Admin stock tools: add/update products, receive/correct stock, and stock transfers using protected database functions. Supabase publication includes core business tables.
- Retains the old production link and V8.2 backup. JavaScript syntax and GitHub source verified. Production rollout awaits end-to-end device testing and security review.

## V8.4–V8.6 Beta — 2026-12-11
- Database sale RPC tested using rollback-only Shop 1 and Admin scenarios (no persistent test sale).
- Restored automatic one-method payment amount calculation and remaining-balance display; improved sale validation, duplicate submission handling, receipt display and explicit saved-state messaging.
- Added printable receipt views and admin void action backed by audited database reversal function.
- Restored clickable admin bank balance shortcuts and detailed printable bank/account statements.
- Added customer printable statements, petty expense reporting, and shop deposits to bank accounts.
- SQL source migrations added for protected sale void and account adjustment; protected transaction test passed.
- V8 Beta still requires user acceptance and cross-device testing. V7.5 production unchanged. Do not assert complete V7.5 feature parity yet.

## V8.4–V8.8 Beta — sales and V7.5 parity
- Added sale payment autofill and remaining balance display, better validation, receipt printing and admin void action; server-side sale tested in a SQL transaction and rolled back.
- Restored clickable admin bank balances and full printable transaction statements.
- Added customer printable statements, petty expense detail reports, shop bank deposit destinations, and admin account adjustment form.
- Kept Supabase as authoritative data store and existing periodic live refresh. JavaScript syntax checks passed. Cross-device browser transaction acceptance and security review are not complete; remain beta.

## V8.9–V8.13 Beta — shared POS reliability and V7.5 parity
- Removed secondary browser confirmation for Complete Sale; server remains authoritative and transactional. Fixed sale-date validation to use a shop-compatible timezone, with limited one-day offset allowance.
- Shop 1 VAT 15% and withholding 2% sale RPC tested inside ROLLBACK; no test sale persisted.
- Admin stock overview shown first; expandable stock details and searchable quantities; receive/correct stock and transfer quantities entered in cartons plus loose pieces.
- Restored Admin PIN changes with server verification and separate database rate-limit handling, Admin activity history, protected JSON business snapshot, account adjustments and bank statements.
- Shop employees can record customer repayments into their assigned shop cash; tested in rollback and adjusted shop-specific read permissions.
- Added V7.5-style tranche carton/loose dispatch entry, detailed sales and petty cash closing reporting, date-filtered accounts, and form-preserving cross-device refresh.
- GitHub Pages build and deploy split into separate jobs with artifact-index delay to reduce intermittent artifact not found errors.
- V8 beta retains centralized Supabase; V7.5 production remains unchanged. A browser-level cross-device acceptance test and security review of privileged RPCs remain pending; no one-click cloud restore implemented.

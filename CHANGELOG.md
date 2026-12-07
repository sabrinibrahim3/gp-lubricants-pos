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

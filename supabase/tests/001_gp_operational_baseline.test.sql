-- GP POS Stage 0b operational replay verification. TEMPORARY local CI only.
-- These source function MD5 hashes were read directly via pg_get_functiondef
-- from project fjlkhqjsxtobsajtsegc on 2027-01-01. They reveal NO function source.
-- Matching does not approve authorization, production readiness or opening balances.
BEGIN;
SELECT plan(37);
SELECT has_table('public','account_transactions','Recreated operational table: account_transactions');
SELECT has_table('public','accounts','Recreated operational table: accounts');
SELECT has_table('public','audit_logs','Recreated operational table: audit_logs');
SELECT has_table('public','customer_receipts','Recreated operational table: customer_receipts');
SELECT has_table('public','customers','Recreated operational table: customers');
SELECT has_table('public','daily_closes','Recreated operational table: daily_closes');
SELECT has_table('public','inventory','Recreated operational table: inventory');
SELECT has_table('public','invoice_sequences','Recreated operational table: invoice_sequences');
SELECT has_table('public','locations','Recreated operational table: locations');
SELECT has_table('public','payments','Recreated operational table: payments');
SELECT has_table('public','products','Recreated operational table: products');
SELECT has_table('public','profiles','Recreated operational table: profiles');
SELECT has_table('public','receipt_allocations','Recreated operational table: receipt_allocations');
SELECT has_table('public','sale_items','Recreated operational table: sale_items');
SELECT has_table('public','sales','Recreated operational table: sales');
SELECT has_table('public','stock_movements','Recreated operational table: stock_movements');
SELECT has_table('public','tranche_dispatch_items','Recreated operational table: tranche_dispatch_items');
SELECT has_table('public','tranche_dispatches','Recreated operational table: tranche_dispatches');
SELECT has_table('private','pos_pin_credentials','Recreated private PIN credential table (no credential rows)');
SELECT ok((SELECT count(*)=18 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r' AND c.relrowsecurity AND c.relname IN ('account_transactions','accounts','audit_logs','customer_receipts','customers','daily_closes','inventory','invoice_sequences','locations','payments','products','profiles','receipt_allocations','sale_items','sales','stock_movements','tranche_dispatch_items','tranche_dispatches')), 'All 18 operational public tables have RLS enabled');
SELECT ok(EXISTS(SELECT 1 FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='public' AND t.relname='sales' AND c.conname='sales_request_key_key'),'Verified source constraint: sales_request_key_key');
SELECT ok(EXISTS(SELECT 1 FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='public' AND t.relname='customer_receipts' AND c.conname='customer_receipts_request_key_key'),'Verified source constraint: customer_receipts_request_key_key');
SELECT ok(EXISTS(SELECT 1 FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='public' AND t.relname='inventory' AND c.conname='inventory_quantity_pieces_check'),'Verified source constraint: inventory_quantity_pieces_check');
SELECT ok(EXISTS(SELECT 1 FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='public' AND t.relname='daily_closes' AND c.conname='daily_closes_shop_id_business_date_key'),'Verified source constraint: daily_closes_shop_id_business_date_key');
SELECT ok(EXISTS(SELECT 1 FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='public' AND t.relname='invoice_sequences' AND c.conname='invoice_sequences_pkey'),'Verified source constraint: invoice_sequences_pkey');
SELECT ok(to_regprocedure('private.pos_issue_invoice()') IS NOT NULL, 'Recreated function private.pos_issue_invoice');
SELECT is((SELECT md5(pg_get_functiondef(to_regprocedure('private.pos_issue_invoice()')))), '1926d901a3eb4b77475cda07c5235318', 'Source function fingerprint: private.pos_issue_invoice');
SELECT ok(to_regprocedure('private.pos_role()') IS NOT NULL, 'Recreated function private.pos_role');
SELECT is((SELECT md5(pg_get_functiondef(to_regprocedure('private.pos_role()')))), 'e93599ce00284e35f8b5e8b953ee5656', 'Source function fingerprint: private.pos_role');
SELECT ok(to_regprocedure('public.pos_close_day(text,date,bigint,text)') IS NOT NULL, 'Recreated function public.pos_close_day');
SELECT is((SELECT md5(pg_get_functiondef(to_regprocedure('public.pos_close_day(text,date,bigint,text)')))), 'd82f7b347a4609b19ebb7ee300e51c75', 'Source function fingerprint: public.pos_close_day');
SELECT ok(to_regprocedure('public.pos_complete_sale(uuid,text,text,text,text,jsonb,jsonb,boolean,boolean,date)') IS NOT NULL, 'Recreated function public.pos_complete_sale');
SELECT is((SELECT md5(pg_get_functiondef(to_regprocedure('public.pos_complete_sale(uuid,text,text,text,text,jsonb,jsonb,boolean,boolean,date)')))), '3cf263cb263115a1a1c9f8d472946c90', 'Source function fingerprint: public.pos_complete_sale');
SELECT ok(to_regprocedure('public.pos_dispatch_verified(text,text,text,jsonb,text,text,text,text)') IS NOT NULL, 'Recreated function public.pos_dispatch_verified');
SELECT is((SELECT md5(pg_get_functiondef(to_regprocedure('public.pos_dispatch_verified(text,text,text,jsonb,text,text,text,text)')))), '15cc40f149bcb8637ffd6879d81dd598', 'Source function fingerprint: public.pos_dispatch_verified');
SELECT ok(to_regprocedure('public.pos_record_customer_receipt(uuid,text,text,bigint,date,text,jsonb)') IS NOT NULL, 'Recreated function public.pos_record_customer_receipt');
SELECT is((SELECT md5(pg_get_functiondef(to_regprocedure('public.pos_record_customer_receipt(uuid,text,text,bigint,date,text,jsonb)')))), '5bc1581b7f5532125899369b66788047', 'Source function fingerprint: public.pos_record_customer_receipt');
SELECT * FROM finish();
ROLLBACK;

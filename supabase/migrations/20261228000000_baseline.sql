-- GP Lubricants — Stage 0b REPLAY CANDIDATE. NOT PRODUCTION APPROVED.
-- These are 22 exact historical Supabase operational migration statements (2026-12-10 to 2026-12-22),
-- obtained from supabase_migrations.schema_migrations via READ-ONLY connector on 2027-01-01.
-- NO existing hosted database migrations have been run. This file runs ONLY in isolated CI.
-- Excludes the 14 later document-builder migrations and all business data rows.
-- Includes historical static setup: Shop 1/2, 3 warehouse identifiers and named bank/cash account keys;
-- these DO NOT represent approved current GP accounts, balances, stock, or January openings.
-- This is a reconstruction candidate pending fresh PostgreSQL 17 replay, catalog fingerprints,
-- admin/employee authorization tests, and owner + Claude review. DO NOT APPLY TO THE HOSTED DB.

-- ===== original migration 20261210191846_initialize_gp_pos_v8_secure_schema =====
create extension if not exists pgcrypto;
create table public.locations(id text primary key, name text not null, kind text not null check(kind in ('shop','warehouse')));
create table public.profiles(user_id uuid primary key references auth.users(id) on delete cascade, display_name text not null, role text not null check(role in ('admin','employee')), shop_id text references public.locations(id), active boolean not null default true, created_at timestamptz default now(), check(role='admin' or shop_id is not null));
create table public.customers(id text primary key, name text not null, customer_type text not null check(customer_type in ('big','credit')), credit_limit_cents bigint not null default 0 check(credit_limit_cents>=0), balance_cents bigint not null default 0, created_at timestamptz default now());
create table public.products(id text primary key, category text not null, name text not null, packaging text not null, pieces_per_pack int not null check(pieces_per_pack>0), carton_price_cents bigint not null default 0, piece_price_cents bigint not null default 0, created_at timestamptz default now());
create table public.inventory(product_id text references public.products(id), location_id text references public.locations(id), quantity_pieces bigint not null default 0 check(quantity_pieces>=0), primary key(product_id,location_id));
create table public.stock_movements(id uuid primary key default gen_random_uuid(), product_id text references public.products(id), location_id text references public.locations(id), delta_pieces bigint not null, reason text not null, receipt_id text, recorded_by uuid references auth.users(id), created_at timestamptz default now());
create table public.accounts(id text primary key, name text not null, kind text not null check(kind in ('bank','sales_cash','petty_cash','safe')), shop_id text references public.locations(id), balance_cents bigint not null default 0);
create table public.sales(id text primary key, shop_id text not null references public.locations(id), customer_id text references public.customers(id), customer_name text not null, pickup_mode text not null check(pickup_mode in ('NOW','TR')), sale_date date not null, subtotal_cents bigint not null, vat_cents bigint not null default 0, withholding_cents bigint not null default 0, net_cents bigint not null, voided boolean not null default false, created_by uuid references auth.users(id), created_at timestamptz default now(), request_key uuid unique);
create table public.sale_items(id uuid primary key default gen_random_uuid(), sale_id text not null references public.sales(id), product_id text references public.products(id), description text not null, unit_label text not null, units int not null check(units>0), quantity_pieces bigint not null check(quantity_pieces>0), unit_price_cents bigint not null, loaded_pieces bigint not null default 0, check(loaded_pieces>=0 and loaded_pieces<=quantity_pieces));
create table public.payments(id uuid primary key default gen_random_uuid(), sale_id text references public.sales(id), customer_id text references public.customers(id), method text not null, account_id text references public.accounts(id), amount_cents bigint not null check(amount_cents>0), reference text, payment_date date not null default current_date, recorded_by uuid references auth.users(id), created_at timestamptz default now());
create table public.account_transactions(id uuid primary key default gen_random_uuid(), account_id text not null references public.accounts(id), delta_cents bigint not null, description text not null, reference text, transaction_date date not null default current_date, transaction_group uuid, recorded_by uuid references auth.users(id), created_at timestamptz default now());
create table public.tranche_dispatches(id uuid primary key default gen_random_uuid(), sale_id text not null references public.sales(id), shop_id text not null references public.locations(id), from_location text not null references public.locations(id), employee_name text not null, waybill text, dispatched_at timestamptz not null default now(), recorded_by uuid references auth.users(id));
create table public.tranche_dispatch_items(dispatch_id uuid references public.tranche_dispatches(id), sale_item_id uuid references public.sale_items(id), quantity_pieces bigint not null check(quantity_pieces>0), primary key(dispatch_id,sale_item_id));
create table public.audit_logs(id uuid primary key default gen_random_uuid(), actor uuid references auth.users(id), action text not null, metadata jsonb not null default '{}'::jsonb, created_at timestamptz default now());
create index on public.sales(shop_id,sale_date);
create index on public.account_transactions(account_id,transaction_date);
create index on public.stock_movements(product_id,location_id);
create index on public.payments(customer_id,payment_date);
create index on public.tranche_dispatches(sale_id);
insert into public.locations(id,name,kind) values ('s1','Shop 1','shop'),('s2','Shop 2','shop'),('w1','Warehouse 1','warehouse'),('w2','Warehouse 2','warehouse'),('w3','Warehouse 3','warehouse');
insert into public.accounts(id,name,kind,shop_id) values ('s1Sales','Shop 1 Sales Cash','sales_cash','s1'),('s1Petty','Shop 1 Petty Cash','petty_cash','s1'),('s2Sales','Shop 2 Sales Cash','sales_cash','s2'),('s2Petty','Shop 2 Petty Cash','petty_cash','s2'),('safe','Owner Safe','safe',null),('CBE-1','CBE-1','bank',null),('CBE-2','CBE-2','bank',null),('CBE-BA','CBE-BA','bank',null),('BOA','BOA','bank',null),('Awash','Awash','bank',null);
do $$ declare t text; begin foreach t in array array['locations','profiles','customers','products','inventory','stock_movements','accounts','sales','sale_items','payments','account_transactions','tranche_dispatches','tranche_dispatch_items','audit_logs'] loop execute format('alter table public.%I enable row level security',t); execute format('revoke all on public.%I from anon,authenticated',t); end loop; end $$;
create policy profiles_read_self on public.profiles for select to authenticated using (user_id=(select auth.uid()));
grant select on public.profiles to authenticated;

-- ===== original migration 20261210193803_pos_v8_role_based_read_and_safe_writes =====
create schema if not exists private;
create or replace function private.pos_role() returns text language sql stable security definer set search_path='' as $$
 select p.role from public.profiles p where p.user_id=(select auth.uid()) and p.active=true
$$;
create or replace function private.pos_shop() returns text language sql stable security definer set search_path='' as $$
 select p.shop_id from public.profiles p where p.user_id=(select auth.uid()) and p.active=true
$$;
revoke all on function private.pos_role() from public,anon;
revoke all on function private.pos_shop() from public,anon;
grant usage on schema private to authenticated;
grant execute on function private.pos_role() to authenticated;
grant execute on function private.pos_shop() to authenticated;
create policy locations_read on public.locations for select to authenticated using (private.pos_role() in ('admin','employee'));
create policy products_read on public.products for select to authenticated using (private.pos_role() in ('admin','employee'));
create policy inventory_read on public.inventory for select to authenticated using (private.pos_role()='admin' or (private.pos_role()='employee' and location_id=private.pos_shop()));
create policy customers_read on public.customers for select to authenticated using (private.pos_role() in ('admin','employee'));
create policy sales_read on public.sales for select to authenticated using (private.pos_role()='admin' or (private.pos_role()='employee' and shop_id=private.pos_shop()));
create policy sale_items_read on public.sale_items for select to authenticated using (exists(select 1 from public.sales s where s.id=sale_id and (private.pos_role()='admin' or (private.pos_role()='employee' and s.shop_id=private.pos_shop()))));
create policy payments_read on public.payments for select to authenticated using (private.pos_role()='admin' or (private.pos_role()='employee' and sale_id in (select id from public.sales where shop_id=private.pos_shop())));
create policy accounts_read on public.accounts for select to authenticated using (private.pos_role()='admin' or (private.pos_role()='employee' and shop_id=private.pos_shop()));
create policy account_transactions_read on public.account_transactions for select to authenticated using (private.pos_role()='admin' or (private.pos_role()='employee' and account_id in (select id from public.accounts where shop_id=private.pos_shop())));
create policy tranche_read on public.tranche_dispatches for select to authenticated using (private.pos_role()='admin' or (private.pos_role()='employee' and shop_id=private.pos_shop()));
create policy tranche_items_read on public.tranche_dispatch_items for select to authenticated using (exists (select 1 from public.tranche_dispatches d where d.id=dispatch_id and (private.pos_role()='admin' or (private.pos_role()='employee' and d.shop_id=private.pos_shop()))));
create policy stock_movements_read on public.stock_movements for select to authenticated using (private.pos_role()='admin' or (private.pos_role()='employee' and location_id=private.pos_shop()));
create policy audit_read on public.audit_logs for select to authenticated using (private.pos_role()='admin');
grant select on public.locations,public.products,public.inventory,public.customers,public.sales,public.sale_items,public.payments,public.accounts,public.account_transactions,public.tranche_dispatches,public.tranche_dispatch_items,public.stock_movements,public.audit_logs to authenticated;
revoke all on public.locations,public.products,public.inventory,public.customers,public.sales,public.sale_items,public.payments,public.accounts,public.account_transactions,public.tranche_dispatches,public.tranche_dispatch_items,public.stock_movements,public.audit_logs from anon;
create or replace function public.pos_customer_save(p_id text,p_name text,p_type text,p_limit bigint)
returns text language plpgsql security definer set search_path='' as $$
declare x text;
begin
 if (select private.pos_role()) <> 'admin' then raise exception 'Admin required'; end if;
 if trim(coalesce(p_name,''))='' or p_type not in ('big','credit') or p_limit<0 then raise exception 'Invalid customer'; end if;
 if p_id is null or p_id='' then
  x='c-'||gen_random_uuid()::text;
  insert into public.customers(id,name,customer_type,credit_limit_cents) values(x,trim(p_name),p_type,p_limit);
 else
  update public.customers set name=trim(p_name), customer_type=p_type,credit_limit_cents=p_limit where id=p_id;
  if not found then raise exception 'Customer not found'; end if; x=p_id;
 end if;
 insert into public.audit_logs(actor,action) values(auth.uid(),'Customer saved '||x);
 return x;
end $$;
revoke all on function public.pos_customer_save(text,text,text,bigint) from public,anon;
grant execute on function public.pos_customer_save(text,text,text,bigint) to authenticated;
create or replace function public.pos_stock_adjust(p_product text,p_location text,p_delta bigint,p_reason text)
returns bigint language plpgsql security definer set search_path='' as $$
declare n bigint;
begin
 if (select private.pos_role()) <> 'admin' then raise exception 'Admin required'; end if;
 if p_delta=0 or trim(coalesce(p_reason,''))='' then raise exception 'Enter quantity and reason'; end if;
 insert into public.inventory(product_id,location_id,quantity_pieces) values(p_product,p_location,0) on conflict do nothing;
 update public.inventory set quantity_pieces=quantity_pieces+p_delta
 where product_id=p_product and location_id=p_location and quantity_pieces+p_delta>=0 returning quantity_pieces into n;
 if not found then raise exception 'Insufficient stock'; end if;
 insert into public.stock_movements(product_id,location_id,delta_pieces,reason,recorded_by)
 values(p_product,p_location,p_delta,p_reason,auth.uid());
 insert into public.audit_logs(actor,action) values(auth.uid(),'Stock adjustment '||p_product||' '||p_delta);
 return n;
end $$;
revoke all on function public.pos_stock_adjust(text,text,bigint,text) from public,anon;
grant execute on function public.pos_stock_adjust(text,text,bigint,text) to authenticated;
create or replace function public.pos_account_out(p_account text,p_amount bigint,p_reason text,p_reference text,p_date date,p_kind text)
returns uuid language plpgsql security definer set search_path='' as $$
declare x uuid; n bigint;
begin
 if (select private.pos_role()) <> 'admin' then raise exception 'Admin required'; end if;
 if p_amount<=0 or p_kind not in ('Expense','Payment') or trim(coalesce(p_reason,''))='' or p_date is null then raise exception 'Invalid payment'; end if;
 update public.accounts set balance_cents=balance_cents-p_amount
 where id=p_account and kind='bank' and balance_cents>=p_amount returning balance_cents into n;
 if not found then raise exception 'Bank balance insufficient or invalid'; end if;
 insert into public.account_transactions(account_id,delta_cents,description,reference,transaction_date,recorded_by)
 values(p_account,-p_amount,'Bank '||p_kind||': '||p_reason,p_reference,p_date,auth.uid()) returning id into x;
 insert into public.audit_logs(actor,action) values(auth.uid(),'Bank '||p_kind||' from '||p_account);
 return x;
end $$;
revoke all on function public.pos_account_out(text,bigint,text,text,date,text) from public,anon;
grant execute on function public.pos_account_out(text,bigint,text,text,date,text) to authenticated;

-- ===== original migration 20261210193842_pos_v8_atomic_sales_dispatch_and_cash =====
create or replace function public.pos_complete_sale(
p_request uuid,p_shop text,p_customer text,p_walk_name text,p_mode text,
p_items jsonb,p_payments jsonb,p_vat boolean,p_withholding boolean,p_sale_date date
) returns text language plpgsql security definer set search_path='' as $$
declare role_name text; assigned text; rid text; c_name text; base bigint:=0; vat bigint; wh bigint; net bigint; paid bigint:=0; credit bigint:=0; obj jsonb; it record; pm record; cid text; itemcount int; paymentcount int; customer_balance bigint; customer_limit bigint; cust_kind text;
begin
 role_name:=private.pos_role(); assigned:=private.pos_shop();
 if role_name not in ('admin','employee') or (role_name='employee' and assigned is distinct from p_shop) then raise exception 'Not authorized for shop'; end if;
 if p_shop not in ('s1','s2') or p_mode not in ('NOW','TR') or p_request is null or p_sale_date is null or p_sale_date>current_date then raise exception 'Invalid sale details'; end if;
 select s.id into rid from public.sales s where request_key=p_request;
 if found then return rid; end if;
 if jsonb_typeof(p_items)<>'array' or jsonb_typeof(p_payments)<>'array' then raise exception 'Items and payments must be arrays'; end if;
 itemcount:=jsonb_array_length(p_items); paymentcount:=jsonb_array_length(p_payments);
 if itemcount<1 or itemcount>100 or paymentcount<1 or paymentcount>10 then raise exception 'Invalid item/payment count'; end if;
 cid:=nullif(p_customer,'');
 if cid is not null then
  select name, balance_cents, credit_limit_cents, customer_type into c_name,customer_balance,customer_limit,cust_kind from public.customers where id=cid for update;
  if not found then raise exception 'Customer not found'; end if;
 else
  if p_mode<>'NOW' then raise exception 'Walk-in must collect now'; end if;
  c_name:=coalesce(nullif(trim(p_walk_name),''),'Walk-in');
 end if;
 for it in select * from jsonb_to_recordset(p_items) as x(product_id text, quantity_pieces bigint, units int, unit_price_cents bigint, unit_label text, description text) loop
  if it.product_id is null or not exists(select 1 from public.products where id=it.product_id) or it.quantity_pieces<=0 or it.units<=0 or it.unit_price_cents<=0 then raise exception 'Invalid item'; end if;
  if it.unit_price_cents>1000000000000 or it.units>100000 then raise exception 'Invalid price or quantity'; end if;
  base:=base+(it.units::bigint*it.unit_price_cents);
 end loop;
 vat:=case when p_vat then round(base*0.15)::bigint else 0 end;
 wh:=case when p_withholding then round(base*0.02)::bigint else 0 end;
 net:=base+vat-wh;
 if net<=0 then raise exception 'Invalid amount'; end if;
 for pm in select * from jsonb_to_recordset(p_payments) as x(method text, amount_cents bigint, reference text) loop
  if pm.amount_cents<=0 or pm.method is null or pm.method not in ('Cash','Credit','CBE-1','CBE-2','CBE-BA','BOA','Awash') then raise exception 'Invalid payment'; end if;
  if pm.method='Credit' then credit:=credit+pm.amount_cents; end if;
  paid:=paid+pm.amount_cents;
 end loop;
 if paid<>net then raise exception 'Payments do not match net sale'; end if;
 if credit>0 and cid is null then raise exception 'Credit needs registered customer'; end if;
 if credit>0 and customer_balance+credit>customer_limit then raise exception 'Customer credit limit exceeded'; end if;
 rid:=upper(p_shop)||'-'||substr(replace(p_request::text,'-',''),1,12);
 insert into public.sales(id,shop_id,customer_id,customer_name,pickup_mode,sale_date,subtotal_cents,vat_cents,withholding_cents,net_cents,created_by,request_key)
 values(rid,p_shop,cid,c_name,p_mode,p_sale_date,base,vat,wh,net,auth.uid(),p_request);
 for it in select * from jsonb_to_recordset(p_items) as x(product_id text, quantity_pieces bigint, units int, unit_price_cents bigint, unit_label text, description text) loop
  if p_mode='NOW' then
   update public.inventory set quantity_pieces=quantity_pieces-it.quantity_pieces where product_id=it.product_id and location_id=p_shop and quantity_pieces>=it.quantity_pieces;
   if not found then raise exception 'Insufficient stock for %',it.product_id; end if;
   insert into public.stock_movements(product_id,location_id,delta_pieces,reason,receipt_id,recorded_by)
   values(it.product_id,p_shop,-it.quantity_pieces,'Sale',rid,auth.uid());
  end if;
  insert into public.sale_items(sale_id,product_id,description,unit_label,units,quantity_pieces,unit_price_cents,loaded_pieces)
  values(rid,it.product_id,coalesce(it.description,it.product_id),coalesce(it.unit_label,'unit'),it.units,it.quantity_pieces,it.unit_price_cents,case when p_mode='NOW' then it.quantity_pieces else 0 end);
 end loop;
 if credit>0 then update public.customers set balance_cents=balance_cents+credit where id=cid; end if;
 for pm in select * from jsonb_to_recordset(p_payments) as x(method text, amount_cents bigint, reference text) loop
  insert into public.payments(sale_id,customer_id,method,account_id,amount_cents,reference,payment_date,recorded_by)
  values(rid,cid,pm.method,case when pm.method='Credit' then null when pm.method='Cash' then p_shop||'Sales' else pm.method end,pm.amount_cents,pm.reference,p_sale_date,auth.uid());
  if pm.method<>'Credit' then
   update public.accounts set balance_cents=balance_cents+pm.amount_cents where id=case when pm.method='Cash' then p_shop||'Sales' else pm.method end;
   insert into public.account_transactions(account_id,delta_cents,description,reference,transaction_date,recorded_by)
   values(case when pm.method='Cash' then p_shop||'Sales' else pm.method end,pm.amount_cents,'Sale '||rid||' ('||c_name||')',pm.reference,p_sale_date,auth.uid());
  end if;
 end loop;
 insert into public.audit_logs(actor,action) values(auth.uid(),'Sale '||rid);
 return rid;
end $$;
revoke all on function public.pos_complete_sale(uuid,text,text,text,text,jsonb,jsonb,boolean,boolean,date) from public,anon;
grant execute on function public.pos_complete_sale(uuid,text,text,text,text,jsonb,jsonb,boolean,boolean,date) to authenticated;

create or replace function public.pos_dispatch(p_sale text,p_location text,p_employee text,p_items jsonb,p_waybill text)
returns uuid language plpgsql security definer set search_path='' as $$
declare r public.sales%rowtype; x record; d uuid; remaining bigint; n bigint;
begin
 select * into r from public.sales where id=p_sale for update;
 if not found or r.voided or r.pickup_mode<>'TR' then raise exception 'Invalid tranche sale'; end if;
 if (select private.pos_role()) not in ('admin','employee') or ((select private.pos_role())='employee' and (select private.pos_shop())<>r.shop_id) then raise exception 'Unauthorized'; end if;
 if trim(coalesce(p_employee,''))='' or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)<1 then raise exception 'Invalid dispatch'; end if;
 if not exists(select 1 from public.locations where id=p_location) then raise exception 'Unknown location'; end if;
 insert into public.tranche_dispatches(sale_id,shop_id,from_location,employee_name,waybill,recorded_by) values(p_sale,r.shop_id,p_location,trim(p_employee),p_waybill,auth.uid()) returning id into d;
 for x in select * from jsonb_to_recordset(p_items) as j(sale_item_id uuid,quantity_pieces bigint) loop
  if x.quantity_pieces<=0 then raise exception 'Invalid dispatch quantity'; end if;
  update public.sale_items set loaded_pieces=loaded_pieces+x.quantity_pieces where id=x.sale_item_id and sale_id=p_sale and loaded_pieces+x.quantity_pieces<=quantity_pieces returning quantity_pieces-loaded_pieces into remaining;
  if not found then raise exception 'Exceeded remaining tranche'; end if;
  update public.inventory i set quantity_pieces=quantity_pieces-x.quantity_pieces where i.product_id=(select si.product_id from public.sale_items si where si.id=x.sale_item_id) and i.location_id=p_location and quantity_pieces>=x.quantity_pieces;
  if not found then raise exception 'Insufficient stock for dispatch'; end if;
  insert into public.tranche_dispatch_items(dispatch_id,sale_item_id,quantity_pieces) values(d,x.sale_item_id,x.quantity_pieces);
  insert into public.stock_movements(product_id,location_id,delta_pieces,reason,receipt_id,recorded_by) values((select product_id from public.sale_items where id=x.sale_item_id),p_location,-x.quantity_pieces,'Tranche dispatch',p_sale,auth.uid());
 end loop;
 insert into public.audit_logs(actor,action) values(auth.uid(),'Tranche dispatch '||p_sale||' by '||trim(p_employee));
 return d;
end $$;
revoke all on function public.pos_dispatch(text,text,text,jsonb,text) from public,anon;
grant execute on function public.pos_dispatch(text,text,text,jsonb,text) to authenticated;

create or replace function public.pos_customer_payment(p_customer text,p_account text,p_amount bigint,p_reference text)
returns uuid language plpgsql security definer set search_path='' as $$
declare x uuid; n bigint; name text;
begin
 if (select private.pos_role())<>'admin' then raise exception 'Admin required'; end if;
 if p_amount<=0 then raise exception 'Invalid payment'; end if;
 update public.customers set balance_cents=balance_cents-p_amount where id=p_customer and balance_cents>=p_amount returning balance_cents,customers.name into n,name;
 if not found then raise exception 'Amount exceeds outstanding'; end if;
 update public.accounts set balance_cents=balance_cents+p_amount where id=p_account;
 if not found then raise exception 'Unknown account'; end if;
 insert into public.payments(customer_id,method,account_id,amount_cents,reference,payment_date,recorded_by) values(p_customer,'Customer repayment',p_account,p_amount,p_reference,current_date,auth.uid()) returning id into x;
 insert into public.account_transactions(account_id,delta_cents,description,reference,recorded_by) values(p_account,p_amount,'Payment from '||name,p_reference,auth.uid());
 insert into public.audit_logs(actor,action) values(auth.uid(),'Customer payment '||name);
 return x;
end $$;
revoke all on function public.pos_customer_payment(text,text,bigint,text) from public,anon;
grant execute on function public.pos_customer_payment(text,text,bigint,text) to authenticated;

create or replace function public.pos_transfer(p_from text,p_to text,p_amount bigint,p_note text)
returns uuid language plpgsql security definer set search_path='' as $$
declare x uuid:=gen_random_uuid(); n bigint; role_name text; assigned text;
begin
 role_name:=private.pos_role();assigned:=private.pos_shop();
 if role_name not in ('admin','employee') then raise exception 'Unauthorized'; end if;
 if p_from=p_to or p_amount<=0 then raise exception 'Invalid transfer'; end if;
 if role_name='employee' and (p_from<>assigned||'Sales' or p_to not in (select id from public.accounts where kind='bank')) then raise exception 'Only shop sales cash deposits allowed'; end if;
 update public.accounts set balance_cents=balance_cents-p_amount where id=p_from and balance_cents>=p_amount returning balance_cents into n;
 if not found then raise exception 'Insufficient funds'; end if;
 update public.accounts set balance_cents=balance_cents+p_amount where id=p_to;
 if not found then raise exception 'Invalid destination'; end if;
 insert into public.account_transactions(account_id,delta_cents,description,transaction_group,recorded_by) values(p_from,-p_amount,'Moved to '||p_to||': '||coalesce(p_note,''),x,auth.uid()),(p_to,p_amount,'Received from '||p_from||': '||coalesce(p_note,''),x,auth.uid());
 return x;
end $$;
revoke all on function public.pos_transfer(text,text,bigint,text) from public,anon;
grant execute on function public.pos_transfer(text,text,bigint,text) to authenticated;

create or replace function public.pos_petty_expense(p_shop text,p_amount bigint,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare x uuid; acct text:=p_shop||'Petty';
begin
 if (select private.pos_role()) not in ('admin','employee') or ((select private.pos_role())='employee' and (select private.pos_shop())<>p_shop) then raise exception 'Unauthorized'; end if;
 if p_amount<=0 or trim(coalesce(p_reason,''))='' then raise exception 'Invalid expense'; end if;
 update public.accounts set balance_cents=balance_cents-p_amount where id=acct and balance_cents>=p_amount;
 if not found then raise exception 'Insufficient petty cash'; end if;
 insert into public.account_transactions(account_id,delta_cents,description,recorded_by) values(acct,-p_amount,'Expense: '||trim(p_reason),auth.uid()) returning id into x;
 return x;
end $$;
revoke all on function public.pos_petty_expense(text,bigint,text) from public,anon;
grant execute on function public.pos_petty_expense(text,bigint,text) to authenticated;

-- ===== original migration 20261210194832_pos_v8_reject_missing_roles =====
CREATE OR REPLACE FUNCTION public.pos_account_out(p_account text, p_amount bigint, p_reason text, p_reference text, p_date date, p_kind text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare x uuid; n bigint;
begin
 if (select private.pos_role()) is distinct from 'admin' then raise exception 'Admin required'; end if;
 if p_amount<=0 or p_kind not in ('Expense','Payment') or trim(coalesce(p_reason,''))='' or p_date is null then raise exception 'Invalid payment'; end if;
 update public.accounts set balance_cents=balance_cents-p_amount
 where id=p_account and kind='bank' and balance_cents>=p_amount returning balance_cents into n;
 if not found then raise exception 'Bank balance insufficient or invalid'; end if;
 insert into public.account_transactions(account_id,delta_cents,description,reference,transaction_date,recorded_by)
 values(p_account,-p_amount,'Bank '||p_kind||': '||p_reason,p_reference,p_date,auth.uid()) returning id into x;
 insert into public.audit_logs(actor,action) values(auth.uid(),'Bank '||p_kind||' from '||p_account);
 return x;
end $function$
;
CREATE OR REPLACE FUNCTION public.pos_complete_sale(p_request uuid, p_shop text, p_customer text, p_walk_name text, p_mode text, p_items jsonb, p_payments jsonb, p_vat boolean, p_withholding boolean, p_sale_date date)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare role_name text; assigned text; rid text; c_name text; base bigint:=0; vat bigint; wh bigint; net bigint; paid bigint:=0; credit bigint:=0; obj jsonb; it record; pm record; cid text; itemcount int; paymentcount int; customer_balance bigint; customer_limit bigint; cust_kind text;
begin
 role_name:=private.pos_role(); assigned:=private.pos_shop();
 if (role_name is null or role_name not in ('admin','employee')) or (role_name='employee' and assigned is distinct from p_shop) then raise exception 'Not authorized for shop'; end if;
 if p_shop not in ('s1','s2') or p_mode not in ('NOW','TR') or p_request is null or p_sale_date is null or p_sale_date>current_date then raise exception 'Invalid sale details'; end if;
 select s.id into rid from public.sales s where request_key=p_request;
 if found then return rid; end if;
 if jsonb_typeof(p_items)<>'array' or jsonb_typeof(p_payments)<>'array' then raise exception 'Items and payments must be arrays'; end if;
 itemcount:=jsonb_array_length(p_items); paymentcount:=jsonb_array_length(p_payments);
 if itemcount<1 or itemcount>100 or paymentcount<1 or paymentcount>10 then raise exception 'Invalid item/payment count'; end if;
 cid:=nullif(p_customer,'');
 if cid is not null then
  select name, balance_cents, credit_limit_cents, customer_type into c_name,customer_balance,customer_limit,cust_kind from public.customers where id=cid for update;
  if not found then raise exception 'Customer not found'; end if;
 else
  if p_mode<>'NOW' then raise exception 'Walk-in must collect now'; end if;
  c_name:=coalesce(nullif(trim(p_walk_name),''),'Walk-in');
 end if;
 for it in select * from jsonb_to_recordset(p_items) as x(product_id text, quantity_pieces bigint, units int, unit_price_cents bigint, unit_label text, description text) loop
  if it.product_id is null or not exists(select 1 from public.products where id=it.product_id) or it.quantity_pieces<=0 or it.units<=0 or it.unit_price_cents<=0 then raise exception 'Invalid item'; end if;
  if it.unit_price_cents>1000000000000 or it.units>100000 then raise exception 'Invalid price or quantity'; end if;
  base:=base+(it.units::bigint*it.unit_price_cents);
 end loop;
 vat:=case when p_vat then round(base*0.15)::bigint else 0 end;
 wh:=case when p_withholding then round(base*0.02)::bigint else 0 end;
 net:=base+vat-wh;
 if net<=0 then raise exception 'Invalid amount'; end if;
 for pm in select * from jsonb_to_recordset(p_payments) as x(method text, amount_cents bigint, reference text) loop
  if pm.amount_cents<=0 or pm.method is null or pm.method not in ('Cash','Credit','CBE-1','CBE-2','CBE-BA','BOA','Awash') then raise exception 'Invalid payment'; end if;
  if pm.method='Credit' then credit:=credit+pm.amount_cents; end if;
  paid:=paid+pm.amount_cents;
 end loop;
 if paid<>net then raise exception 'Payments do not match net sale'; end if;
 if credit>0 and cid is null then raise exception 'Credit needs registered customer'; end if;
 if credit>0 and customer_balance+credit>customer_limit then raise exception 'Customer credit limit exceeded'; end if;
 rid:=upper(p_shop)||'-'||substr(replace(p_request::text,'-',''),1,12);
 insert into public.sales(id,shop_id,customer_id,customer_name,pickup_mode,sale_date,subtotal_cents,vat_cents,withholding_cents,net_cents,created_by,request_key)
 values(rid,p_shop,cid,c_name,p_mode,p_sale_date,base,vat,wh,net,auth.uid(),p_request);
 for it in select * from jsonb_to_recordset(p_items) as x(product_id text, quantity_pieces bigint, units int, unit_price_cents bigint, unit_label text, description text) loop
  if p_mode='NOW' then
   update public.inventory set quantity_pieces=quantity_pieces-it.quantity_pieces where product_id=it.product_id and location_id=p_shop and quantity_pieces>=it.quantity_pieces;
   if not found then raise exception 'Insufficient stock for %',it.product_id; end if;
   insert into public.stock_movements(product_id,location_id,delta_pieces,reason,receipt_id,recorded_by)
   values(it.product_id,p_shop,-it.quantity_pieces,'Sale',rid,auth.uid());
  end if;
  insert into public.sale_items(sale_id,product_id,description,unit_label,units,quantity_pieces,unit_price_cents,loaded_pieces)
  values(rid,it.product_id,coalesce(it.description,it.product_id),coalesce(it.unit_label,'unit'),it.units,it.quantity_pieces,it.unit_price_cents,case when p_mode='NOW' then it.quantity_pieces else 0 end);
 end loop;
 if credit>0 then update public.customers set balance_cents=balance_cents+credit where id=cid; end if;
 for pm in select * from jsonb_to_recordset(p_payments) as x(method text, amount_cents bigint, reference text) loop
  insert into public.payments(sale_id,customer_id,method,account_id,amount_cents,reference,payment_date,recorded_by)
  values(rid,cid,pm.method,case when pm.method='Credit' then null when pm.method='Cash' then p_shop||'Sales' else pm.method end,pm.amount_cents,pm.reference,p_sale_date,auth.uid());
  if pm.method<>'Credit' then
   update public.accounts set balance_cents=balance_cents+pm.amount_cents where id=case when pm.method='Cash' then p_shop||'Sales' else pm.method end;
   insert into public.account_transactions(account_id,delta_cents,description,reference,transaction_date,recorded_by)
   values(case when pm.method='Cash' then p_shop||'Sales' else pm.method end,pm.amount_cents,'Sale '||rid||' ('||c_name||')',pm.reference,p_sale_date,auth.uid());
  end if;
 end loop;
 insert into public.audit_logs(actor,action) values(auth.uid(),'Sale '||rid);
 return rid;
end $function$
;
CREATE OR REPLACE FUNCTION public.pos_customer_payment(p_customer text, p_account text, p_amount bigint, p_reference text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare x uuid; n bigint; name text;
begin
 if (select private.pos_role()) is distinct from 'admin' then raise exception 'Admin required'; end if;
 if p_amount<=0 then raise exception 'Invalid payment'; end if;
 update public.customers set balance_cents=balance_cents-p_amount where id=p_customer and balance_cents>=p_amount returning balance_cents,customers.name into n,name;
 if not found then raise exception 'Amount exceeds outstanding'; end if;
 update public.accounts set balance_cents=balance_cents+p_amount where id=p_account;
 if not found then raise exception 'Unknown account'; end if;
 insert into public.payments(customer_id,method,account_id,amount_cents,reference,payment_date,recorded_by) values(p_customer,'Customer repayment',p_account,p_amount,p_reference,current_date,auth.uid()) returning id into x;
 insert into public.account_transactions(account_id,delta_cents,description,reference,recorded_by) values(p_account,p_amount,'Payment from '||name,p_reference,auth.uid());
 insert into public.audit_logs(actor,action) values(auth.uid(),'Customer payment '||name);
 return x;
end $function$
;
CREATE OR REPLACE FUNCTION public.pos_customer_save(p_id text, p_name text, p_type text, p_limit bigint)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare x text;
begin
 if (select private.pos_role()) is distinct from 'admin' then raise exception 'Admin required'; end if;
 if trim(coalesce(p_name,''))='' or p_type not in ('big','credit') or p_limit<0 then raise exception 'Invalid customer'; end if;
 if p_id is null or p_id='' then
  x='c-'||gen_random_uuid()::text;
  insert into public.customers(id,name,customer_type,credit_limit_cents) values(x,trim(p_name),p_type,p_limit);
 else
  update public.customers set name=trim(p_name), customer_type=p_type,credit_limit_cents=p_limit where id=p_id;
  if not found then raise exception 'Customer not found'; end if; x=p_id;
 end if;
 insert into public.audit_logs(actor,action) values(auth.uid(),'Customer saved '||x);
 return x;
end $function$
;
CREATE OR REPLACE FUNCTION public.pos_dispatch(p_sale text, p_location text, p_employee text, p_items jsonb, p_waybill text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.sales%rowtype; x record; d uuid; remaining bigint; n bigint;
begin
 select * into r from public.sales where id=p_sale for update;
 if not found or r.voided or r.pickup_mode<>'TR' then raise exception 'Invalid tranche sale'; end if;
 if ((select private.pos_role()) is null or (select private.pos_role()) not in ('admin','employee')) or ((select private.pos_role())='employee' and (select private.pos_shop())<>r.shop_id) then raise exception 'Unauthorized'; end if;
 if trim(coalesce(p_employee,''))='' or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)<1 then raise exception 'Invalid dispatch'; end if;
 if not exists(select 1 from public.locations where id=p_location) then raise exception 'Unknown location'; end if;
 insert into public.tranche_dispatches(sale_id,shop_id,from_location,employee_name,waybill,recorded_by) values(p_sale,r.shop_id,p_location,trim(p_employee),p_waybill,auth.uid()) returning id into d;
 for x in select * from jsonb_to_recordset(p_items) as j(sale_item_id uuid,quantity_pieces bigint) loop
  if x.quantity_pieces<=0 then raise exception 'Invalid dispatch quantity'; end if;
  update public.sale_items set loaded_pieces=loaded_pieces+x.quantity_pieces where id=x.sale_item_id and sale_id=p_sale and loaded_pieces+x.quantity_pieces<=quantity_pieces returning quantity_pieces-loaded_pieces into remaining;
  if not found then raise exception 'Exceeded remaining tranche'; end if;
  update public.inventory i set quantity_pieces=quantity_pieces-x.quantity_pieces where i.product_id=(select si.product_id from public.sale_items si where si.id=x.sale_item_id) and i.location_id=p_location and quantity_pieces>=x.quantity_pieces;
  if not found then raise exception 'Insufficient stock for dispatch'; end if;
  insert into public.tranche_dispatch_items(dispatch_id,sale_item_id,quantity_pieces) values(d,x.sale_item_id,x.quantity_pieces);
  insert into public.stock_movements(product_id,location_id,delta_pieces,reason,receipt_id,recorded_by) values((select product_id from public.sale_items where id=x.sale_item_id),p_location,-x.quantity_pieces,'Tranche dispatch',p_sale,auth.uid());
 end loop;
 insert into public.audit_logs(actor,action) values(auth.uid(),'Tranche dispatch '||p_sale||' by '||trim(p_employee));
 return d;
end $function$
;
CREATE OR REPLACE FUNCTION public.pos_petty_expense(p_shop text, p_amount bigint, p_reason text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare x uuid; acct text:=p_shop||'Petty';
begin
 if ((select private.pos_role()) is null or (select private.pos_role()) not in ('admin','employee')) or ((select private.pos_role())='employee' and (select private.pos_shop())<>p_shop) then raise exception 'Unauthorized'; end if;
 if p_amount<=0 or trim(coalesce(p_reason,''))='' then raise exception 'Invalid expense'; end if;
 update public.accounts set balance_cents=balance_cents-p_amount where id=acct and balance_cents>=p_amount;
 if not found then raise exception 'Insufficient petty cash'; end if;
 insert into public.account_transactions(account_id,delta_cents,description,recorded_by) values(acct,-p_amount,'Expense: '||trim(p_reason),auth.uid()) returning id into x;
 return x;
end $function$
;
CREATE OR REPLACE FUNCTION public.pos_stock_adjust(p_product text, p_location text, p_delta bigint, p_reason text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare n bigint;
begin
 if (select private.pos_role()) is distinct from 'admin' then raise exception 'Admin required'; end if;
 if p_delta=0 or trim(coalesce(p_reason,''))='' then raise exception 'Enter quantity and reason'; end if;
 insert into public.inventory(product_id,location_id,quantity_pieces) values(p_product,p_location,0) on conflict do nothing;
 update public.inventory set quantity_pieces=quantity_pieces+p_delta
 where product_id=p_product and location_id=p_location and quantity_pieces+p_delta>=0 returning quantity_pieces into n;
 if not found then raise exception 'Insufficient stock'; end if;
 insert into public.stock_movements(product_id,location_id,delta_pieces,reason,recorded_by)
 values(p_product,p_location,p_delta,p_reason,auth.uid());
 insert into public.audit_logs(actor,action) values(auth.uid(),'Stock adjustment '||p_product||' '||p_delta);
 return n;
end $function$
;
CREATE OR REPLACE FUNCTION public.pos_transfer(p_from text, p_to text, p_amount bigint, p_note text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare x uuid:=gen_random_uuid(); n bigint; role_name text; assigned text;
begin
 role_name:=private.pos_role();assigned:=private.pos_shop();
 if (role_name is null or role_name not in ('admin','employee')) then raise exception 'Unauthorized'; end if;
 if p_from=p_to or p_amount<=0 then raise exception 'Invalid transfer'; end if;
 if role_name='employee' and (p_from<>assigned||'Sales' or p_to not in (select id from public.accounts where kind='bank')) then raise exception 'Only shop sales cash deposits allowed'; end if;
 update public.accounts set balance_cents=balance_cents-p_amount where id=p_from and balance_cents>=p_amount returning balance_cents into n;
 if not found then raise exception 'Insufficient funds'; end if;
 update public.accounts set balance_cents=balance_cents+p_amount where id=p_to;
 if not found then raise exception 'Invalid destination'; end if;
 insert into public.account_transactions(account_id,delta_cents,description,transaction_group,recorded_by) values(p_from,-p_amount,'Moved to '||p_to||': '||coalesce(p_note,''),x,auth.uid()),(p_to,p_amount,'Received from '||p_from||': '||coalesce(p_note,''),x,auth.uid());
 return x;
end $function$
;

-- ===== original migration 20261210200046_pos_v8_pin_login_private_verifier =====
create table if not exists private.pos_pin_credentials (
 role text primary key check(role in ('admin','s1','s2')),
 pin_hash text,
 failures int not null default 0,
 locked_until timestamptz,
 auth_user_id uuid unique references auth.users(id)
);
revoke all on private.pos_pin_credentials from public,anon,authenticated;
insert into private.pos_pin_credentials(role) values('admin'),('s1'),('s2') on conflict do nothing;
create or replace function public.pos_pin_verify(p_role text,p_pin text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c private.pos_pin_credentials%rowtype;
begin
 if (select auth.role()) is distinct from 'service_role' then return jsonb_build_object('ok',false); end if;
 if p_role not in ('admin','s1','s2') or p_pin is null or p_pin !~ '^[0-9]{4,12}$' then return jsonb_build_object('ok',false); end if;
 select * into c from private.pos_pin_credentials where role=p_role for update;
 if not found or c.pin_hash is null then return jsonb_build_object('ok',false,'unconfigured',true); end if;
 if c.locked_until>now() then return jsonb_build_object('ok',false,'blocked',true); end if;
 if c.pin_hash=extensions.crypt(p_pin,c.pin_hash) then
  update private.pos_pin_credentials set failures=0,locked_until=null where role=p_role;
  return jsonb_build_object('ok',true,'user_id',c.auth_user_id);
 end if;
 update private.pos_pin_credentials set failures=case when locked_until is not null and locked_until<=now() then 1 else failures+1 end,
 locked_until=case when (case when locked_until is not null and locked_until<=now() then 1 else failures+1 end)>=5 then now()+interval '5 minutes' else null end
 where role=p_role;
 return jsonb_build_object('ok',false);
end $$;
create or replace function public.pos_pin_attach(p_role text,p_user uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare existing uuid;
begin
 if (select auth.role()) is distinct from 'service_role' then return false; end if;
 select auth_user_id into existing from private.pos_pin_credentials where role=p_role for update;
 if not found or (existing is not null and existing<>p_user) then return false; end if;
 update private.pos_pin_credentials set auth_user_id=p_user where role=p_role;
 insert into public.profiles(user_id,display_name,role,shop_id,active)
 values(p_user,case when p_role='admin' then 'Owner / Admin' when p_role='s1' then 'Shop 1' else 'Shop 2' end,
 case when p_role='admin' then 'admin' else 'employee' end,
 case when p_role='admin' then null else p_role end,true)
 on conflict(user_id) do nothing;
 return true;
end $$;
revoke all on function public.pos_pin_verify(text,text),public.pos_pin_attach(text,uuid) from public,anon,authenticated;
grant execute on function public.pos_pin_verify(text,text),public.pos_pin_attach(text,uuid) to service_role;

-- ===== original migration 20261210202846_pos_v8_product_and_stock_transfer_transactions =====
create or replace function public.pos_product_save(p_id text,p_category text,p_name text,p_pack text,p_per integer,p_carton bigint,p_piece bigint)
returns text language plpgsql security definer set search_path='' as $$
declare x text;
begin
 if (select private.pos_role()) is distinct from 'admin' then raise exception 'Admin required'; end if;
 if trim(coalesce(p_name,''))='' or trim(coalesce(p_category,''))='' or trim(coalesce(p_pack,''))='' or p_per<1 or p_per>10000 or p_carton<=0 or p_piece<=0 then raise exception 'Invalid product'; end if;
 if p_id is null or p_id='' then
  x='p-'||gen_random_uuid()::text;
  insert into public.products(id,category,name,packaging,pieces_per_pack,carton_price_cents,piece_price_cents) values(x,trim(p_category),trim(p_name),trim(p_pack),p_per,p_carton,p_piece);
  insert into public.inventory(product_id,location_id,quantity_pieces) select x,l.id,0 from public.locations l;
 else
  x=p_id;
  update public.products set category=trim(p_category),name=trim(p_name),packaging=trim(p_pack),pieces_per_pack=p_per,carton_price_cents=p_carton,piece_price_cents=p_piece where id=p_id;
  if not found then raise exception 'Product not found'; end if;
 end if;
 insert into public.audit_logs(actor,action) values(auth.uid(),'Product saved '||x);
 return x;
end $$;
revoke all on function public.pos_product_save(text,text,text,text,integer,bigint,bigint) from public,anon;
grant execute on function public.pos_product_save(text,text,text,text,integer,bigint,bigint) to authenticated;

create or replace function public.pos_stock_transfer(p_product text,p_from text,p_to text,p_qty bigint,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare x uuid:=gen_random_uuid();
begin
 if (select private.pos_role()) is distinct from 'admin' then raise exception 'Admin required'; end if;
 if p_qty<=0 or p_from=p_to or trim(coalesce(p_reason,''))='' then raise exception 'Invalid stock transfer'; end if;
 update public.inventory set quantity_pieces=quantity_pieces-p_qty where product_id=p_product and location_id=p_from and quantity_pieces>=p_qty;
 if not found then raise exception 'Insufficient source stock'; end if;
 insert into public.inventory(product_id,location_id,quantity_pieces) values(p_product,p_to,p_qty)
 on conflict(product_id,location_id) do update set quantity_pieces=public.inventory.quantity_pieces+excluded.quantity_pieces;
 insert into public.stock_movements(product_id,location_id,delta_pieces,reason,recorded_by) values
 (p_product,p_from,-p_qty,'Transfer to '||p_to||': '||p_reason,auth.uid()),
 (p_product,p_to,p_qty,'Transfer from '||p_from||': '||p_reason,auth.uid());
 insert into public.audit_logs(actor,action) values(auth.uid(),'Stock transfer '||p_product||' '||p_qty||' from '||p_from||' to '||p_to);
 return x;
end $$;
revoke all on function public.pos_stock_transfer(text,text,text,bigint,text) from public,anon;
grant execute on function public.pos_stock_transfer(text,text,text,bigint,text) to authenticated;

-- ===== original migration 20261210202930_pos_v8_realtime_shared_records =====
do $$ declare t text; begin foreach t in array array['customers','inventory','sales','accounts','account_transactions','tranche_dispatches','products'] loop if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then execute format('alter publication supabase_realtime add table public.%I',t); end if; end loop; end $$;

-- ===== original migration 20261210203730_pos_v8_receipt_void_and_account_adjust =====
create or replace function public.pos_void_sale(p_sale text)
returns boolean language plpgsql security definer set search_path='' as $$
declare s public.sales%rowtype; pm record; it record; posted bigint;
begin
 if (select private.pos_role()) is distinct from 'admin' then raise exception 'Admin required'; end if;
 select * into s from public.sales where id=p_sale for update;
 if not found or s.voided then raise exception 'Receipt missing or already voided'; end if;
 if exists(select 1 from public.tranche_dispatches where sale_id=p_sale) then raise exception 'Receipt has dispatch history: void unavailable'; end if;
 for it in select * from public.sale_items where sale_id=p_sale loop
  if s.pickup_mode='NOW' then
   insert into public.inventory(product_id,location_id,quantity_pieces) values(it.product_id,s.shop_id,it.quantity_pieces)
   on conflict(product_id,location_id) do update set quantity_pieces=public.inventory.quantity_pieces+excluded.quantity_pieces;
   insert into public.stock_movements(product_id,location_id,delta_pieces,reason,receipt_id,recorded_by) values(it.product_id,s.shop_id,it.quantity_pieces,'Void sale',s.id,auth.uid());
  end if;
 end loop;
 for pm in select * from public.payments where sale_id=p_sale loop
  if pm.method='Credit' then
   update public.customers set balance_cents=balance_cents-pm.amount_cents where id=s.customer_id and balance_cents>=pm.amount_cents;
   if not found then raise exception 'Credit balance changed; manual reconciliation required'; end if;
  else
   update public.accounts set balance_cents=balance_cents-pm.amount_cents where id=pm.account_id and balance_cents>=pm.amount_cents;
   if not found then raise exception 'Insufficient funds to reverse sale; reconcile account first'; end if;
   insert into public.account_transactions(account_id,delta_cents,description,reference,transaction_date,recorded_by)
    values(pm.account_id,-pm.amount_cents,'VOID '||s.id,pm.reference,current_date,auth.uid());
  end if;
 end loop;
 update public.sales set voided=true where id=p_sale;
 insert into public.audit_logs(actor,action) values(auth.uid(),'VOID sale '||p_sale);
 return true;
end $$;
revoke all on function public.pos_void_sale(text) from public,anon;
grant execute on function public.pos_void_sale(text) to authenticated;

create or replace function public.pos_account_adjust(p_account text,p_amount bigint,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare x uuid; result_amount bigint;
begin
 if (select private.pos_role()) is distinct from 'admin' then raise exception 'Admin required'; end if;
 if p_amount=0 or trim(coalesce(p_reason,''))='' or abs(p_amount)>1000000000000 then raise exception 'Invalid adjustment'; end if;
 update public.accounts set balance_cents=balance_cents+p_amount
 where id=p_account and balance_cents+p_amount>=0 returning balance_cents into result_amount;
 if not found then raise exception 'Account missing or insufficient funds'; end if;
 insert into public.account_transactions(account_id,delta_cents,description,recorded_by) values(p_account,p_amount,'Admin adjustment: '||trim(p_reason),auth.uid()) returning id into x;
 insert into public.audit_logs(actor,action) values(auth.uid(),'Admin account adjustment '||p_account);
 return x;
end $$;
revoke all on function public.pos_account_adjust(text,bigint,text) from public,anon;
grant execute on function public.pos_account_adjust(text,bigint,text) to authenticated;

-- ===== original migration 20261210205822_pos_v8_tolerate_local_sale_dates =====
CREATE OR REPLACE FUNCTION public.pos_complete_sale(p_request uuid, p_shop text, p_customer text, p_walk_name text, p_mode text, p_items jsonb, p_payments jsonb, p_vat boolean, p_withholding boolean, p_sale_date date)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare role_name text; assigned text; rid text; c_name text; base bigint:=0; vat bigint; wh bigint; net bigint; paid bigint:=0; credit bigint:=0; obj jsonb; it record; pm record; cid text; itemcount int; paymentcount int; customer_balance bigint; customer_limit bigint; cust_kind text;
begin
 role_name:=private.pos_role(); assigned:=private.pos_shop();
 if (role_name is null or role_name not in ('admin','employee')) or (role_name='employee' and assigned is distinct from p_shop) then raise exception 'Not authorized for shop'; end if;
 if p_shop not in ('s1','s2') or p_mode not in ('NOW','TR') or p_request is null or p_sale_date is null or p_sale_date > (now() AT TIME ZONE 'Asia/Addis_Ababa')::date + 1 then raise exception 'Invalid sale details'; end if;
 select s.id into rid from public.sales s where request_key=p_request;
 if found then return rid; end if;
 if jsonb_typeof(p_items)<>'array' or jsonb_typeof(p_payments)<>'array' then raise exception 'Items and payments must be arrays'; end if;
 itemcount:=jsonb_array_length(p_items); paymentcount:=jsonb_array_length(p_payments);
 if itemcount<1 or itemcount>100 or paymentcount<1 or paymentcount>10 then raise exception 'Invalid item/payment count'; end if;
 cid:=nullif(p_customer,'');
 if cid is not null then
  select name, balance_cents, credit_limit_cents, customer_type into c_name,customer_balance,customer_limit,cust_kind from public.customers where id=cid for update;
  if not found then raise exception 'Customer not found'; end if;
 else
  if p_mode<>'NOW' then raise exception 'Walk-in must collect now'; end if;
  c_name:=coalesce(nullif(trim(p_walk_name),''),'Walk-in');
 end if;
 for it in select * from jsonb_to_recordset(p_items) as x(product_id text, quantity_pieces bigint, units int, unit_price_cents bigint, unit_label text, description text) loop
  if it.product_id is null or not exists(select 1 from public.products where id=it.product_id) or it.quantity_pieces<=0 or it.units<=0 or it.unit_price_cents<=0 then raise exception 'Invalid item'; end if;
  if it.unit_price_cents>1000000000000 or it.units>100000 then raise exception 'Invalid price or quantity'; end if;
  base:=base+(it.units::bigint*it.unit_price_cents);
 end loop;
 vat:=case when p_vat then round(base*0.15)::bigint else 0 end;
 wh:=case when p_withholding then round(base*0.02)::bigint else 0 end;
 net:=base+vat-wh;
 if net<=0 then raise exception 'Invalid amount'; end if;
 for pm in select * from jsonb_to_recordset(p_payments) as x(method text, amount_cents bigint, reference text) loop
  if pm.amount_cents<=0 or pm.method is null or pm.method not in ('Cash','Credit','CBE-1','CBE-2','CBE-BA','BOA','Awash') then raise exception 'Invalid payment'; end if;
  if pm.method='Credit' then credit:=credit+pm.amount_cents; end if;
  paid:=paid+pm.amount_cents;
 end loop;
 if paid<>net then raise exception 'Payments do not match net sale'; end if;
 if credit>0 and cid is null then raise exception 'Credit needs registered customer'; end if;
 if credit>0 and customer_balance+credit>customer_limit then raise exception 'Customer credit limit exceeded'; end if;
 rid:=upper(p_shop)||'-'||substr(replace(p_request::text,'-',''),1,12);
 insert into public.sales(id,shop_id,customer_id,customer_name,pickup_mode,sale_date,subtotal_cents,vat_cents,withholding_cents,net_cents,created_by,request_key)
 values(rid,p_shop,cid,c_name,p_mode,p_sale_date,base,vat,wh,net,auth.uid(),p_request);
 for it in select * from jsonb_to_recordset(p_items) as x(product_id text, quantity_pieces bigint, units int, unit_price_cents bigint, unit_label text, description text) loop
  if p_mode='NOW' then
   update public.inventory set quantity_pieces=quantity_pieces-it.quantity_pieces where product_id=it.product_id and location_id=p_shop and quantity_pieces>=it.quantity_pieces;
   if not found then raise exception 'Insufficient stock for %',it.product_id; end if;
   insert into public.stock_movements(product_id,location_id,delta_pieces,reason,receipt_id,recorded_by)
   values(it.product_id,p_shop,-it.quantity_pieces,'Sale',rid,auth.uid());
  end if;
  insert into public.sale_items(sale_id,product_id,description,unit_label,units,quantity_pieces,unit_price_cents,loaded_pieces)
  values(rid,it.product_id,coalesce(it.description,it.product_id),coalesce(it.unit_label,'unit'),it.units,it.quantity_pieces,it.unit_price_cents,case when p_mode='NOW' then it.quantity_pieces else 0 end);
 end loop;
 if credit>0 then update public.customers set balance_cents=balance_cents+credit where id=cid; end if;
 for pm in select * from jsonb_to_recordset(p_payments) as x(method text, amount_cents bigint, reference text) loop
  insert into public.payments(sale_id,customer_id,method,account_id,amount_cents,reference,payment_date,recorded_by)
  values(rid,cid,pm.method,case when pm.method='Credit' then null when pm.method='Cash' then p_shop||'Sales' else pm.method end,pm.amount_cents,pm.reference,p_sale_date,auth.uid());
  if pm.method<>'Credit' then
   update public.accounts set balance_cents=balance_cents+pm.amount_cents where id=case when pm.method='Cash' then p_shop||'Sales' else pm.method end;
   insert into public.account_transactions(account_id,delta_cents,description,reference,transaction_date,recorded_by)
   values(case when pm.method='Cash' then p_shop||'Sales' else pm.method end,pm.amount_cents,'Sale '||rid||' ('||c_name||')',pm.reference,p_sale_date,auth.uid());
  end if;
 end loop;
 insert into public.audit_logs(actor,action) values(auth.uid(),'Sale '||rid);
 return rid;
end $function$
;

-- ===== original migration 20261210205927_pos_v8_correct_local_sale_timezone =====
CREATE OR REPLACE FUNCTION public.pos_complete_sale(p_request uuid, p_shop text, p_customer text, p_walk_name text, p_mode text, p_items jsonb, p_payments jsonb, p_vat boolean, p_withholding boolean, p_sale_date date)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare role_name text; assigned text; rid text; c_name text; base bigint:=0; vat bigint; wh bigint; net bigint; paid bigint:=0; credit bigint:=0; obj jsonb; it record; pm record; cid text; itemcount int; paymentcount int; customer_balance bigint; customer_limit bigint; cust_kind text;
begin
 role_name:=private.pos_role(); assigned:=private.pos_shop();
 if (role_name is null or role_name not in ('admin','employee')) or (role_name='employee' and assigned is distinct from p_shop) then raise exception 'Not authorized for shop'; end if;
 if p_shop not in ('s1','s2') or p_mode not in ('NOW','TR') or p_request is null or p_sale_date is null or p_sale_date > (now() AT TIME ZONE 'Africa/Addis_Ababa')::date + 1 then raise exception 'Invalid sale details'; end if;
 select s.id into rid from public.sales s where request_key=p_request;
 if found then return rid; end if;
 if jsonb_typeof(p_items)<>'array' or jsonb_typeof(p_payments)<>'array' then raise exception 'Items and payments must be arrays'; end if;
 itemcount:=jsonb_array_length(p_items); paymentcount:=jsonb_array_length(p_payments);
 if itemcount<1 or itemcount>100 or paymentcount<1 or paymentcount>10 then raise exception 'Invalid item/payment count'; end if;
 cid:=nullif(p_customer,'');
 if cid is not null then
  select name, balance_cents, credit_limit_cents, customer_type into c_name,customer_balance,customer_limit,cust_kind from public.customers where id=cid for update;
  if not found then raise exception 'Customer not found'; end if;
 else
  if p_mode<>'NOW' then raise exception 'Walk-in must collect now'; end if;
  c_name:=coalesce(nullif(trim(p_walk_name),''),'Walk-in');
 end if;
 for it in select * from jsonb_to_recordset(p_items) as x(product_id text, quantity_pieces bigint, units int, unit_price_cents bigint, unit_label text, description text) loop
  if it.product_id is null or not exists(select 1 from public.products where id=it.product_id) or it.quantity_pieces<=0 or it.units<=0 or it.unit_price_cents<=0 then raise exception 'Invalid item'; end if;
  if it.unit_price_cents>1000000000000 or it.units>100000 then raise exception 'Invalid price or quantity'; end if;
  base:=base+(it.units::bigint*it.unit_price_cents);
 end loop;
 vat:=case when p_vat then round(base*0.15)::bigint else 0 end;
 wh:=case when p_withholding then round(base*0.02)::bigint else 0 end;
 net:=base+vat-wh;
 if net<=0 then raise exception 'Invalid amount'; end if;
 for pm in select * from jsonb_to_recordset(p_payments) as x(method text, amount_cents bigint, reference text) loop
  if pm.amount_cents<=0 or pm.method is null or pm.method not in ('Cash','Credit','CBE-1','CBE-2','CBE-BA','BOA','Awash') then raise exception 'Invalid payment'; end if;
  if pm.method='Credit' then credit:=credit+pm.amount_cents; end if;
  paid:=paid+pm.amount_cents;
 end loop;
 if paid<>net then raise exception 'Payments do not match net sale'; end if;
 if credit>0 and cid is null then raise exception 'Credit needs registered customer'; end if;
 if credit>0 and customer_balance+credit>customer_limit then raise exception 'Customer credit limit exceeded'; end if;
 rid:=upper(p_shop)||'-'||substr(replace(p_request::text,'-',''),1,12);
 insert into public.sales(id,shop_id,customer_id,customer_name,pickup_mode,sale_date,subtotal_cents,vat_cents,withholding_cents,net_cents,created_by,request_key)
 values(rid,p_shop,cid,c_name,p_mode,p_sale_date,base,vat,wh,net,auth.uid(),p_request);
 for it in select * from jsonb_to_recordset(p_items) as x(product_id text, quantity_pieces bigint, units int, unit_price_cents bigint, unit_label text, description text) loop
  if p_mode='NOW' then
   update public.inventory set quantity_pieces=quantity_pieces-it.quantity_pieces where product_id=it.product_id and location_id=p_shop and quantity_pieces>=it.quantity_pieces;
   if not found then raise exception 'Insufficient stock for %',it.product_id; end if;
   insert into public.stock_movements(product_id,location_id,delta_pieces,reason,receipt_id,recorded_by)
   values(it.product_id,p_shop,-it.quantity_pieces,'Sale',rid,auth.uid());
  end if;
  insert into public.sale_items(sale_id,product_id,description,unit_label,units,quantity_pieces,unit_price_cents,loaded_pieces)
  values(rid,it.product_id,coalesce(it.description,it.product_id),coalesce(it.unit_label,'unit'),it.units,it.quantity_pieces,it.unit_price_cents,case when p_mode='NOW' then it.quantity_pieces else 0 end);
 end loop;
 if credit>0 then update public.customers set balance_cents=balance_cents+credit where id=cid; end if;
 for pm in select * from jsonb_to_recordset(p_payments) as x(method text, amount_cents bigint, reference text) loop
  insert into public.payments(sale_id,customer_id,method,account_id,amount_cents,reference,payment_date,recorded_by)
  values(rid,cid,pm.method,case when pm.method='Credit' then null when pm.method='Cash' then p_shop||'Sales' else pm.method end,pm.amount_cents,pm.reference,p_sale_date,auth.uid());
  if pm.method<>'Credit' then
   update public.accounts set balance_cents=balance_cents+pm.amount_cents where id=case when pm.method='Cash' then p_shop||'Sales' else pm.method end;
   insert into public.account_transactions(account_id,delta_cents,description,reference,transaction_date,recorded_by)
   values(case when pm.method='Cash' then p_shop||'Sales' else pm.method end,pm.amount_cents,'Sale '||rid||' ('||c_name||')',pm.reference,p_sale_date,auth.uid());
  end if;
 end loop;
 insert into public.audit_logs(actor,action) values(auth.uid(),'Sale '||rid);
 return rid;
end $function$
;

-- ===== original migration 20261210210142_pos_v8_restore_shop_customer_repayments_and_admin_pin_change =====
create or replace function public.pos_customer_payment(p_customer text,p_account text,p_amount bigint,p_reference text)
returns uuid language plpgsql security definer set search_path='' as $$
declare x uuid; n bigint; customer_name text; role_name text; home_shop text;
begin
 role_name:=private.pos_role();home_shop:=private.pos_shop();
 if role_name is distinct from 'admin' and not (role_name='employee' and p_account=home_shop||'Sales') then raise exception 'Only Admin or an assigned shop cash account can receive repayment'; end if;
 if p_amount<=0 then raise exception 'Invalid payment'; end if;
 update public.customers set balance_cents=balance_cents-p_amount where id=p_customer and balance_cents>=p_amount returning balance_cents,name into n,customer_name;
 if not found then raise exception 'Payment exceeds customer outstanding balance'; end if;
 update public.accounts set balance_cents=balance_cents+p_amount where id=p_account;
 if not found then raise exception 'Unknown account'; end if;
 insert into public.payments(customer_id,method,account_id,amount_cents,reference,payment_date,recorded_by) values(p_customer,'Customer repayment',p_account,p_amount,p_reference,current_date,auth.uid()) returning id into x;
 insert into public.account_transactions(account_id,delta_cents,description,reference,recorded_by) values(p_account,p_amount,'Payment from '||customer_name,p_reference,auth.uid());
 insert into public.audit_logs(actor,action) values(auth.uid(),'Customer payment '||customer_name);
 return x;
end $$;
revoke all on function public.pos_customer_payment(text,text,bigint,text) from public,anon;
grant execute on function public.pos_customer_payment(text,text,bigint,text) to authenticated;

create or replace function public.pos_change_pin(p_target text,p_current_admin_pin text,p_new_pin text)
returns boolean language plpgsql security definer set search_path='' as $$
declare admin_auth private.pos_pin_credentials%rowtype; other private.pos_pin_credentials%rowtype; target_hash text; current_attempt integer;
begin
 if (select private.pos_role()) is distinct from 'admin' then raise exception 'Admin login required'; end if;
 if p_target not in ('admin','s1','s2') or p_current_admin_pin is null or p_new_pin is null then raise exception 'Invalid PIN change'; end if;
 if p_new_pin !~ '^[0-9]{4,12}$' or (p_target='admin' and length(p_new_pin)<6) then raise exception 'Admin PIN needs 6–12 digits; shop PIN needs 4–12 digits'; end if;
 select * into admin_auth from private.pos_pin_credentials where role='admin' for update;
 if admin_auth.locked_until>now() then raise exception 'Admin PIN temporarily locked'; end if;
 if admin_auth.pin_hash is null or admin_auth.pin_hash<>extensions.crypt(p_current_admin_pin,admin_auth.pin_hash) then
  current_attempt:=case when admin_auth.locked_until is not null and admin_auth.locked_until<=now() then 1 else admin_auth.failures+1 end;
  update private.pos_pin_credentials set failures=current_attempt,locked_until=case when current_attempt>=5 then now()+interval '5 minutes' else null end where role='admin';
  raise exception 'Incorrect current Admin PIN';
 end if;
 for other in select * from private.pos_pin_credentials where role<>p_target loop
  if other.pin_hash is not null and other.pin_hash=extensions.crypt(p_new_pin,other.pin_hash) then raise exception 'New PIN must differ from other roles'; end if;
 end loop;
 update private.pos_pin_credentials set pin_hash=extensions.crypt(p_new_pin,extensions.gen_salt('bf',12)), failures=0,locked_until=null where role=p_target;
 update private.pos_pin_credentials set failures=0,locked_until=null where role='admin';
 insert into public.audit_logs(actor,action) values(auth.uid(),'Changed PIN for role '||p_target);
 return true;
end $$;
revoke all on function public.pos_change_pin(text,text,text) from public,anon;
grant execute on function public.pos_change_pin(text,text,text) to authenticated;

-- ===== original migration 20261210210159_pos_v8_shop_own_customer_repayments_visible =====
drop policy if exists payments_read on public.payments;
create policy payments_read on public.payments for select to authenticated using (
 private.pos_role()='admin'
 or (private.pos_role()='employee' and
    (sale_id in (select id from public.sales where shop_id=private.pos_shop()) or account_id=private.pos_shop()||'Sales'))
);

-- ===== original migration 20261210210210_pos_v8_admin_pin_change_count_failed_attempts =====
CREATE OR REPLACE FUNCTION public.pos_change_pin(p_target text, p_current_admin_pin text, p_new_pin text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare admin_auth private.pos_pin_credentials%rowtype; other private.pos_pin_credentials%rowtype; target_hash text; current_attempt integer;
begin
 if (select private.pos_role()) is distinct from 'admin' then raise exception 'Admin login required'; end if;
 if p_target not in ('admin','s1','s2') or p_current_admin_pin is null or p_new_pin is null then raise exception 'Invalid PIN change'; end if;
 if p_new_pin !~ '^[0-9]{4,12}$' or (p_target='admin' and length(p_new_pin)<6) then raise exception 'Admin PIN needs 6–12 digits; shop PIN needs 4–12 digits'; end if;
 select * into admin_auth from private.pos_pin_credentials where role='admin' for update;
 if admin_auth.locked_until>now() then raise exception 'Admin PIN temporarily locked'; end if;
 if admin_auth.pin_hash is null or admin_auth.pin_hash<>extensions.crypt(p_current_admin_pin,admin_auth.pin_hash) then
  current_attempt:=case when admin_auth.locked_until is not null and admin_auth.locked_until<=now() then 1 else admin_auth.failures+1 end;
  update private.pos_pin_credentials set failures=current_attempt,locked_until=case when current_attempt>=5 then now()+interval '5 minutes' else null end where role='admin';
  return false;
 end if;
 for other in select * from private.pos_pin_credentials where role<>p_target loop
  if other.pin_hash is not null and other.pin_hash=extensions.crypt(p_new_pin,other.pin_hash) then raise exception 'New PIN must differ from other roles'; end if;
 end loop;
 update private.pos_pin_credentials set pin_hash=extensions.crypt(p_new_pin,extensions.gen_salt('bf',12)), failures=0,locked_until=null where role=p_target;
 update private.pos_pin_credentials set failures=0,locked_until=null where role='admin';
 insert into public.audit_logs(actor,action) values(auth.uid(),'Changed PIN for role '||p_target);
 return true;
end $function$
;

-- ===== original migration 20261220142954_gp_pos_daily_cash_closing_20261220 =====
create table if not exists public.daily_closes (id uuid primary key default gen_random_uuid(),shop_id text not null references public.locations(id),business_date date not null,expected_cash_cents bigint not null,counted_cash_cents bigint not null check(counted_cash_cents>=0),variance_cents bigint generated always as (counted_cash_cents-expected_cash_cents) stored,discrepancy_reason text not null default '',closed_by uuid not null references auth.users(id),closed_at timestamptz not null default now(),unique(shop_id,business_date));
alter table public.daily_closes enable row level security;
revoke all on public.daily_closes from public,anon,authenticated;
grant select on public.daily_closes to authenticated;
drop policy if exists daily_closes_read on public.daily_closes;
create policy daily_closes_read on public.daily_closes for select to authenticated using(private.pos_role()='admin' or (private.pos_role()='employee' and shop_id=private.pos_shop()));
create or replace function public.pos_close_day(p_shop text,p_date date,p_counted_cash_cents bigint,p_reason text) returns uuid language plpgsql security definer set search_path='' as $$
declare r text; sh text; expected bigint; close_id uuid;
begin
 r:=private.pos_role();sh:=private.pos_shop();
 if auth.uid() is null or r not in ('admin','employee') or (r='employee' and sh is distinct from p_shop) then raise exception 'Not authorized to close this shop';end if;
 if p_shop not in ('s1','s2') or p_date is distinct from (now() at time zone 'Africa/Addis_Ababa')::date then raise exception 'Daily close must use the current Ethiopia business date';end if;
 if p_counted_cash_cents is null or p_counted_cash_cents<0 then raise exception 'Enter a valid counted cash amount';end if;
 select balance_cents into expected from public.accounts where id=p_shop||'Sales' for update;
 if expected is null then raise exception 'Shop cash account not found';end if;
 if p_counted_cash_cents<>expected and length(trim(coalesce(p_reason,'')))<5 then raise exception 'Explain any cash difference (minimum five characters)';end if;
 insert into public.daily_closes(shop_id,business_date,expected_cash_cents,counted_cash_cents,discrepancy_reason,closed_by) values(p_shop,p_date,expected,p_counted_cash_cents,trim(coalesce(p_reason,''))) returning id into close_id;
 insert into public.audit_logs(actor,action) values(auth.uid(),'Daily close '||p_shop||' '||p_date::text||' expected '||expected::text||' counted '||p_counted_cash_cents::text);
 return close_id;
end $$;
revoke all on function public.pos_close_day(text,date,bigint,text) from public,anon;
grant execute on function public.pos_close_day(text,date,bigint,text) to authenticated;

-- ===== original migration 20261220143006_fix_gp_pos_cash_close_actor_20261220 =====
create or replace function public.pos_close_day(p_shop text,p_date date,p_counted_cash_cents bigint,p_reason text) returns uuid language plpgsql security definer set search_path='' as $$
declare r text; sh text; expected bigint; close_id uuid;
begin
 r:=private.pos_role();sh:=private.pos_shop();
 if auth.uid() is null or r not in ('admin','employee') or (r='employee' and sh is distinct from p_shop) then raise exception 'Not authorized to close this shop';end if;
 if p_shop not in ('s1','s2') or p_date is distinct from (now() at time zone 'Africa/Addis_Ababa')::date then raise exception 'Daily close must use the current Ethiopia business date';end if;
 if p_counted_cash_cents is null or p_counted_cash_cents<0 then raise exception 'Enter a valid counted cash amount';end if;
 select balance_cents into expected from public.accounts where id=p_shop||'Sales' for update;
 if expected is null then raise exception 'Shop cash account not found';end if;
 if p_counted_cash_cents<>expected and length(trim(coalesce(p_reason,'')))<5 then raise exception 'Explain any cash difference (minimum five characters)';end if;
 insert into public.daily_closes(shop_id,business_date,expected_cash_cents,counted_cash_cents,discrepancy_reason,closed_by) values(p_shop,p_date,expected,p_counted_cash_cents,trim(coalesce(p_reason,'')),auth.uid()) returning id into close_id;
 insert into public.audit_logs(actor,action) values(auth.uid(),'Daily close '||p_shop||' '||p_date::text||' expected '||expected::text||' counted '||p_counted_cash_cents::text);
 return close_id;
end $$;

-- ===== original migration 20261220143217_gp_pos_void_reason_audit_20261220 =====
CREATE OR REPLACE FUNCTION public.pos_void_sale_reason(p_sale text, p_reason text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s public.sales%rowtype; pm record; it record; posted bigint;
begin
 if (select private.pos_role()) is distinct from 'admin' then raise exception 'Admin required'; end if;
 if length(trim(coalesce(p_reason,'')))<5 then raise exception 'Void reason must have at least five characters'; end if;
 select * into s from public.sales where id=p_sale for update;
 if not found or s.voided then raise exception 'Receipt missing or already voided'; end if;
 if exists(select 1 from public.tranche_dispatches where sale_id=p_sale) then raise exception 'Receipt has dispatch history: void unavailable'; end if;
 for it in select * from public.sale_items where sale_id=p_sale loop
  if s.pickup_mode='NOW' then
   insert into public.inventory(product_id,location_id,quantity_pieces) values(it.product_id,s.shop_id,it.quantity_pieces)
   on conflict(product_id,location_id) do update set quantity_pieces=public.inventory.quantity_pieces+excluded.quantity_pieces;
   insert into public.stock_movements(product_id,location_id,delta_pieces,reason,receipt_id,recorded_by) values(it.product_id,s.shop_id,it.quantity_pieces,'Void sale',s.id,auth.uid());
  end if;
 end loop;
 for pm in select * from public.payments where sale_id=p_sale loop
  if pm.method='Credit' then
   update public.customers set balance_cents=balance_cents-pm.amount_cents where id=s.customer_id and balance_cents>=pm.amount_cents;
   if not found then raise exception 'Credit balance changed; manual reconciliation required'; end if;
  else
   update public.accounts set balance_cents=balance_cents-pm.amount_cents where id=pm.account_id and balance_cents>=pm.amount_cents;
   if not found then raise exception 'Insufficient funds to reverse sale; reconcile account first'; end if;
   insert into public.account_transactions(account_id,delta_cents,description,reference,transaction_date,recorded_by)
    values(pm.account_id,-pm.amount_cents,'VOID '||s.id,pm.reference,current_date,auth.uid());
  end if;
 end loop;
 update public.sales set voided=true where id=p_sale;
 insert into public.audit_logs(actor,action) values(auth.uid(),'VOID sale '||p_sale||' — reason: '||trim(p_reason));
 return true;
end $function$
;
revoke all on function public.pos_void_sale(text) from public,anon,authenticated;
revoke all on function public.pos_void_sale_reason(text,text) from public,anon;
grant execute on function public.pos_void_sale_reason(text,text) to authenticated;

-- ===== original migration 20261220152029_gp_pos_invoice_numbers_and_dispatch_proof_20261220 =====
alter table public.tranche_dispatches add column if not exists proof_path text;
alter table public.tranche_dispatches add column if not exists driver_name text;
alter table public.tranche_dispatches add column if not exists vehicle_plate text;
alter table public.sales add column if not exists invoice_no text;
create unique index if not exists sales_invoice_no_unique on public.sales(invoice_no) where invoice_no is not null;
create table if not exists public.invoice_sequences(shop_id text not null, invoice_year integer not null, next_num bigint not null, primary key(shop_id,invoice_year));
revoke all on public.invoice_sequences from public,anon,authenticated;
alter table public.invoice_sequences enable row level security;
create or replace function private.pos_issue_invoice() returns trigger language plpgsql security definer set search_path='' as $$
declare seq bigint; yr int;
begin
 if new.invoice_no is not null then raise exception 'Invoice number is generated automatically';end if;
 if new.shop_id not in ('s1','s2') then raise exception 'Unknown shop';end if;
 yr:=extract(year from new.sale_date)::int;
 insert into public.invoice_sequences(shop_id,invoice_year,next_num) values(new.shop_id,yr,1)
 on conflict(shop_id,invoice_year) do update set next_num=public.invoice_sequences.next_num+1
 returning next_num into seq;
 new.invoice_no:='GP-'||upper(new.shop_id)||'-'||yr::text||'-'||lpad(seq::text,6,'0');
 return new;
end $$;
drop trigger if exists trg_pos_issue_invoice on public.sales;
create trigger trg_pos_issue_invoice before insert on public.sales for each row execute function private.pos_issue_invoice();
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('gp-dispatch-proof','gp-dispatch-proof',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=5242880,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists gp_proof_upload on storage.objects;
create policy gp_proof_upload on storage.objects for insert to authenticated
with check(bucket_id='gp-dispatch-proof' and (storage.foldername(name))[1]=auth.uid()::text and private.pos_role() in ('admin','employee'));
drop policy if exists gp_proof_read on storage.objects;
create policy gp_proof_read on storage.objects for select to authenticated
using(bucket_id='gp-dispatch-proof' and (
 ((storage.foldername(name))[1]=auth.uid()::text and private.pos_role() in ('admin','employee'))
 or private.pos_role()='admin'
 or (private.pos_role()='employee' and exists(select 1 from public.tranche_dispatches d where d.proof_path=name and d.shop_id=private.pos_shop()))
));
drop policy if exists gp_proof_delete_orphan on storage.objects;
create policy gp_proof_delete_orphan on storage.objects for delete to authenticated
using(bucket_id='gp-dispatch-proof' and (storage.foldername(name))[1]=auth.uid()::text
 and not exists(select 1 from public.tranche_dispatches d where d.proof_path=name));

-- ===== original migration 20261220152045_gp_pos_verified_dispatch_required_image_and_fields_20261220 =====
CREATE OR REPLACE FUNCTION public.pos_dispatch_verified(p_sale text, p_location text, p_employee text, p_items jsonb, p_waybill text, p_driver text, p_plate text, p_proof_path text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.sales%rowtype; x record; d uuid; remaining bigint; n bigint;
begin
 select * into r from public.sales where id=p_sale for update;
 if not found or r.voided or r.pickup_mode<>'TR' then raise exception 'Invalid tranche sale'; end if;
 if ((select private.pos_role()) is null or (select private.pos_role()) not in ('admin','employee')) or ((select private.pos_role())='employee' and (select private.pos_shop())<>r.shop_id) then raise exception 'Unauthorized'; end if;
 if length(trim(coalesce(p_employee,'')))<2 or length(trim(coalesce(p_waybill,'')))<2 or length(trim(coalesce(p_driver,'')))<2 or length(trim(coalesce(p_plate,'')))<2 or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)<1 then raise exception 'Employee, driver, plate, waybill and quantities are all required'; end if;
 if p_proof_path is null or split_part(p_proof_path,'/',1)<>auth.uid()::text or not exists(select 1 from storage.objects so where so.bucket_id='gp-dispatch-proof' and so.name=p_proof_path and so.owner_id=auth.uid()::text) then raise exception 'A dispatch proof image uploaded by the current user is required';end if;
 if not exists(select 1 from public.locations where id=p_location) then raise exception 'Unknown location'; end if;
 insert into public.tranche_dispatches(sale_id,shop_id,from_location,employee_name,waybill,driver_name,vehicle_plate,proof_path,recorded_by) values(p_sale,r.shop_id,p_location,trim(p_employee),trim(p_waybill),trim(p_driver),trim(p_plate),p_proof_path,auth.uid()) returning id into d;
 for x in select * from jsonb_to_recordset(p_items) as j(sale_item_id uuid,quantity_pieces bigint) loop
  if x.quantity_pieces<=0 then raise exception 'Invalid dispatch quantity'; end if;
  update public.sale_items set loaded_pieces=loaded_pieces+x.quantity_pieces where id=x.sale_item_id and sale_id=p_sale and loaded_pieces+x.quantity_pieces<=quantity_pieces returning quantity_pieces-loaded_pieces into remaining;
  if not found then raise exception 'Exceeded remaining tranche'; end if;
  update public.inventory i set quantity_pieces=quantity_pieces-x.quantity_pieces where i.product_id=(select si.product_id from public.sale_items si where si.id=x.sale_item_id) and i.location_id=p_location and quantity_pieces>=x.quantity_pieces;
  if not found then raise exception 'Insufficient stock for dispatch'; end if;
  insert into public.tranche_dispatch_items(dispatch_id,sale_item_id,quantity_pieces) values(d,x.sale_item_id,x.quantity_pieces);
  insert into public.stock_movements(product_id,location_id,delta_pieces,reason,receipt_id,recorded_by) values((select product_id from public.sale_items where id=x.sale_item_id),p_location,-x.quantity_pieces,'Tranche dispatch',p_sale,auth.uid());
 end loop;
 insert into public.audit_logs(actor,action) values(auth.uid(),'Tranche dispatch '||p_sale||' by '||trim(p_employee));
 return d;
end $function$
;
revoke all on function public.pos_dispatch(text,text,text,jsonb,text) from public,anon,authenticated;
revoke all on function public.pos_dispatch_verified(text,text,text,jsonb,text,text,text,text) from public,anon;
grant execute on function public.pos_dispatch_verified(text,text,text,jsonb,text,text,text,text) to authenticated;

-- ===== original migration 20261220152106_gp_pos_employee_cross_location_stock_read_20261220 =====
drop policy if exists inventory_read on public.inventory;
create policy inventory_read on public.inventory for select to authenticated using (private.pos_role() in ('admin','employee'));

-- ===== original migration 20261220152444_gp_pos_unique_dispatch_photo_proof_20261220 =====
create unique index if not exists tranche_dispatch_unique_proof on public.tranche_dispatches(proof_path) where proof_path is not null;

-- ===== original migration 20261222203549_gp_pos_v819_customer_receipts_and_allocations_20261223 =====
create table if not exists public.customer_receipts(
 id uuid primary key default gen_random_uuid(),
 request_key uuid not null unique,
 customer_id text not null references public.customers(id),
 account_id text not null references public.accounts(id),
 received_cents bigint not null check(received_cents>0),
 unapplied_cents bigint not null check(unapplied_cents>=0 and unapplied_cents<=received_cents),
 reference text not null default '',
 receipt_date date not null,
 recorded_by uuid not null references auth.users(id),
 created_at timestamptz not null default now()
);
create table if not exists public.receipt_allocations(
 id uuid primary key default gen_random_uuid(),
 receipt_id uuid not null references public.customer_receipts(id),
 sale_id text not null references public.sales(id),
 amount_cents bigint not null check(amount_cents>0),
 recorded_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 unique(receipt_id,sale_id)
);
alter table public.payments add column if not exists customer_receipt_id uuid references public.customer_receipts(id);
create index if not exists receipt_allocations_sale_idx on public.receipt_allocations(sale_id);
create index if not exists customer_receipts_customer_idx on public.customer_receipts(customer_id,receipt_date);
alter table public.customer_receipts enable row level security;
alter table public.receipt_allocations enable row level security;
revoke all on public.customer_receipts,public.receipt_allocations from public,anon,authenticated;
grant select on public.customer_receipts,public.receipt_allocations to authenticated;
drop policy if exists customer_receipts_read on public.customer_receipts;
create policy customer_receipts_read on public.customer_receipts for select to authenticated using(
 private.pos_role()='admin' or (private.pos_role()='employee' and exists(select 1 from public.accounts a where a.id=account_id and a.shop_id=private.pos_shop()))
);
drop policy if exists receipt_allocations_read on public.receipt_allocations;
create policy receipt_allocations_read on public.receipt_allocations for select to authenticated using(
 private.pos_role()='admin' or (private.pos_role()='employee' and exists(
 select 1 from public.customer_receipts cr join public.accounts a on a.id=cr.account_id where cr.id=receipt_id and a.shop_id=private.pos_shop()
 ))
);
create or replace function public.pos_allocate_customer_receipt(p_receipt uuid,p_allocations jsonb)
returns bigint language plpgsql security definer set search_path='' as $$
declare rec public.customer_receipts%rowtype; role_name text; home_shop text; entry jsonb; sale public.sales%rowtype; amount bigint; credit bigint; already bigint; applied bigint:=0; customer_balance bigint;
begin
 role_name:=private.pos_role();home_shop:=private.pos_shop();
 if auth.uid() is null or role_name is null or role_name not in ('admin','employee') then raise exception 'Not authorized';end if;
 select * into rec from public.customer_receipts where id=p_receipt for update;
 if not found then raise exception 'Receipt not found';end if;
 if role_name='employee' and rec.account_id<>home_shop||'Sales' then raise exception 'Receipt belongs to another shop';end if;
 if jsonb_typeof(p_allocations)<>'array' or jsonb_array_length(p_allocations)<1 or jsonb_array_length(p_allocations)>40 then raise exception 'Provide 1–40 allocations';end if;
 select balance_cents into customer_balance from public.customers where id=rec.customer_id for update;
 if not found then raise exception 'Customer missing';end if;
 for entry in select value from jsonb_array_elements(p_allocations) t(value) loop
  if not (entry ? 'sale_id') or not (entry ? 'amount_cents') or (entry->>'amount_cents') !~ '^[0-9]+$' then raise exception 'Invalid allocation entry';end if;
  amount:=(entry->>'amount_cents')::bigint;
  if amount<=0 then raise exception 'Allocation amount must be positive';end if;
  select * into sale from public.sales where id=entry->>'sale_id' for update;
  if not found or sale.voided or sale.customer_id is distinct from rec.customer_id then raise exception 'Sale not eligible for this customer';end if;
  select coalesce(sum(amount_cents),0) into credit from public.payments where sale_id=sale.id and method='Credit';
  select coalesce(sum(amount_cents),0) into already from public.receipt_allocations where sale_id=sale.id;
  if amount>credit-already then raise exception 'Allocation exceeds invoice credit for %',coalesce(sale.invoice_no,sale.id);end if;
  if exists(select 1 from public.receipt_allocations where receipt_id=rec.id and sale_id=sale.id) then raise exception 'This receipt already allocated to this invoice';end if;
  applied:=applied+amount;
  if applied>rec.unapplied_cents or applied>customer_balance then raise exception 'Allocation exceeds available receipt or customer balance';end if;
  insert into public.receipt_allocations(receipt_id,sale_id,amount_cents,recorded_by) values(rec.id,sale.id,amount,auth.uid());
 end loop;
 update public.customer_receipts set unapplied_cents=unapplied_cents-applied where id=rec.id;
 update public.customers set balance_cents=balance_cents-applied where id=rec.customer_id;
 insert into public.audit_logs(actor,action,metadata) values(auth.uid(),'Customer receipt allocations',jsonb_build_object('receipt_id',rec.id,'applied_cents',applied));
 return applied;
end $$;
create or replace function public.pos_record_customer_receipt(p_request uuid,p_customer text,p_account text,p_amount bigint,p_date date,p_reference text,p_allocations jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare role_name text;home_shop text; receipt_id uuid; customer_name text; account_kind text; account_shop text;
begin
 role_name:=private.pos_role();home_shop:=private.pos_shop();
 if auth.uid() is null or role_name is null or role_name not in ('admin','employee') then raise exception 'Not authorized';end if;
 if p_request is null or p_customer is null or p_amount is null or p_amount<=0 or p_amount>100000000000000 or p_date is null then raise exception 'Invalid customer receipt';end if;
 if p_date>(now() at time zone 'Africa/Addis_Ababa')::date then raise exception 'Receipt date is in the future';end if;
 select id into receipt_id from public.customer_receipts where request_key=p_request;
 if found then return receipt_id;end if;
 select name into customer_name from public.customers where id=p_customer for update;
 if not found then raise exception 'Customer not found';end if;
 select kind,shop_id into account_kind,account_shop from public.accounts where id=p_account for update;
 if not found or account_kind not in ('bank','sales_cash') then raise exception 'Invalid receiving account';end if;
 if role_name='employee' and (account_kind<>'sales_cash' or account_shop is distinct from home_shop) then raise exception 'Shop user may use only assigned cash account';end if;
 insert into public.customer_receipts(request_key,customer_id,account_id,received_cents,unapplied_cents,reference,receipt_date,recorded_by)
 values(p_request,p_customer,p_account,p_amount,p_amount,left(trim(coalesce(p_reference,'')),200),p_date,auth.uid()) returning id into receipt_id;
 -- ONE incoming collection record; invoice allocations never create additional payments.
 insert into public.payments(customer_id,method,account_id,amount_cents,reference,payment_date,recorded_by,customer_receipt_id)
 values(p_customer,'Customer receipt',p_account,p_amount,left(trim(coalesce(p_reference,'')),200),p_date,auth.uid(),receipt_id);
 update public.accounts set balance_cents=balance_cents+p_amount where id=p_account;
 insert into public.account_transactions(account_id,delta_cents,description,reference,transaction_date,recorded_by)
 values(p_account,p_amount,'Customer receipt from '||customer_name,left(trim(coalesce(p_reference,'')),200),p_date,auth.uid());
 if p_allocations is not null and jsonb_typeof(p_allocations)='array' and jsonb_array_length(p_allocations)>0 then
  perform public.pos_allocate_customer_receipt(receipt_id,p_allocations);
 end if;
 insert into public.audit_logs(actor,action,metadata) values(auth.uid(),'New customer receipt',jsonb_build_object('receipt_id',receipt_id,'amount_cents',p_amount));
 return receipt_id;
end $$;
revoke all on function public.pos_allocate_customer_receipt(uuid,jsonb),public.pos_record_customer_receipt(uuid,text,text,bigint,date,text,jsonb) from public,anon;
grant execute on function public.pos_allocate_customer_receipt(uuid,jsonb),public.pos_record_customer_receipt(uuid,text,text,bigint,date,text,jsonb) to authenticated;

-- ===== original migration 20261222204005_gp_pos_retire_legacy_unallocated_repayment_rpc_v819 =====
revoke execute on function public.pos_customer_payment(text,text,bigint,text) from public,anon,authenticated;

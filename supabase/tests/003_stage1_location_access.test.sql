-- Stage 1 migration 01 tests on isolated PostgreSQL 17 only.
-- P1 shop isolation, P3 viewer denial, partial P7 on new helper.
-- Full P7 on historical RPCs is reserved for migration 04.
BEGIN;
SELECT plan(19);
SELECT has_table('public','user_locations','Stage 1 has user location assignments');
SELECT has_column('public','profiles','home_location','Stage 1 profile home location');
SELECT has_function('private','pos_can_post',ARRAY['text'],'Explicit location authorization helper');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.user_locations'::regclass), 'user_locations RLS enabled');
SELECT ok(NOT has_table_privilege('anon','public.user_locations','SELECT'), 'anon cannot read employee assignments');
SELECT ok(NOT has_table_privilege('authenticated','public.user_locations','INSERT'), 'staff cannot assign their own location');
SELECT ok(NOT has_function_privilege('anon','private.pos_can_post(text)','EXECUTE'), 'P7 partial: anon cannot execute new helper');
INSERT INTO auth.users(id,email,aud,role) VALUES ('10000000-0000-4000-8000-000000000001','stage1-1@example.test','authenticated','authenticated'),('10000000-0000-4000-8000-000000000002','stage1-2@example.test','authenticated','authenticated'),('10000000-0000-4000-8000-000000000003','stage1-3@example.test','authenticated','authenticated'),('10000000-0000-4000-8000-000000000004','stage1-4@example.test','authenticated','authenticated'),('10000000-0000-4000-8000-000000000005','stage1-5@example.test','authenticated','authenticated');
INSERT INTO public.profiles(user_id,display_name,role,shop_id,home_location,active) VALUES
('10000000-0000-4000-8000-000000000001','Synthetic Shop','shop_staff',NULL,'s1',true),
('10000000-0000-4000-8000-000000000002','Synthetic Viewer','viewer',NULL,NULL,true),
('10000000-0000-4000-8000-000000000003','Synthetic Warehouse','warehouse_staff',NULL,'w1',true),
('10000000-0000-4000-8000-000000000004','Synthetic Admin','admin',NULL,NULL,true),
('10000000-0000-4000-8000-000000000005','Synthetic Legacy','employee','s1','s1',true);
INSERT INTO public.user_locations(user_id,location_id,can_post) VALUES
('10000000-0000-4000-8000-000000000001','s1',true),
('10000000-0000-4000-8000-000000000001','s2',false),
('10000000-0000-4000-8000-000000000003','w1',true);
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
SELECT ok(private.pos_can_post('s1'), 'P1 own shop allowed');
SELECT ok(NOT private.pos_can_post('s2'), 'P1 other shop denied despite false assignment');
SELECT ok(NOT private.pos_can_post('w1'), 'P1 warehouse denied');
SELECT is((SELECT count(*)::int FROM public.user_locations),2,'RLS only own assignments');
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
SET LOCAL ROLE authenticated;
SELECT ok(NOT private.pos_can_post('s1'), 'P3 viewer shop denied');
SELECT ok(NOT private.pos_can_post('w1'), 'P3 viewer warehouse denied');
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
SET LOCAL ROLE authenticated;
SELECT ok(private.pos_can_post('w1'), 'Warehouse own location allowed');
SELECT ok(NOT private.pos_can_post('s1'), 'Warehouse shop posting denied');
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
SET LOCAL ROLE authenticated;
SELECT ok(private.pos_can_post('s2'), 'Admin posting allowed at existing location');
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
SET LOCAL ROLE authenticated;
SELECT ok(private.pos_can_post('s1'), 'Legacy employee own shop compatible');
SELECT ok(NOT private.pos_can_post('s2'), 'Legacy employee cross shop denied');
RESET ROLE;
UPDATE public.profiles SET active=false WHERE user_id='10000000-0000-4000-8000-000000000001';
SELECT set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
SELECT ok(NOT private.pos_can_post('s1'), 'Inactive user denied');
RESET ROLE;
SELECT * FROM finish();
ROLLBACK;

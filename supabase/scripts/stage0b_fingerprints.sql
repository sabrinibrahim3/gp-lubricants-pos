-- GP POS Stage 0b — reproducible SOURCE capture queries (read-only).
-- Run only as SELECT against the existing source Supabase project, NEVER a write.
-- The JSON output fields are the basis of docs/stage0b-source-fingerprints.json
-- and docs/stage0b-secondary-fingerprints.json captured 2027-01-01.
-- pg_get_functiondef and pg_get_*def never execute the function.
-- No business row data, private PIN values, or credential values are queried.
--
-- SQL note: MD5 fingerprints in 001 use pg_get_functiondef directly; SHA256
-- in 002 uses encode(digest(pg_get_functiondef(...),'sha256'),'hex').
-- To run a fresh capture, retrieve output into a PRIVATE local review file,
-- then review before committing metadata. Source project is read-only.

-- PART A: migrations and operational catalog.
SELECT
 current_setting('server_version') AS server_version,
 (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name,
      'bytes',octet_length(array_to_string(statements,E'\n')),
      'sha256',encode(digest(array_to_string(statements,E'\n'),'sha256'),'hex'))
      ORDER BY version)
  FROM supabase_migrations.schema_migrations) AS migration_sources,
 (SELECT jsonb_agg(jsonb_build_object('schema',n.nspname,'name',p.proname,
      'identity_args',pg_get_function_identity_arguments(p.oid),
      'definition_sha256',encode(digest(pg_get_functiondef(p.oid),'sha256'),'hex'),
      'security_definer',p.prosecdef,
      'anon_execute',has_function_privilege('anon',p.oid,'EXECUTE'),
      'authenticated_execute',has_function_privilege('authenticated',p.oid,'EXECUTE'))
      ORDER BY n.nspname,p.proname,pg_get_function_identity_arguments(p.oid))
  FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname IN ('public','private') AND p.prokind='f') AS functions,
 (SELECT jsonb_agg(jsonb_build_object('schema',schemaname,'table',tablename,
      'name',policyname,'command',cmd,
      'definition_sha256',encode(digest(concat_ws('|',roles::text,cmd,qual,with_check),'sha256'),'hex'))
      ORDER BY schemaname,tablename,policyname)
  FROM pg_policies WHERE schemaname IN ('public','private')) AS policies,
 (SELECT jsonb_agg(jsonb_build_object('schema',n.nspname,'name',c.relname,
      'rls',c.relrowsecurity,
      'column_signature_sha256',encode(digest(
       (SELECT string_agg(format('%I %s notnull=%s default=%s',
         a.attname,format_type(a.atttypid,a.atttypmod),a.attnotnull,
         coalesce(pg_get_expr(d.adbin,d.adrelid),'')),';' ORDER BY a.attnum)
        FROM pg_attribute a
        LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum
        WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped),
      'sha256'),'hex'))
      ORDER BY n.nspname,c.relname)
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname IN ('public','private') AND c.relkind IN ('r','p')) AS tables;

-- PART B: indexes, constraints, triggers, table grants, storage proof, extensions.
SELECT
 (SELECT jsonb_agg(jsonb_build_object('schema',n.nspname,'table',t.relname,
      'name',i.relname,
      'definition_sha256',encode(digest(pg_get_indexdef(i.oid),'sha256'),'hex'))
      ORDER BY n.nspname,t.relname,i.relname)
  FROM pg_index ix JOIN pg_class i ON i.oid=ix.indexrelid
  JOIN pg_class t ON t.oid=ix.indrelid JOIN pg_namespace n ON n.oid=t.relnamespace
  WHERE n.nspname IN ('public','private')) AS indexes,
 (SELECT jsonb_agg(jsonb_build_object('schema',n.nspname,'table',c.relname,
      'name',co.conname,'type',co.contype,
      'definition_sha256',encode(digest(pg_get_constraintdef(co.oid),'sha256'),'hex'))
      ORDER BY n.nspname,c.relname,co.conname)
  FROM pg_constraint co JOIN pg_class c ON c.oid=co.conrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname IN ('public','private')) AS constraints,
 (SELECT jsonb_agg(jsonb_build_object('schema',n.nspname,'table',c.relname,
      'name',t.tgname,
      'definition_sha256',encode(digest(pg_get_triggerdef(t.oid),'sha256'),'hex'))
      ORDER BY n.nspname,c.relname,t.tgname)
  FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname IN ('public','private','auth','storage') AND NOT t.tgisinternal) AS triggers,
 (SELECT jsonb_agg(jsonb_build_object('schema',n.nspname,'table',c.relname,
      'anon_select',has_table_privilege('anon',c.oid,'SELECT'),
      'anon_insert',has_table_privilege('anon',c.oid,'INSERT'),
      'auth_select',has_table_privilege('authenticated',c.oid,'SELECT'),
      'auth_insert',has_table_privilege('authenticated',c.oid,'INSERT'),
      'auth_update',has_table_privilege('authenticated',c.oid,'UPDATE'),
      'auth_delete',has_table_privilege('authenticated',c.oid,'DELETE'))
      ORDER BY n.nspname,c.relname)
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname IN ('public','private') AND c.relkind IN ('r','p')) AS table_permissions,
 (SELECT jsonb_agg(jsonb_build_object('table',tablename,'name',policyname,'cmd',cmd,
      'definition_sha256',encode(digest(concat_ws('|',roles::text,cmd,qual,with_check),'sha256'),'hex'))
      ORDER BY tablename,policyname)
  FROM pg_policies WHERE schemaname='storage') AS storage_policies,
 (SELECT jsonb_agg(jsonb_build_object('name',extname,'version',extversion,
      'schema',n.nspname) ORDER BY extname)
  FROM pg_extension e JOIN pg_namespace n ON n.oid=e.extnamespace) AS extensions;

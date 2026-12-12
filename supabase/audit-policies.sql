-- READ-ONLY audit of what is really configured on the live database.
-- Run in Supabase → SQL Editor and paste the three results back. Changes nothing.

-- 1) RLS on/off for every table the app touches
select c.relname as table_name, c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by 1;

-- 2) every policy (public tables + storage)
select schemaname, tablename, policyname, roles, cmd, qual as using_expr, with_check
from pg_policies
where schemaname in ('public', 'storage')
order by schemaname, tablename, policyname;

-- 3) triggers + security-definer functions (role-escalation guard, is_admin/is_editor)
select event_object_table as table_name, trigger_name, action_timing, event_manipulation
from information_schema.triggers where trigger_schema = 'public' order by 1, 2;
select p.proname, p.prosecdef as security_definer
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' order by 1;

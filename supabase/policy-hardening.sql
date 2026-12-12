-- Policy hardening — APPLIED to the live DB on 2026-12-12 (run by the owner in SQL Editor).
-- Reads of profiles / student_progress / cases now need a signed-in user;
-- unpublished cases are visible to editors/admins only; scores bounded; case_analytics closed.

do $$
declare p record;
begin
  for p in
    select tablename, policyname from pg_policies
    where schemaname = 'public'
      and tablename in ('profiles', 'student_progress', 'cases')
      and cmd = 'SELECT'
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

create policy "profiles signed-in read" on public.profiles
  for select to authenticated using (true);

create policy "progress signed-in read" on public.student_progress
  for select to authenticated using (true);

create policy "cases signed-in read" on public.cases
  for select to authenticated using (published or public.is_editor());

alter table public.student_progress drop constraint if exists student_progress_score_range;
alter table public.student_progress add constraint student_progress_score_range
  check (score >= 0 and score <= 1000) not valid;

revoke all on public.case_analytics from anon, authenticated;

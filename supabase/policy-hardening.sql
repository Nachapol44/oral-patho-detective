-- Policy hardening (feedback after the Dec 2026 audit). NOT applied yet.
-- Run in Supabase → SQL Editor only after reviewing it. Safe to re-run.
-- Every player page already requires login, so reads move from "anyone on the
-- internet" to "signed-in users" without breaking the game.

-- A) profiles: names (student IDs) + avatars were readable without logging in
drop policy if exists "profiles public read" on public.profiles;
drop policy if exists "profiles signed-in read" on public.profiles;
create policy "profiles signed-in read" on public.profiles
  for select to authenticated using (true);

-- B) student_progress: scores were readable without logging in
drop policy if exists "progress read all" on public.student_progress;
drop policy if exists "progress signed-in read" on public.student_progress;
create policy "progress signed-in read" on public.student_progress
  for select to authenticated using (true);

-- C) cases: answers (correct_diagnosis, quiz answers, labels) were readable without
--    logging in, including unpublished cases. Now: signed-in only, and unpublished
--    cases only for editors/admins (the admin pages keep working).
drop policy if exists "cases public read" on public.cases;
drop policy if exists "public read cases" on public.cases;
drop policy if exists "cases signed-in read" on public.cases;
create policy "cases signed-in read" on public.cases
  for select to authenticated using (published or public.is_editor());

-- D) scores: a player can still write their own row from the browser (the game
--    scores on the client). Keep it within sane bounds.
alter table public.student_progress drop constraint if exists student_progress_score_range;
alter table public.student_progress add constraint student_progress_score_range
  check (score >= 0 and score <= 1000) not valid;   -- not valid: old rows aren't re-checked

-- E) case_analytics: unused by the game; its only writer (/api/analytics) was removed.
--    Lock it so nothing but the service role can write it.
alter table if exists public.case_analytics enable row level security;

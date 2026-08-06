-- ============================================================================
-- Oral Patho Detective — Admin backend (uses profiles.role)
-- Run ONCE in Supabase SQL Editor (top to bottom).
-- Adds a `role` column to profiles (default 'User'), an is_admin() helper, a
-- trigger that stops users from escalating their own role, and RLS so ONLY
-- admins can write cases / images / other users' roles. Reads stay public.
-- ============================================================================

-- 1) role + avatar columns on the existing profiles table --------------------
alter table public.profiles add column if not exists role text not null default 'User';
alter table public.profiles add column if not exists avatar text;

-- 2) admin check (SECURITY DEFINER → bypasses RLS, no recursion) --------------
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and lower(role) = 'admin'
  );
$$;
grant execute on function public.is_admin() to anon, authenticated;

-- editor OR admin → may build/edit cases & upload images (but not manage roles)
create or replace function public.is_editor()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and lower(role) in ('admin', 'editor')
  );
$$;
grant execute on function public.is_editor() to anon, authenticated;

-- 3) prevent non-admins from changing role (self-escalation guard) -----------
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
as $$
begin
  -- only restrict real signed-in end-users; privileged contexts (SQL editor /
  -- service role, where auth.uid() is null) and admins may set roles freely
  if auth.uid() is not null and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.role := 'User';            -- new accounts are always plain users
    else
      new.role := old.role;          -- users cannot change their own role
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_role on public.profiles;
create trigger trg_protect_profile_role
  before insert or update on public.profiles
  for each row execute function public.protect_profile_role();

-- 4) profiles RLS: public read, self-or-admin write --------------------------
alter table public.profiles enable row level security;

drop policy if exists "profiles public read" on public.profiles;
create policy "profiles public read" on public.profiles
  for select to anon, authenticated using (true);

drop policy if exists "profiles self insert" on public.profiles;
create policy "profiles self insert" on public.profiles
  for insert to authenticated with check (id = auth.uid() or public.is_admin());

drop policy if exists "profiles self or admin update" on public.profiles;
create policy "profiles self or admin update" on public.profiles
  for update to authenticated using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- 5) cases: public read, admin-only write ------------------------------------
-- histo_crossword : crossword puzzle that unlocks the histology slide (per case) — legacy
-- histo_match     : labeling game — drag terms onto boxes on the slide (replaces the crossword)
--                   shape: { enabled, boxes:[{x,y,answer}], distractors:[..] }
alter table public.cases add column if not exists histo_crossword jsonb;
alter table public.cases add column if not exists histo_match jsonb;
-- xray_desc : radiograph interpretation, revealed in the Evidence Log only AFTER the X-ray quiz
alter table public.cases add column if not exists xray_desc text;

alter table public.cases enable row level security;

drop policy if exists "cases public read" on public.cases;
create policy "cases public read" on public.cases
  for select to anon, authenticated using (true);

drop policy if exists "cases admin insert" on public.cases;
create policy "cases admin insert" on public.cases
  for insert to authenticated with check (public.is_editor());

drop policy if exists "cases admin update" on public.cases;
create policy "cases admin update" on public.cases
  for update to authenticated using (public.is_editor()) with check (public.is_editor());

drop policy if exists "cases admin delete" on public.cases;
create policy "cases admin delete" on public.cases
  for delete to authenticated using (public.is_editor());

-- 6) storage (bucket 'image'): public read, editor/admin write ---------------
drop policy if exists "image public read" on storage.objects;
create policy "image public read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'image');

drop policy if exists "image admin write" on storage.objects;
create policy "image admin write" on storage.objects
  for all to authenticated
  using (bucket_id = 'image' and public.is_editor())
  with check (bucket_id = 'image' and public.is_editor());

-- any signed-in user may upload/replace THEIR OWN profile picture at avatar/<uid>.png
drop policy if exists "avatar self write" on storage.objects;
create policy "avatar self write" on storage.objects
  for all to authenticated
  using (bucket_id = 'image' and name = 'avatar/' || auth.uid()::text || '.png')
  with check (bucket_id = 'image' and name = 'avatar/' || auth.uid()::text || '.png');

-- 6b) progress bookkeeping columns --------------------------------------------
-- suspicious  : anti-cheat flag (tab/app switch during the exam) — y/n
-- updated_at  : last write time (the app sets this on every save)
-- time        : seconds the player took to finish the case (for the leaderboard)
alter table public.student_progress add column if not exists suspicious boolean not null default false;
alter table public.student_progress add column if not exists updated_at timestamptz not null default now();
alter table public.student_progress add column if not exists "time" integer;

-- 6c) student_progress writes — let each player save THEIR OWN progress --------
alter table public.student_progress enable row level security;

drop policy if exists "progress read all" on public.student_progress;
create policy "progress read all" on public.student_progress
  for select to anon, authenticated using (true);

drop policy if exists "progress self insert" on public.student_progress;
create policy "progress self insert" on public.student_progress
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "progress self update" on public.student_progress;
create policy "progress self update" on public.student_progress
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- admins may delete any progress rows (used by the admin Statistics page to clear test data)
drop policy if exists "progress admin delete" on public.student_progress;
create policy "progress admin delete" on public.student_progress
  for delete to authenticated using (public.is_admin());

-- 6d) Trash — soft-delete recovery for cases & progress (admin only) ----------
create table if not exists public.trash (
  id uuid primary key default gen_random_uuid(),
  kind text not null,                 -- 'case' | 'progress'
  label text,                         -- human-readable description
  payload jsonb not null,             -- full snapshot used to restore
  deleted_by uuid,
  deleted_at timestamptz not null default now()
);
alter table public.trash enable row level security;
drop policy if exists "trash admin all" on public.trash;
create policy "trash admin all" on public.trash
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- admins may insert/update progress rows (needed to RESTORE trashed progress)
drop policy if exists "progress admin insert all" on public.student_progress;
create policy "progress admin insert all" on public.student_progress
  for insert to authenticated with check (public.is_admin());
drop policy if exists "progress admin update all" on public.student_progress;
create policy "progress admin update all" on public.student_progress
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- 6e) stage ordering & visibility --------------------------------------------
alter table public.cases add column if not exists sort_order int;
alter table public.cases add column if not exists published boolean not null default true;
update public.cases set sort_order = id where sort_order is null;

-- 6f) scoring config (one row, weights sum to 100) — admin-editable -----------
--   jigsaw 5 + xray-quiz 15 + crossword 15 + histo-quiz 15 + dx 30 + treatment 10 + time 10 = 100
create table if not exists public.game_config (
  id int primary key default 1,
  pts_jigsaw     int not null default 5,
  pts_xray_quiz  int not null default 15,
  pts_crossword  int not null default 15,
  pts_histo_quiz int not null default 15,
  pts_dx         int not null default 30,
  pts_treatment  int not null default 10,
  pts_time       int not null default 10,
  time_grace numeric not null default 0.5,  -- finish within this fraction of the timer → full time pts
  star_pct1 int not null default 40, star_pct2 int not null default 65, star_pct3 int not null default 85,
  updated_at timestamptz not null default now(),
  constraint game_config_singleton check (id = 1)
);
insert into public.game_config (id) values (1) on conflict (id) do nothing;
-- migrate older installs: ensure the per-activity columns exist, drop the unused ones
alter table public.game_config add column if not exists pts_jigsaw int not null default 5;
alter table public.game_config add column if not exists pts_xray_quiz int not null default 15;
alter table public.game_config add column if not exists pts_crossword int not null default 15;
alter table public.game_config add column if not exists pts_histo_quiz int not null default 15;
alter table public.game_config add column if not exists pts_dx int not null default 30;
alter table public.game_config add column if not exists pts_treatment int not null default 10;
alter table public.game_config add column if not exists pts_time int not null default 10;
alter table public.game_config add column if not exists time_grace numeric not null default 0.5;
alter table public.game_config add column if not exists star_pct1 int not null default 40;
alter table public.game_config add column if not exists star_pct2 int not null default 65;
alter table public.game_config add column if not exists star_pct3 int not null default 85;
alter table public.game_config drop column if exists dx_with_tx;
alter table public.game_config drop column if exists dx_no_tx;
alter table public.game_config drop column if exists tx_max;
alter table public.game_config drop column if exists time_with_tx;
alter table public.game_config drop column if exists time_no_tx;
alter table public.game_config drop column if exists star1;
alter table public.game_config drop column if exists star2;
alter table public.game_config drop column if exists star3;
-- normalize a row created by an earlier version (dx 40 / crossword 5) → 100-point model
update public.game_config set pts_dx = 30 where id = 1 and pts_dx = 40;
update public.game_config set pts_crossword = 15 where id = 1 and pts_crossword = 5;
alter table public.game_config enable row level security;
drop policy if exists "config read" on public.game_config;
create policy "config read" on public.game_config for select to anon, authenticated using (true);
drop policy if exists "config admin write" on public.game_config;
create policy "config admin write" on public.game_config for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 6g) admin audit log ---------------------------------------------------------
create table if not exists public.admin_audit (
  id uuid primary key default gen_random_uuid(),
  actor uuid, actor_name text,
  action text not null, target text, detail jsonb,
  at timestamptz not null default now()
);
alter table public.admin_audit enable row level security;
drop policy if exists "audit admin read" on public.admin_audit;
create policy "audit admin read" on public.admin_audit for select to authenticated using (public.is_admin());
drop policy if exists "audit admin insert" on public.admin_audit;
create policy "audit admin insert" on public.admin_audit for insert to authenticated with check (public.is_admin());

-- 7) make yourself the first admin (edit the email if needed) ----------------
update public.profiles set role = 'admin'
where id in (select id from auth.users where email = '6730130721@student.chula.ac.th');

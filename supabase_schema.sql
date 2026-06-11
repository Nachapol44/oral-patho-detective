-- รันใน Supabase SQL Editor เพื่อสร้างตาราง game_sessions

create table if not exists public.game_sessions (
  id            uuid primary key default gen_random_uuid(),
  final_diagnosis text not null,
  remaining_ip  int  not null default 0,
  ai_score      int  not null default 0,
  ai_feedback   text,
  created_at    timestamptz not null default now()
);

-- เปิด Row Level Security
alter table public.game_sessions enable row level security;

-- อนุญาตให้ anon key insert ได้ (เกมฝั่ง client บันทึกผ่าน anon key)
create policy "allow anonymous insert"
  on public.game_sessions
  for insert
  to anon
  with check (true);

-- (ทางเลือก) อนุญาตให้อ่านสำหรับทำ leaderboard
create policy "allow anonymous read"
  on public.game_sessions
  for select
  to anon
  using (true);

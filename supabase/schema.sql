-- ===========================================================================
-- Oral Patho Detective — Supabase schema
-- รันใน Supabase SQL Editor (โปรเจกต์ใหม่) จากบนลงล่าง
-- ===========================================================================

-- ── 1) Storage bucket สำหรับรูปการแพทย์ (อัปโหลดเองทั้งหมด) ─────────────────
insert into storage.buckets (id, name, public)
values ('medical-images', 'medical-images', true)
on conflict (id) do nothing;

-- อนุญาตให้อ่านรูปแบบ public
create policy "public read medical-images"
  on storage.objects for select
  to public
  using (bucket_id = 'medical-images');

-- ── 2) ตาราง cases ─────────────────────────────────────────────────────────
create table if not exists public.cases (
  id                      text primary key,
  title                   text not null,
  region                  text,
  difficulty              text,
  starting_ip             int  not null default 100,
  patient_code            text,
  patient_line1           text,
  chief_complaint         text,
  history                 jsonb not null default '[]',  -- ["...", "..."]
  diagnosis_options       jsonb not null default '[]',  -- [{"value":"","label":"..."}]
  correct_diagnosis       text,
  correct_diagnosis_label text,
  explanation             text,                          -- Teaching Point
  refs                    jsonb not null default '[]',   -- ["ref1","ref2"]
  created_at              timestamptz not null default now()
);

-- ── 3) ตาราง evidence (Clinical / Radiographic / Microscopic) ───────────────
create table if not exists public.evidence (
  id        uuid primary key default gen_random_uuid(),
  case_id   text not null references public.cases(id) on delete cascade,
  type      text not null check (type in ('clinical','radiographic','microscopic')),
  label     text,
  sublabel  text,
  cost      int  not null default 0,
  image_url text,            -- URL จาก Supabase Storage
  caption   text,
  finding   text,
  sort      int  default 0,
  unique (case_id, type)
);

-- ── 4) ตาราง microscopic_hotspots (พิกัด X,Y + ข้อความ feature) ─────────────
create table if not exists public.microscopic_hotspots (
  id      uuid primary key default gen_random_uuid(),
  case_id text not null references public.cases(id) on delete cascade,
  x       numeric not null,           -- 0-100 (% ของความกว้างภาพ)
  y       numeric not null,           -- 0-100 (% ของความสูงภาพ)
  radius  numeric not null default 12,-- รัศมีการตรวจจับ (% )
  feature text not null,              -- เช่น "Duct-like structures"
  sort    int default 0
);

-- ── 5) ตาราง supporting_evidence (ติ๊กในขั้น Verdict) ───────────────────────
create table if not exists public.supporting_evidence (
  case_id text not null references public.cases(id) on delete cascade,
  id      text not null,              -- e1, d1, ...
  text    text not null,
  correct boolean not null default false,
  sort    int default 0,
  primary key (case_id, id)
);

-- ── 6) RLS: อ่านได้แบบ public (เกมไม่ต้อง login) ────────────────────────────
alter table public.cases               enable row level security;
alter table public.evidence            enable row level security;
alter table public.microscopic_hotspots enable row level security;
alter table public.supporting_evidence  enable row level security;

create policy "public read cases"     on public.cases               for select to public using (true);
create policy "public read evidence"  on public.evidence            for select to public using (true);
create policy "public read hotspots"  on public.microscopic_hotspots for select to public using (true);
create policy "public read support"   on public.supporting_evidence  for select to public using (true);

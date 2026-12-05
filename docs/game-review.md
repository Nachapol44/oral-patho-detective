# รีวิวเกม Oral Patho Detective (สถานะ ณ 5 ธ.ค. 2026, branch `redesign-ui` + งานที่ยังไม่ commit)

รีวิวจากโค้ดจริง + ข้อมูลจริงใน Supabase (อ่านผ่าน anon key แบบเดียวกับที่ผู้เล่นทั่วไปเห็น) + เปิด `/dev/characters` และ `/login` ใน dev server (desktop และมือถือ 375px)
ไม่ได้ล็อกอินและไม่ได้แก้โค้ดใดๆ

> **สถานะหลัง triage (5 ธ.ค.)**
> - **แก้ในโค้ดแล้ว:** 1.1 (ลบ 5 route), 1.2 (คะแนนซ้ำ), 1.3 (leaderboard ไม่โชว์ชื่อเคส), 1.4.3 (คะแนนเต็ม/ดาวตามกิจกรรมจริง ใช้ทั้งหน้าผลและหน้า Select Case), 1.5 (Teaching Point + ช่องใน admin), 1.8 (Next Case + tutorial), 1.9 ส่วนโค้ด (โหลดพื้นหลังรูปเดียว), ⏳ → SVG, กรอบคำพูดผู้ป่วยบนมือถือ
> - **รอบ 2 (แก้แล้ว):** Quiz มีคำอธิบายต่อข้อ (`explain`) + ปุ่ม Next + สลับตัวเลือก, diagnosis รับชื่อพ้อง (`A | B`) และสะกดผิดเล็กน้อย (`lib/diagnosis.js`), admin กับ avatar ย่อรูปเป็น WebP ก่อนอัปโหลด (`lib/compressImage.js`), รูปเดิมแปลงแล้วใน `webp-upload/` (49.6 MB → 4.2 MB) รออัปโหลด
> - **ผู้ใช้ทำเอง:** SQL 1.7, ปิด publish เคส 2–7 (1.4.1), ตั้งค่า Auth 1.10, เขียน Teaching Point เคส 1
> - **ตัด / เลื่อนไปก่อน:** 1.6 เลือกทางเลือก C, แปลงรูปเป็น WebP (ต้องอัปโหลดผ่าน admin), หมวด "ควรปรับปรุง" ที่เหลือ, emoji ใน coach (กฎเดิมอนุญาตใน coach text)

**สัญลักษณ์ความยาก:** S = ไม่ถึงชั่วโมง · M = ครึ่งวัน · L = 1 วันขึ้นไป · ทุกข้อไม่มีค่าใช้จ่ายเพิ่ม เว้นแต่จะระบุไว้

---

## ข่าวดีก่อน

- **SQL ที่ค้างอยู่ (`histo_match`, `xray_desc`) รันไปแล้ว** ตาราง `cases` มีทั้งสองคอลัมน์แล้ว (เช็กผ่าน REST API) ไม่ต้องรันซ้ำ
- **หุ่น 2D ของเคส 1 ทำได้ดีมาก** ไฟล์ทั้งชุดเล็ก (~100 KB รวม webp ทุกชิ้น) ขยับด้วย CSS ล้วน ไม่กิน JS ทุกเฟรม รองรับ reduced motion และหน้าที่ใช้ 3D ไม่ได้ถูกดึงเข้า bundle ของเกม (โหลดแบบ dynamic เฉพาะใน dev lab)
- flow แบบเดินหน้าอย่างเดียว (ห้ามย้อนเข้าห้องที่ทำเสร็จแล้ว), tutorial ที่บังคับเล่นก่อน, ระบบ Quests และ Evidence Log ที่ซ่อนคำตอบจนกว่าจะทำ MCQ เสร็จ ออกแบบมาดี
- admin มี soft-delete (Trash), audit log, preview เคส, และตั้งน้ำหนักคะแนนได้ ถือว่าครบกว่าโปรเจกต์นักศึกษาทั่วไป

---

## 1. ต้องแก้ (Must fix)

### 1.1 API route เก่ายังเปิดสาธารณะ ใครก็เรียกได้ (ความปลอดภัย + ค่าใช้จ่าย)
- **ที่:** `app/api/save-progress`, `app/api/analytics`, `app/api/evaluate`, `app/api/test-gemini`, `app/api/images`
- **ปัญหา:** ไม่มีหน้าไหนของเกมใหม่ใช้ route พวกนี้แล้ว (มีแค่โค้ดเก่าที่ตายแล้วใน `components/steps/*` เรียก) แต่ถ้า deploy ขึ้น Vercel route จะยังเปิดอยู่
  - `save-progress` และ `analytics` ใช้ **service role key** และรับ `user_id` จาก body โดยไม่ตรวจว่าใครเรียก ใครก็เขียนคะแนนของใครก็ได้ ข้าม RLS ทั้งหมด
  - `evaluate` และ `test-gemini` จะเรียก Gemini ด้วย key ของคุณ (`.env.local` มี `GEMINI_API_KEY`) คนภายนอกเอาไปใช้เป็น LLM ฟรีได้ ถ้าใส่ key นี้บน Vercel **จะเสียเงินหรือเสียโควตา**
- **แก้:** ลบทั้ง 5 route และไม่ต้องใส่ `GEMINI_*` หรือ `OPENAI_*` บน Vercel · S

### 1.2 รีเฟรชหน้าแล้วได้คะแนนซ้ำ (บั๊กคะแนน)
- **ที่:** `app/play/[id]/room/[room]/page.js` (`award`, `xrayComplete`), `components/game/HistoMatchOverlay.jsx`, `app/play/[id]/diagnosis/page.js` (`submitDx`)
- **ปัญหา:** คะแนนถูก **บวกสะสม** ไว้ใน `sessionStorage` (`opd:<id>:points`) ทุกครั้งที่ทำกิจกรรมสำเร็จ แต่สถานะว่าทำเสร็จแล้วไม่ได้ถูกเช็กหลังรีเฟรช
  - รีเฟรชห้อง X-ray ระหว่าง quiz ห้องจะกลับไปที่การ์ด "Reassemble" ต่อจิ๊กซอว์ใหม่ได้อีก +5 และตอบ quiz ใหม่ได้คะแนนซ้ำ
  - รีเฟรชห้อง histo แล้วเกมจับคู่ป้ายจะรีเซ็ต (`setSolved({})` ตอนเปิด) ทำใหม่ได้คะแนนอีกรอบ
  - **ร้ายที่สุด:** รีเฟรชหน้า diagnosis หลังตอบถูก แล้วกด Submit ซ้ำได้ +30 ทุกครั้ง
  - ผลคือคะแนนรวมไม่ตรงกับตาราง breakdown ในหน้าผล (breakdown คำนวณจากความคืบหน้าจริง)
- **แก้ (แนะนำ):** เลิกบวกสะสม ให้คะแนนรวม = ผลรวมของ breakdown ซึ่งคำนวณจากสถานะของแต่ละกิจกรรมเสมอ (`jig`, `q:xray`, `match`, `q:histo`, `dx`, `q:treatment`) และให้แต่ละกิจกรรมเช็กว่าทำเสร็จแล้วตอนเปิด (เช่น `dx` เป็น `"1"` อยู่แล้ว ห้าม submit ซ้ำ, `match` ที่บันทึกไว้แล้วให้โหลดกลับมา) · M

### 1.3 ชื่อเคสคือคำตอบ (spoiler)
- **ที่:** ข้อมูล `cases.name` ทุกเคส, `app/leaderboard/page.js` (แสดง `caseName`), modal ranking ใน `app/play/[id]/diagnosis/page.js`
- **ปัญหา:** ชื่อเคสใน DB ตรงกับคำตอบเป๊ะ เช่น "Ossifying Fibroma" หรือ "MRONJ" ปุ่ม **Ranking** ใต้แต่ละด่านในหน้า Select Case พาไปที่ leaderboard ซึ่งแสดงชื่อนี้ **ก่อนเล่น** ผู้เล่นจึงเห็นคำตอบทันที
- **แก้:** เปลี่ยนชื่อเคสเป็นแบบไม่เฉลย เช่น "Case 1 · The Painless Jaw Swelling" (แก้ใน admin ได้ทันที ไม่ต้องแตะโค้ด) และเฉลยชื่อโรคเฉพาะในหน้าผล · S

### 1.4 เคสที่ publish อยู่ส่วนใหญ่ยังไม่ครบ
- **ที่:** ข้อมูลในตาราง `cases` (เช็กจริงแล้ว)

| เคส | ข้อมูลผู้ป่วย / ประวัติ | X-ray quiz | Histo quiz | Treatment | Labeling | Teaching point |
|---|---|---|---|---|---|---|
| 0 Tutorial | มี (คำตอบคือ "Tutorial") | 1 | 1 | 1 | 1 กล่อง | ไม่มี |
| 1 | ครบ | 4 | 3 | 1 | 2 กล่อง | ไม่มี |
| 2 | ครบ | 0 | 0 | 0 | ไม่มี | ไม่มี |
| 3 | **ไม่มี CC, ประวัติ, clinical** | 0 | 0 | 0 | ไม่มี | ไม่มี |
| 4–5 | ไม่มี CC และประวัติ | 0 | 0 | 0 | ไม่มี | ไม่มี |
| 6–7 | **แทบว่างทั้งเคส** | 0 | 0 | 0 | ไม่มี | ไม่มี |

- **ปัญหา:** ทั้ง 7 เคส `published = true` แต่เล่นได้จริงแค่เคส 1 เคส 2–7 จะต่อจิ๊กซอว์แล้วกลับห้องทันที ไม่มีอะไรให้เรียนรู้ และ **ได้คะแนนสูงสุดแค่ 45/100 (1 ดาว)** เพราะดาวคิดจากคะแนนเต็มของทุกกิจกรรม ไม่ใช่เฉพาะกิจกรรมที่เคสนั้นมี
- **แก้:**
  1. ปิด publish เคส 2–7 ไว้ก่อนจนกว่าเนื้อหาจะครบ (ทำใน admin ได้เลย) · S
  2. ให้ admin มีป้าย "พร้อมเล่น / ยังไม่ครบ" และไม่ยอมให้ publish ถ้ายังขาดส่วนสำคัญ · M
  3. คิดคะแนนเต็มและดาวจากกิจกรรมที่เคสนั้นมีจริง (`maxScore` ใน `lib/score.js` ควรรับข้อมูลเคสเข้ามาด้วย) · S

### 1.5 Teaching Point ไม่เคยแสดง
- **ที่:** `app/play/[id]/diagnosis/page.js` บรรทัด 92 และ 504, `app/admin/cases/[caseId]/page.jsx`
- **ปัญหา:** หน้าผลแสดง `data.description` เป็น TEACHING POINT แต่คำสั่ง select ไม่ได้ดึงคอลัมน์ `description` มา, admin ไม่มีช่องให้กรอก, และใน DB ก็ว่างทุกเคส ส่วนที่ให้ความรู้มากที่สุดของเกมจึงหายไปเลย
- **แก้:** เพิ่ม `description` ใน select, เพิ่มช่อง "Teaching point" ใน admin, แล้วเขียนเนื้อหาสำหรับเคส 1 ก่อน · S

### 1.6 คะแนนและคำตอบอยู่ฝั่ง browser ทั้งหมด (โกงได้ง่าย)
- **ที่:** `supabase/admin.sql` (policy `progress self update`, `cases public read`), `app/play/[id]/diagnosis/page.js` (บันทึกคะแนน)
- **ปัญหา:**
  - browser เขียน `student_progress.score` ตรงๆ และ RLS อนุญาตให้ผู้ใช้แก้แถวของตัวเองได้ทุกค่า เปิด console แล้วตั้งคะแนน 9999 ขึ้นอันดับ 1 ได้ทันที
  - `cases` อ่านได้แม้ไม่ล็อกอิน (anon) และ response ของห้องเกมมี `answer` index ของทุก quiz กับ `correct_diagnosis` เปิดแท็บ Network ก็เห็นคำตอบ
- **ทางเลือก:**
  - **A (แนะนำ, ถูกและเร็ว · M):** สร้าง Postgres function `submit_result(case_id, score, time, suspicious)` แบบ `security definer` ที่ตรวจว่าคะแนน ≤ คะแนนเต็มของเคส, เก็บเฉพาะคะแนนที่ดีที่สุด, นับ attempt แล้วลบ policy `progress self update` และ `self insert` ออก กันการตั้งคะแนนมั่วได้ แต่ยังเห็นคำตอบได้
  - **B (ปลอดภัยสุด · L):** ซ่อนคำตอบด้วย view ที่ไม่มีคอลัมน์ `answer` / `correct_diagnosis` และตรวจคำตอบผ่าน RPC `check_answer(...)` ให้ server เป็นคนคิดคะแนน
  - **C (ไม่ทำ):** ยอมรับว่าเป็นเกมฝึก ไม่ใช่สอบ แล้วใช้ธง suspicious กับหน้า Stats ของ admin คอยดูแทน
  - ถ้ายังไม่เอาคะแนนไปใช้เป็นเกรด แนะนำ **A** ตอนนี้ และเก็บ B ไว้ทำทีหลัง

### 1.7 ข้อมูลนักศึกษาอ่านได้โดยไม่ต้องล็อกอิน
- **ที่:** `supabase/admin.sql` (`profiles public read`, `progress read all` ให้สิทธิ์ `anon`)
- **ปัญหา:** anon key อยู่ในหน้าเว็บและใน `.github/workflows/supabase-keepalive.yml` อยู่แล้ว ใครก็ได้จึงดึงรายชื่อ display name, avatar และคะแนนของทุกคนได้ (เช็กแล้ว anon เห็นทั้ง 7 แถว)
- **แก้:** เปลี่ยนสองนโยบายนี้เป็น `to authenticated` (SQL ด้านล่าง) ส่วน keep-alive ยัง ping `cases` ได้ตามเดิม · S

```sql
drop policy if exists "profiles public read" on public.profiles;
create policy "profiles read signed-in" on public.profiles
  for select to authenticated using (true);

drop policy if exists "progress read all" on public.student_progress;
create policy "progress read signed-in" on public.student_progress
  for select to authenticated using (true);
```

### 1.8 ปุ่ม "Next Case ▸" และข้อความ tutorial ผิด
- **ที่:** `app/play/[id]/diagnosis/page.js` บรรทัด 204 และ 521
- **ปัญหา:** ลิงก์ใช้ `id + 1` แต่ลำดับด่านจริงอิง `sort_order` และสถานะ published ถ้าเคสถัดไปถูกปิดหรือเลขไม่ต่อกัน จะเด้งกลับหน้า Select Case ส่วน coach ของ tutorial บอกให้กด "Next Case ▸" ซึ่งไม่มีใน tutorial (มีแค่ Back to Home) และบอกว่า "nothing is saved" ทั้งที่บันทึกแถว score 0 ไว้
- **แก้:** หาเคสถัดไปจากรายการที่เรียงแล้ว (query เดียวกับหน้า stages), แก้ข้อความ coach ให้ตรงกับปุ่ม และให้ tutorial มีปุ่ม "Start Case 1" · S

### 1.9 รูปพื้นหลังใหญ่มาก จะชนโควตา egress ฟรีของ Supabase
- **ที่:** Supabase Storage `image/background/*`, `app/layout.js` (`--opd-bg`), `app/play/[id]/room/[room]/page.js` บรรทัด 163, `public/bg/room-xray.png`
- **ปัญหา:**
  - พื้นหลังแต่ละรูปเป็น PNG ขนาด **1.4–1.9 MB** (`main.png` 1.86 MB โหลดในทุกหน้า, `1_clinic_room` 1.76 MB, `0_histo_room` 1.83 MB) และรูป histo ของเคส 1 อีก 0.93 MB
  - ห้องเกมใช้ CSS หลายเลเยอร์ `url(case), url(tutorial), url(/bg/...)` ซึ่ง **browser โหลดทุกเลเยอร์** ห้อง clinic จึงโหลด ~3.3 MB แล้วยังขอ `/bg/room-clinical.png` และ `/bg/room-histo.png` ที่ไม่มีอยู่จริง (404 ทุกครั้ง)
  - เล่นจบหนึ่งรอบประมาณ 10–12 MB ถ้านักศึกษา 100 คน × 7 เคส ก็หลายสิบ GB แต่แพ็กเกจฟรีให้ egress ราว 5 GB ต่อเดือน **มีโอกาสโดนจำกัดหรือต้องจ่ายเงิน**
- **แก้ (แนะนำ, ฟรี):** แปลงพื้นหลังเป็น WebP ความกว้าง ~1600px (ควรเหลือราว 150–300 KB ต่อรูป ใช้ script `sharp` ที่มีอยู่แล้วหรือเว็บ squoosh ก็ได้) และให้ห้องเกมใช้ URL เดียว (เช็กครั้งเดียวว่ารูปของเคสมีไหม แล้วค่อย fallback) แทนการซ้อนสามเลเยอร์ · M

### 1.10 ตั้งค่า Supabase Auth ก่อนเปิดให้ทั้งรุ่นสมัคร
- **ที่:** Supabase Dashboard → Authentication
- **ปัญหา:** การสมัครส่งอีเมลยืนยัน แต่ SMTP ฟรีของ Supabase ส่งได้แค่ไม่กี่ฉบับต่อชั่วโมง ถ้าทั้งรุ่นสมัครพร้อมกันในคาบ ส่วนใหญ่จะไม่ได้อีเมล และลิงก์ยืนยันจะชี้ไป localhost ถ้ายังไม่ได้ตั้ง Site URL
- **ทางเลือก:** (A, แนะนำ, ฟรี) ปิด "Confirm email" เพราะ login ด้วยรหัสนิสิตอยู่แล้ว · (B) ตั้ง custom SMTP เช่น Resend หรือ Brevo ซึ่งมี free tier · และ **ต้อง** ตั้ง Site URL และ Redirect URLs เป็นโดเมน Vercel · S

---

## 2. ควรปรับปรุง (Should improve)

### เกมเพลย์และคุณค่าการเรียนรู้
| ที่ | ปัญหา | ข้อเสนอ |
|---|---|---|
| `components/game/Quiz.jsx` | ตอบแล้วเลื่อนข้อถัดไปเองใน **0.9 วินาที** ไม่มีคำอธิบายว่าทำไมถูกหรือผิด และตัวเลือกไม่สลับลำดับ (เล่นซ้ำแล้วจำตำแหน่งได้) | เพิ่ม field `explain` ต่อข้อ (แก้ใน `QuizEditor`) และแสดงหลังกด Confirm ให้กด "Next" เอง (ไม่ auto-advance) และสลับลำดับตัวเลือกทุกครั้งที่เล่น · M |
| `diagnosis/page.js` `submitDx` | ต้องพิมพ์ตรงเป๊ะ (normalize แล้วเทียบ) เช่นพิมพ์ "medication-related osteonecrosis of the jaw" ไม่ถือว่าถูกถ้าคำตอบคือ "MRONJ" และพิมพ์ผิดแค่ตัวเดียวก็ไม่ผ่าน | **ทางเลือก:** (A, แนะนำ) เพิ่ม `accepted_answers` (ชื่อพ้อง/ตัวย่อ) และยอมให้สะกดผิดเล็กน้อย (Levenshtein ≤ 2) · S–M · (B) เปลี่ยนเป็น MCQ 4–5 ตัวเลือกพร้อม differential ช่วยสอน DDx แต่ง่ายขึ้น · (C) ใช้ทั้งสองแบบ: พิมพ์ก่อน ถ้าผิดค่อยให้เลือกจาก DDx ได้คะแนนครึ่งหนึ่ง |
| หน้าผล | ตอบผิดแล้วเห็นแค่ชื่อโรคที่ถูก ไม่มีคำอธิบายหรือ key features | ใช้ Teaching Point (1.5) + แสดง "key findings" ที่ควรสังเกต (ดึงจาก clinical/xray/histo desc) |
| ห้อง clinical | ผู้เล่นแค่ "อ่าน" ไม่มีอะไรให้ทำ | (nice) ให้แตะตำแหน่งรอยโรคบนรูป clinical หรือเลือก finding ที่สำคัญ 2–3 ข้อ |
| `GameTimer.jsx`, `diagnosis/page.js` `TOTAL_SEC`, splash "6:00" | เวลา 6 นาที hardcode ไว้ 3 ที่ และ admin ตั้งไม่ได้ | ย้ายไปไว้ใน `game_config` (หรือแยกรายเคส) แล้วใช้ค่าเดียวทุกที่ · S |
| `app/stages/page.js` `starsFromScore` | ดาวในหน้า Select Case ใช้เกณฑ์ 80/60/40 ที่ hardcode ไว้ ส่วนหน้าผลใช้ `starsFor` ตาม config ถ้า admin เปลี่ยนเกณฑ์ ดาวสองหน้าจะไม่ตรงกัน | ใช้ `starsFor` จาก `lib/score.js` ทั้งสองที่ · S |
| `components/ui/EvidenceLog.jsx` | ข้อความว่าง "talk to the patient" แต่ในเกมไม่มีระบบคุยกับผู้ป่วย | แก้ข้อความเป็น "Examine the patient to collect findings." · S |
| Replay | จิ๊กซอว์ 3×3 เหมือนเดิมทุกรอบ, quiz ลำดับเดิม, เก็บแค่คะแนนที่ดีที่สุด | สลับตัวเลือก (ข้างบน), เลือกคำถามจาก pool, แสดง "best vs this run" ในหน้าผล |

### UX / มือถือ
| ที่ | ปัญหา | ข้อเสนอ |
|---|---|---|
| `app/globals.css` | ทั้งไฟล์มี responsive rule แค่ **1 ข้อ** (`max-width: 560px`) | กำหนด breakpoint 2 ระดับ (≤480, ≤820) แล้วไล่ทีละหน้า |
| `app/page.js` (Home) | ปุ่มกว้าง fix 440px และการ์ดโปรไฟล์ fixed ที่มุมขวาล่าง ทำให้ล้นจอและทับปุ่มบนมือถือ 375px | `width: min(440px, 92vw)` และย้ายการ์ดโปรไฟล์ไว้ใต้ปุ่มบนจอแคบ · S |
| `components/game/XrayJigsaw.jsx` | กล่องขนาด fix 480×540px **ล้นจอมือถือ** | scale ทั้งกล่องด้วย `transform: scale()` ตามความกว้างจอ หรือคำนวณ SIZE จาก viewport · S–M |
| ห้อง clinical, hotspot `left:46% top:41%` | hotspot วางเป็น % ของจอ แต่พื้นหลังเป็น `cover` เมื่อสัดส่วนจอเปลี่ยน ปุ่ม X-RAY จะไม่ตรงประตู | ใช้ `useCover()` จาก `SceneLife.jsx` (มีสูตรอยู่แล้ว) วาง hotspot เป็นพิกัดบนรูป · S |
| `PatientEntrance.jsx` | บนจอ 375px กรอบคำพูดล้นขอบขวา **ข้อความโดนตัด** (เห็นใน preview) | ใช้ `width: auto` แทน `max-content` ตอนวางเหนือหัว หรือจำกัด `maxWidth: calc(100% - 24px)` · S |
| hint bubble ของ tutorial | ตำแหน่ง fixed (`left: 96px, top: 92px`) | ผูกกับปุ่มจริง (anchor) หรือวางใต้ dock บนจอแคบ |
| `app/login/page.js` | ไม่มีลืมรหัสผ่าน, กด Enter ได้แค่ในช่องรหัส | เพิ่ม "Forgot password" (Supabase มีให้) และห่อเป็น `<form onSubmit>` · S |

### Accessibility
| ที่ | ปัญหา | ข้อเสนอ |
|---|---|---|
| สี (`--opd-purple` และสีเทาที่เขียนตรงๆ) | contrast ไม่ผ่าน AA: ฟ้าหลัก `#2f86d6` บนขาว 3.8:1 (ข้อความเล็ก), `#9a8aa6` 3.2:1, ป้าย RANK/POINTS `#9fb3c7` 2.2:1, "Locked" `#b9a6c7` 2.3:1, ตัวเลขคะแนนสีส้ม `#f59014` 2.4:1, ตัวขาวบนป้ายเขียว "answer" `#2bd67b` 1.9:1, ตัวขาวบนส่วนบนของปุ่ม gradient `#5fb0ee` 2.4:1 | ข้อความเล็กใช้ `--opd-purple-d` (`#1f5fa8`) แทน, เทาใช้ `#6d6577` (5.6:1), ส้มใช้ amber เข้มขึ้นสำหรับตัวเลข, ป้ายเขียวใช้ `#15803d` · S |
| reduced motion | ครอบแค่หุ่นและ SceneLife ส่วน shutter, flash, `tut-glow`, `hint-nudge` (วนไม่หยุด), เลนส์บนโลโก้, `opd-pulse`, `bubble-bob`, xray scan ยังเคลื่อนไหวอยู่ | เพิ่มกฎเดียวใน `globals.css`: `@media (prefers-reduced-motion: reduce){ *,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important} }` แล้วเช็กว่า shutter หรือ flash ยังเรียก `onAnimationEnd` ได้ · S |
| คีย์บอร์ด | จิ๊กซอว์และเกมจับคู่ป้ายใช้ได้แค่ลาก (pointer) ไม่มี focus style (`:focus-visible`) และ overlay ที่ทำเอง (patient record, paper, quiz, jigsaw) ไม่มี `role="dialog"` ไม่รับ Esc และไม่ดัก focus | เพิ่มโหมด "แตะเลือก แล้วแตะช่อง" (ใช้ได้ทั้งคีย์บอร์ดและมือถือ), เพิ่ม `:focus-visible` ring กลาง, ใช้ `Modal.jsx` (มี Esc แล้ว) หรือเพิ่ม `aria-modal` + focus trap · M |
| ตัวจับเวลา | ไม่มีทางเลือกสำหรับผู้ต้องการเวลาเพิ่ม | (nice) ตั้งค่า "relaxed mode" ที่ไม่ติดอันดับ |

### กฎของโปรเจกต์ (ห้าม emoji ใน UI)
- `components/ui/GameTimer.jsx` บรรทัด 46 มี **⏳** ในกล่องเตือนเวลา ผู้เล่นทุกคนเห็น → ใช้ SVG นาฬิกาที่มีอยู่แทน · S
- ข้อความ coach ของ tutorial (`room/[room]/page.js` บรรทัด 311–329) มี 👋 📁 🗒 🗺 🔬 🔍 และหน้าผล tutorial มี 🎉 · **หมายเหตุ:** skill `opd-ui` อนุญาต emoji "ใน coach/text strings" แต่กฎของคุณบอกห้ามใน UI จริง **แนะนำ** ให้ตัดออกให้ตรงกฎ (ใช้คำว่า "Patient File" ตัวหนาแทน) แล้วแก้ข้อความใน skill ให้ตรงกัน
- `⚠` ในหน้า login, Home และ CrosswordEditor แสดงเป็น emoji สีบนบางเครื่อง → ใช้ SVG สามเหลี่ยมที่มีอยู่แล้วในหน้า diagnosis · S
- (`✓ ✗ ★ ▸` เป็นอักขระธรรมดา ไม่นับเป็น emoji ใช้ต่อได้)

### ประสิทธิภาพ
| ที่ | ปัญหา | ข้อเสนอ |
|---|---|---|
| `app/globals.css` บรรทัด 1–3 | `@import` Google Fonts 3 ครั้ง (บล็อกการ render และโหลดต่อกันเป็นทอด) | ใช้ `next/font/google` (self-host อัตโนมัติ ฟรี) และเช็กว่า Francois One ยังใช้อยู่ไหม · S |
| leaderboard, Home, Stages, Diagnosis, `CaseLeaderboard` | ดึง `student_progress` **ทุกแถว** + `profiles` ทุกแถวมาคิดอันดับใน browser (ซ้ำ 5 ที่) และ PostgREST ตัดที่ 1000 แถว นักศึกษา 150 คน × 7 เคส ≈ 1050 แถว **อันดับจะผิดแบบเงียบๆ** | สร้าง SQL view / RPC `case_ranks` และ `overall_ranks` ที่รวมผลใน DB แล้วเรียกจุดเดียว · M |
| อัปโหลด avatar (`app/page.js`) | ไม่จำกัดขนาด รูป 5 MB จากมือถือจะกิน storage และ egress | ย่อเป็น 256px webp ฝั่ง browser ก่อนอัปโหลด (ใช้ canvas ไม่ต้องลง lib) · S |
| `app/play/[id]/page.js` | preload `/bg/room-clinical.png` ซึ่งไม่มีอยู่จริง | preload รูปพื้นหลังจริงของเคสแทน · S |

### Supabase / deploy
| ที่ | ปัญหา | ข้อเสนอ |
|---|---|---|
| `package.json` `next@14.2.5` | เวอร์ชันนี้มีช่องโหว่ที่ถูกแก้แล้วในรุ่น 14.2.x ถัดๆ ไป | `npm i next@14` (ล่าสุดของสาย 14.2, ไม่ breaking) แล้ว build ทดสอบ · S |
| ยังไม่เคยลอง `npm run build` ใน review นี้ | ไม่ได้รันเพราะจะเขียนทับ `.next` ของ dev server ที่อาจรันอยู่ | ปิด dev server ทุกตัวก่อน แล้วรัน `npm run build` ในเครื่องหนึ่งรอบก่อน deploy |
| Vercel env | ต้องมี `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (ใช้ใน `/api/admin/*`) | **ห้ามใส่** `GEMINI_*` หรือ `OPENAI_*` (ดู 1.1) |
| การสมัคร | ถ้าพิมพ์ `@` เองจะสมัครด้วยอีเมลอะไรก็ได้ | จำกัดโดเมน `@student.chula.ac.th` ใน UI และใน Supabase (Auth hook หรือ trigger) · S |
| `supabase/admin.sql` บรรทัดสุดท้าย | มีอีเมลของคุณ hardcode อยู่ในไฟล์ที่ commit แล้ว | ถ้า repo เป็น public ให้เปลี่ยนเป็น placeholder `<your-email>` |
| `room/[room]/page.js` fetch เคส | ถ้า query error (เช่นคอลัมน์หาย) จะ `setData({})` เงียบๆ เกมจะเปิดเป็นเคสว่าง | แสดงข้อความ "Couldn't load this case" พร้อมปุ่มกลับ · S |

### Code health
- **โค้ดเก่าที่ไม่มีใครใช้แล้ว** (ระบบ IP/Step เดิม): `components/steps/*`, `GameShell`, `context/GameContext`, `HomeClient`, `AuthGate` (มีข้อความไทย), `MicroscopeViewer`, `PatientFile`, `IPTracker`, `MainViewport`, `MedicalImages`, `CaseImage`, `HomeButton`, `components/EvidenceLog.jsx`, `ToothMascot`, `DialogueBox`, `lib/cases/index.js` (**log ท้าย service key ออก console**), `lib/caseData.js`, `lib/supabase.js`, `supabase_schema.sql`, `supabase/schema.sql` + `seed.sql` (schema เก่า) → ลบหรือย้ายไป branch archive · S
- **ระบบ 3D ที่เลิกใช้แล้ว:** `Character3D.jsx` (567 บรรทัด), `CharacterGLB.jsx`, `toon.js`, `Character3DLazy.js`, dependency `three` + `@react-three/fiber`, ไฟล์ `public/characters/case1/face/*.png` + `apose_front.png` (~730 KB ใช้แค่ใน lab), ฟิลด์ 3D ใน `lib/characters.js` (`model` ชี้ไปที่ `.glb` ที่ไม่มีอยู่จริง) → ไม่กระทบ bundle ของผู้เล่น แต่ทำให้ `npm install` และ build ช้า และทำให้ lab สับสน **ทางเลือก:** (A, แนะนำ) ลบทิ้งทั้งหมด (ยังอยู่ใน git history ถ้าจะใช้อีก) · (B) เก็บไว้ใน branch `archive/3d` · S
- **dependency ที่ไม่ใช้:** `@supabase/auth-helpers-nextjs`, `react-icons`, `react-colorful` (ใช้แค่ในโค้ดตาย) → ถอนออก · S
- **ไฟล์หน้าใหญ่เกิน:** room 685 บรรทัด และ diagnosis 573 บรรทัด เป็น inline style เกือบทั้งหมด และมีโค้ดซ้ำ (coach bubble, hint bubble, HUD dock, patient-file overlay, การหา match/crossword ซ้ำ 3 ที่, การคิดอันดับซ้ำ 5 ที่) → แยกเป็น `CoachBubble`, `HudDock`, `HintBubble`, `lib/ranks.js`, `lib/caseFeatures.js` · M
- **เล็กน้อย:** `router.replace` ระหว่าง render (room บรรทัด 157), ฟังก์ชันที่ไม่ใช้ (`starCount`, `timeFraction`, `recordRows`), `finish(0)` ส่ง argument ที่ไม่ได้ใช้, README อธิบายระบบ IP และ "ไม่มี AI" ซึ่งไม่ตรงกับเกมปัจจุบัน, ไม่มี ESLint config และไม่มี test
- **ผูกตัวละครกับเลข id ของเคส** (`CHARACTERS[1]`) ถ้า admin เปลี่ยนเลขหรือลบเคส 1 หุ่นจะไปโผล่ผิดเคส → (nice) เพิ่มคอลัมน์ `cases.character` เก็บ key ของตัวละคร

---

## 3. ทำเพิ่มถ้ามีเวลา (Nice to have)

- **เสียง (SFX):** ยังไม่มีระบบเลย ตาม skill `opd-sfx` แนะนำ `lib/sfx.js` ที่สังเคราะห์เสียงด้วย Web Audio (**ไม่มีไฟล์เสียง ไม่เสีย egress**) มีเสียง correct/wrong/coin/unlock และปุ่ม mute แบบ SVG ที่จำค่าไว้ใน localStorage และไม่เล่นก่อนผู้ใช้แตะหน้าจอ · M
- **ตัวละคร coach นักสืบ:** ตอนนี้ coach เป็นแค่ไอคอนแว่นขยาย ตาม skill `opd-character` ควรมี identity sheet (ชื่อ บุคลิก สี ท่า) แล้วใช้ระบบหุ่น 2D เดียวกับผู้ป่วย จะทำให้เกมมีเอกลักษณ์ขึ้นมาก · L
- **ผู้ป่วยเคสอื่น:** ตอนนี้มีหุ่นแค่เคส 1 ใช้ pipeline `scripts/build_puppet.py` / `build_scene.py` ทำเคส 2+ เมื่อเนื้อหาพร้อม และให้คำพูดของผู้ป่วยเฉพาะเคส (ตอนนี้สุ่มจาก 3 ประโยคกลาง) · M ต่อเคส
- **Tutorial เป็นเคสจริงแบบง่าย:** คำตอบตอนนี้คือ "Tutorial" และผู้ป่วยชื่อ "Demo Patient" เปลี่ยนเป็นโรคง่ายๆ (เช่น mucocele) จะได้สอนไปด้วย · S (เนื้อหา)
- **หน้าทบทวนหลังจบเคส:** รวมคำถามที่ตอบผิดพร้อมคำอธิบาย และปุ่ม "Play again"
- **Anti-cheat:** ธง suspicious อยู่ใน sessionStorage จึงลบเองได้ (ไม่ต้องแก้ถ้าเลือกทางเลือก C ในข้อ 1.6)
- **Dev environment:** dev server ค้างเพราะ OneDrive ล็อก `.next` วิธีถาวรคือย้ายโปรเจกต์ออกจาก OneDrive (เช่น `C:\dev\oral-patho-detective`) แล้วใช้ git เป็น backup แทน
- **Animation polish:** `tut-glow` และ `hint-nudge` วนไม่หยุด ควรหยุดหลังวนไป 3 รอบ (ตาม checklist ของ `opd-animation`: "nothing loops distractingly")
- **Admin:** ใส่ระยะเวลาต่อเคส, ตัวละคร, คำตอบที่ยอมรับ, คำอธิบายต่อข้อ, ป้ายพร้อมเล่น และใช้ปุ่ม "Duplicate case" เป็นแม่แบบตอนสร้างเคสใหม่

---

## Top 5 สิ่งที่ควรทำต่อ (เรียงตามความคุ้ม)

1. **ปิดช่องโหว่และคุมค่าใช้จ่ายก่อน deploy** (S): ลบ 5 API route เก่า (1.1), ปิด publish เคส 2–7 (1.4), เปลี่ยนชื่อเคสไม่ให้เฉลย (1.3), เปลี่ยนสิทธิ์อ่าน profiles และ progress เป็น `authenticated` (1.7)
2. **แก้บั๊กคะแนนซ้ำ + คิดคะแนนเต็มตามกิจกรรมที่เคสมีจริง** (M): ให้คะแนนรวม = breakdown (1.2, 1.4.3) และเพิ่ม `submit_result` RPC แบบทางเลือก A (1.6)
3. **ย่อรูปพื้นหลังเป็น WebP + ใช้ URL เดียว** (M): ลดข้อมูลต่อรอบจาก ~11 MB เหลือ ~1–2 MB กันชนโควตาฟรีของ Supabase (1.9)
4. **เติมคุณค่าการเรียนรู้ในเคส 1 ให้เต็ม** (S–M): ทำให้ Teaching Point แสดง (1.5), เพิ่มคำอธิบายต่อข้อและปุ่ม Next ใน Quiz, รับคำตอบพ้องหรือสะกดผิดเล็กน้อย แล้วใช้เคส 1 เป็นแม่แบบเติมเคส 2–7
5. **เก็บงานมือถือ, accessibility และกฎ emoji** (S–M): Home / Jigsaw / hotspot / speech bubble บนจอ 375px, สีให้ผ่าน AA, กฎ reduced-motion รวม, เอา ⏳ และ emoji ใน coach ออก แล้วรัน `npm run build` + อัปเกรด `next@14` ก่อนขึ้น Vercel

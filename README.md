# Oral Patho Detective 🔬

Clinical Pathology Simulation Web App สำหรับนักศึกษาแพทย์/ทันตแพทย์
**Next.js (App Router) + Tailwind CSS + Supabase** · ไม่มี AI ทุกชนิด
ภาพการแพทย์ทั้งหมดเตรียม/อัปโหลดเองใน **Supabase Storage**

ธีม: พื้นหลังขาว เน้นม่วง `#710193` · ฟอนต์ IBM Plex Sans / IBM Plex Sans Thai

---

## ▶️ รันแบบเร็วสุด (zero-config สำหรับเดโม)

```bash
npm install
npm run dev      # http://localhost:3000
```

ยังไม่ต้องตั้ง Supabase ก็เล่นได้ — แอปจะใช้ **seed ในเครื่อง** (2 เคส) และภาพจะ
แสดงเป็น "ช่องวางภาพ" บอก path ที่ต้องวางไฟล์ ส่วนระบบ Magnifier/Hotspot ในโหมด
เดโมจะให้คลิกชิป feature เพื่อจำลองการส่องเจอ

---

## 🗄️ เชื่อม Supabase (ข้อมูลเคส + รูปจริง)

1. สร้างโปรเจกต์ที่ https://supabase.com
2. SQL Editor → รัน `supabase/schema.sql` (สร้างตาราง + bucket + RLS)
3. รัน `supabase/seed.sql` (ใส่ข้อมูล 2 เคส) — อย่าลืมแทนที่ `<PROJECT>` ใน `image_url`
4. อัปโหลดรูปไปที่ Storage bucket **`medical-images`** ตาม path เช่น
   `case-001/clinical.jpg`, `case-001/histo.jpg` …
5. ใส่คีย์ใน `.env.local`:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<PROJECT>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```
6. รีสตาร์ท `npm run dev` — แอปจะดึงเคส + URL รูปจาก Supabase อัตโนมัติ

> ถ้า Supabase ล่ม/ไม่ได้ตั้งค่า ระบบ fallback กลับไป seed เองโดยไม่พัง

---

## 🗃️ Database Schema (สรุป)

| ตาราง | หน้าที่ |
|------|--------|
| `cases` | ข้อมูลเคส: ผู้ป่วย, diagnosis options, เฉลย, Teaching Point, references |
| `evidence` | หลักฐานแยก type (clinical/radiographic/microscopic): cost, **image_url**, finding |
| `microscopic_hotspots` | พิกัด **x,y (%)**, radius, feature text สำหรับ Step 4 |
| `supporting_evidence` | ตัวเลือกหลักฐานให้ติ๊กในขั้น Verdict (correct/distractor) |

---

## 🎮 Gameplay (Step 0–5)

- **0 Home** — เลือกเคส (Select Play) หรือ 🎲 Random Case
- **1 The Crime Scene** — รับแฟ้มผู้ป่วยข้อมูลจำกัด
- **2 Resource Management** — เริ่ม 100 IP ทุกการตรวจหัก IP
- **3 Gathering Evidence** — Clinical (−10) / Radiographic (−20) + รูปจาก DB → ลง Case Log
- **4 Microscopic Lab (หัวใจ)** — สไลด์ + **แว่นขยาย** เลื่อนหา **Hotspot (x,y)** → เจอ
  Key Feature แล้วบันทึกลง Notebook อัตโนมัติ
- **5 The Verdict** — เลือก Final Diagnosis + ติ๊กหลักฐานสนับสนุน → คิดคะแนนจาก
  ความถูกต้อง + หลักฐาน + IP คงเหลือ → แสดง Teaching Point + เฉลย + References

คะแนนคิดแบบกติกาตายตัวใน `lib/scoring.js` (diagnosis 50 / evidence 30 / IP 20)

---

## 🗺️ โครงสร้างไฟล์

```
app/
  page.js                 Home (server) → ดึงรายการเคส
  play/[id]/page.js       เกมต่อเคส (server) → ดึงเคสจาก DB
components/
  HomeClient.jsx          ปุ่ม Select/Random
  GameShell.jsx           layout 3 คอลัมน์
  MicroscopeViewer.jsx    ★ แว่นขยาย + hotspot detection
  CaseImage.jsx           รูป clinical/radiograph (+ ช่องวางภาพ)
  PatientFile / IPTracker / EvidenceLog / MainViewport
  steps/                  Step 1–5
context/GameContext.jsx   state: step, IP, evidence, discovered hotspots, result
lib/
  supabaseClient.js       client (optional)
  cases/                  data layer (Supabase-first) + seed 2 เคส
  scoring.js              คิดคะแนน (ไม่ใช้ AI)
supabase/
  schema.sql · seed.sql   ★ deliverable: schema + ข้อมูลตัวอย่าง
```

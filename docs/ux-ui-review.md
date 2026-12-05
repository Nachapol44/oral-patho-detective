# UX/UI Review — Oral Patho Detective (5 ธ.ค. 2026)

ขอบเขต: working tree ของ branch `redesign-ui` (รวมงานที่ยังไม่ commit) · **ยังไม่ได้แก้โค้ดใดๆ**

วิธีที่ใช้:
- เปิด dev server แล้วดูของจริงที่ 1440×900 และ 390×844: `/login`, `/dev/characters` (Patient Record, walk-in, reaction, scene, เทียบ 2D/3D)
- หน้าที่ต้องล็อกอิน (Home, Stages, Leaderboard, /play/1 ทุกขั้น, Result) **รีวิวจากโค้ด** เพราะผมไม่ได้ล็อกอินแทนคุณ ข้อที่ยืนยันบนจอจริงแล้วจะมีป้าย **[เห็นจริง]** ส่วนข้อที่ได้จากโค้ดอย่างเดียวจะมีป้าย **[จากโค้ด]**
- ข้อที่ซ้ำกับ `docs/game-review.md` (Home/jigsaw/hotspot บน 375px, สี AA, reduced-motion) ผมตรวจซ้ำและลงรายละเอียดเพิ่มแล้ว

---

## 0. อ่านก่อน: brief กับโค้ดตอนนี้ไม่ตรงกัน 3 จุด

| ใน brief | ในโค้ดตอนนี้ | ผล |
|---|---|---|
| Neo-Brutalist: พื้นขาว + ม่วง `#710193`, เส้นขอบดำหนา, เงาแข็ง (hard drop shadow), IBM Plex Sans | ธีม **ฟ้าการ์ตูน** ตัวแปรชื่อ `--opd-purple` แต่ค่าจริงคือ `#2f86d6` (ฟ้า) ใช้ฟอนต์ **Fredoka** (`app/globals.css:91,98` มี `!important`) ใช้ gradient ทุกปุ่ม เงาเบลอ ขอบมน 14–28px และไม่มีเส้นขอบดำเลย | ทั้งเกมยังไม่ใช่ visual identity ที่ระบุไว้ ส่วนที่ยังเป็นม่วงอยู่คือของเหลือจากธีมเก่า เช่น `textShadow #e6d2f2` บนหัวข้อ Select Case และ backdrop สีม่วง `rgba(59,42,68)` |
| ไม่เอาแอนิเมชันเด้ง | มี easing แบบ overshoot `cubic-bezier(.34,1.56,.64,1)` / `(.4,1.3,…)` **10 จุด** ใน 6 ไฟล์ เช่น report-in, star-pop, pop-in-lg, match-pop, Quest panel และ stage hover `scale(1.08)` | ขัดกับสิ่งที่คุณชอบโดยตรง |
| Flow: Crime Scene → Evidence → X-ray → Microscopic Lab → Verdict → Summary | Flow จริง: Loader → Dental room (walk-in → TIME LIMIT → Patient Record → Clinical findings) → hub → X-ray room (jigsaw → quiz) → Microscope Lab (labeling → quiz) → Diagnosis + Treatment → Result ส่วน `components/steps/*`, `MainViewport`, `GameShell`, `IPTracker` **ไม่มีหน้าไหนเรียกใช้แล้ว** (dead code) | ผมรีวิวตาม flow จริง ส่วน `components/steps` เสนอให้ลบทิ้งทีหลัง |
| ดูรูปฟรี ส่วน written findings ต้องจ่าย IP | **ไม่มีระบบ IP ใน flow ปัจจุบัน** findings ทุกอย่างได้ฟรีและเก็บให้อัตโนมัติ มีแค่ "points" ที่ได้เพิ่มขึ้นอย่างเดียว | ข้อ "แสดง IP cost ก่อนจ่าย" ประเมินไม่ได้ ต้องตัดสินใจว่าจะนำ IP กลับมาหรือไม่ (ดูแผน L2) |

กฎโปรเจกต์ "UI เป็นภาษาอังกฤษล้วน" ยังถูกต้องอยู่ ฟอนต์ไทยใช้แค่เป็น fallback

---

## 1. สรุป: 5 ปัญหาที่กระทบประสบการณ์มากที่สุด

1. **เล่นบนมือถือไม่จบเคส** ตั้งแต่จอแรกของทุกเคส
   - Patient Record ที่ 390px เหลือคอลัมน์ข้อความกว้างแค่ราว 90px บรรทัดละ 1–2 คำ และป้าย `CASE #1` โดนตัด **[เห็นจริง]**
   - X-ray jigsaw กว้างตายตัว 480px ล้นจอ
   - ตอนทำ quiz `.lab-split` เลื่อนจอไม่ได้ ทำให้ปุ่ม Confirm อาจหลุดจอ
   - hotspot ในห้องอ้างตำแหน่งเป็น % ของจอ แต่พื้นหลังถูก crop แบบ cover ตำแหน่งจึงไม่ตรงประตูบนจอแนวตั้ง
2. **ปุ่มหลักซ่อนอยู่หรือสื่อความผิด**
   - การ "เริ่มตรวจ" คือแท็บ ▸ กว้าง 42px ที่ขอบขวาของ Record จน coach ต้องอธิบายว่า "tap the blue ▸ tab on the right"
   - การ "ไปต่อ" จาก clinical findings คือปุ่ม **×** ขนาด 32px ซึ่งผู้เล่นทั่วไปเข้าใจว่าเป็นปุ่มปิดหรือยกเลิก
3. **ไม่ใช่ Neo-Brutalist และยังเด้งอยู่** (ข้อ 0) หน้าตาทั้งเกมเป็นสไตล์ casual mobile game สีฟ้า ไม่ใช่สไตล์ที่ระบุใน brief
4. **UI ยังไม่ช่วยเรื่อง clinical reasoning**
   - ตอนวินิจฉัยต้องเปิด Evidence Log (modal เรียงยาวลงมา) ทีละอัน เทียบ clinical / X-ray / histo ข้างกันไม่ได้
   - ตอบผิดแล้วได้เห็นแค่ชื่อโรคที่ถูก ไม่มีคำอธิบายว่าทำไม
   - หน้า Result ไม่มีให้ทบทวนข้อที่ตอบผิด
   - ไม่มีขั้น differential diagnosis
5. **Accessibility พื้นฐานยังขาด**
   - ไม่มี `:focus-visible` เลยทั้งแอป
   - jigsaw และเกมติดป้าย histo ใช้ได้แค่การลาก
   - overlay ที่ทำเองไม่ใช่ dialog
   - สีหลายจุดไม่ผ่าน AA
   - reduced-motion ครอบแค่หุ่นกับฉาก ยังมี animation วนไม่หยุดอีกมากกว่า 20 ตัว เช่น `tut-glow`, `hint-nudge`, `bubble-bob`, `zoom-lure`, เลนส์บนโลโก้, loadbar และ timer pulse

---

## 2. ตารางตามหน้าจอ

ขนาดงาน: S ≤ 30 นาที · M = ครึ่งวันถึง 1 วัน · L = มากกว่า 1 วัน

### 2.1 Login (`app/login/page.js`) **[เห็นจริง]**
ภาพรวมดี ใช้ได้บน 390px โดยไม่ล้นจอ

| ปัญหา | ทำไมสำคัญ | วิธีแก้ | Effort | ไฟล์ |
|---|---|---|---|---|
| ข้อความรอง "Log in to start investigating" สี `#9a8aa6` ขนาด 13px (contrast 3.2:1) | ไม่ผ่าน AA สำหรับตัวอักษรเล็ก | ใช้ `#6d6577` (5.6:1) | S | login/page.js:64,128 |
| ลิงก์ "Register here" สูงแค่ 20px | tap target ต่ำกว่า 44px | `padding: 12px 0` | S | login/page.js:114 |
| ฟอนต์ที่แสดงจริงคือ Fredoka | ไม่ตรง brief (IBM Plex) | รวมไว้ใน re-theme (L1) | — | globals.css:91 |

### 2.2 Home (`app/page.js`) **[จากโค้ด]**
| ปัญหา | ทำไมสำคัญ | วิธีแก้ | Effort | ไฟล์ |
|---|---|---|---|---|
| คอลัมน์ปุ่มกว้างตายตัว `width: 440` บนจอ 390px และ `main` เป็น `position: fixed` | ปุ่มถูกตัดซ้ายขวาและเลื่อนจอดูไม่ได้ | `width: min(440px, 100% - 32px)` | S | page.js:157 |
| การ์ดโปรไฟล์ `fixed right:28 bottom:22` กว้าง 226px | บนมือถือทับปุ่ม Leaderboard/Settings | ใต้ 600px ให้เป็นแถบแนวนอนใต้ปุ่ม (static) | S | page.js:183 |
| ป้าย RANK/POINTS สี `#9fb3c7` (2.2:1), คะแนนสี `#f59014` (2.4:1), ป้าย version `#9fb8d0` | อ่านยาก | ใช้ token สีเทาและ amber เข้ม ส่วน version ซ่อนบนมือถือ | S | page.js:105,215,219 |
| ปุ่ม "Settings" แต่ข้างในคือการแก้โปรไฟล์ ปุ่มแก้ไขบนการ์ดมีขนาด 30px | ชื่อไม่ตรงกับเนื้อหา และ tap target เล็ก | เปลี่ยนชื่อเป็น "Profile" และขยายปุ่มเป็น 44px | S | page.js:174,186 |
| เลนส์บนโลโก้วนไม่หยุด (`mag-roam` / `lens-roam` 5.5s infinite) | เคลื่อนไหวตลอดเวลาบนหน้าแรก | เล่นแค่ 1 รอบ หรือเล่นตอน hover | S | globals.css:364,375 |

### 2.3 Select Case (`app/stages/page.js`) **[จากโค้ด]**
| ปัญหา | ทำไมสำคัญ | วิธีแก้ | Effort | ไฟล์ |
|---|---|---|---|---|
| การ์ดเคสมีแค่ตัวเลข 1, 2, 3 | ผู้เล่นไม่รู้ว่ากำลังเลือกอะไร (ชื่อเคสถูกซ่อนไว้กัน spoiler ซึ่งถูกต้องแล้ว) | ใส่ teaser ที่ไม่สปอยล์ใต้ตัวเลข เช่น "F, 34 · swelling lower lip" จาก `patient_age/gender/chief_complaint` | S | stages/page.js:222 |
| คำว่า "Locked" สี `#b9a6c7` (2.3:1) | ไม่ผ่าน AA | ใช้ `#6d6577` และเพิ่มเหตุผล เช่น "Finish Case 1" | S | stages:245 |
| hover แบบ `translateY(-8px) scale(1.08)` + overshoot | เด้ง | ใช้ translate 2px แบบ ease-out | S | globals.css:505-509 |
| ชิป "Ranking" สูงประมาณ 30px | tap target เล็ก | `min-height: 44px` | S | stages:260 |
| empty state "No cases found in the database." | เป็นภาษาของนักพัฒนา | "No cases yet — check back soon." | S | stages:202 |

### 2.4 Leaderboard (`app/leaderboard/page.js`) **[จากโค้ด]**
| ปัญหา | ทำไมสำคัญ | วิธีแก้ | Effort | ไฟล์ |
|---|---|---|---|---|
| คอลัมน์ตัวเลขกว้างตายตัว 48+78+56+64 px บนจอ 390px | ชื่อผู้เล่นเหลือที่ราว 80px และโดนตัดเกือบทุกแถว | ใต้ 480px ซ่อน AVG และย้าย TIME ไปเป็นบรรทัดรองใต้ชื่อ | S | leaderboard:117-121,156-158 |
| AVG/TIME สี `#8a7a98` (3.9:1) | ไม่ผ่าน AA | `#6d6577` | S | leaderboard:157-158 |
| ปุ่ม Back ใช้ `router.back()` | ถ้าเปิดจากลิงก์ตรง จะกดแล้วออกนอกแอป | ถ้าไม่มี history ให้ fallback ไป `/` | S | leaderboard:105 |

### 2.5 Loader (`app/play/[id]/page.js`) **[จากโค้ด]**
| ปัญหา | ทำไมสำคัญ | วิธีแก้ | Effort | ไฟล์ |
|---|---|---|---|---|
| progress bar ปลอม รอ 2.6 วินาทีทุกครั้ง ไม่ผูกกับการโหลดจริง และ rAF ยังวิ่งต่อหลังถึง 100% | เสียเวลาเปล่าทุกเคส | ไปต่อเมื่อเช็ก unlock เสร็จและรูปพื้นหลังโหลดแล้ว (ขั้นต่ำ 0.8 วินาที) และหยุด rAF เมื่อถึง 100% | S | play/[id]/page.js:52-67 |
| แสดงแค่ "CASE 1" | เป็นเวลาว่างที่ใช้เตรียมผู้เล่นได้ | แสดง case brief เช่น "F, 34 — chief complaint …" ให้เริ่มคิดตั้งแต่หน้านี้ | S | :81-85 |

### 2.6 Dental room: intro → Record → Clinical findings → hub **[จากโค้ด + เห็นจริงบางส่วน]**
| ปัญหา | ทำไมสำคัญ | วิธีแก้ | Effort | ไฟล์ |
|---|---|---|---|---|
| **Patient Record บน 390px:** ฝั่งรูปกิน 40% (`minWidth 200`) ทำให้ข้อความเหลือบรรทัดละ 1–2 คำ และป้าย CASE ถูกตัด **[เห็นจริง]** | เป็นจอแรกของทุกเคส และเป็นจอที่อ่านเยอะที่สุด | ใต้ 640px เปลี่ยนเป็น `flex-direction: column` วางรูปเล็ก 120px ไว้บน แล้ว `height: auto; max-height: 86vh` | S–M | PatientRecord.jsx:30-52 |
| ปุ่มเริ่มตรวจเป็นแท็บ ▸ 42×66 ที่ขอบขวา ไม่มีข้อความกำกับ | ผู้เล่นไม่รู้ว่าต้องกดอะไรต่อ (tutorial ต้องสอน) | ปุ่มหลักพร้อมข้อความ "Begin exam ▸" ที่มุมล่างขวาของการ์ด | S | PatientRecord.jsx:83-88 |
| Clinical findings ไปต่อด้วยปุ่ม **×** 32px | × หมายถึงปิด ไม่ใช่ "เก็บหลักฐาน" | ปุ่ม "File to Evidence ▸" ด้านล่าง ส่วน × ให้ทำหน้าที่ปิดเหมือนกัน | S | room/page.js:628-631 |
| รูป clinical (หลักฐานสำคัญ) แสดงแค่ 240px แบบโพลารอยด์ และ zoom ไม่ได้ | เป็นภาพสำคัญที่สุดของขั้นนี้แต่ดูรายละเอียดไม่ได้ | แตะรูปเพื่อเปิด lightbox (ใช้ HistoViewer หรือ img เต็มจอ) | S–M | room/page.js:604-611 |
| มี 3 จังหวะต่อกันก่อนเริ่มเล่น: walk-in ประมาณ 3.7 วินาที + TIME LIMIT 2.5 วินาที (ข้ามไม่ได้) + Record | ช้า โดยเฉพาะตอนเล่นซ้ำ | ข้าม TIME LIMIT ได้ หรือรวมเป็นบรรทัดเดียวบน Record ("You have 6:00 — timer starts when you begin the exam") | S | room/page.js:149-153,409-429 |
| timer เริ่มนับตั้งแต่ splash ซึ่งอยู่ก่อนอ่าน Record | เวลาอ่านประวัติถูกนับด้วย ทำให้ผู้เล่นรีบข้ามประวัติ (เป็นการ reasoning ที่ไม่ดี) | เริ่มนับเมื่อกด "Begin exam" | S | room/page.js:151,229 |
| เวลา "6:00" ฮาร์ดโค้ดไว้ 3 ที่ (splash, `GameTimer minutes=6`, `TOTAL_SEC` ใน diagnosis) | แก้ที่หนึ่งแล้วอีกที่ไม่เปลี่ยนตาม | ใช้ค่าเดียวจาก `game_config` | S | room:426, GameTimer:8, diagnosis:26 |
| hotspot ใช้ `left: 46%/17%, top: 41%` ของ **viewport** แต่พื้นหลังใช้ `cover` | บนจอแนวตั้งรูปถูก crop เหลือแค่กลางภาพ วงกลมจึงลอยอยู่ผิดที่ ไม่ตรงประตู X-RAY | คำนวณตำแหน่งจากพิกัดในรูปผ่าน helper ที่ใช้คณิตแบบ object-fit cover หรือบนมือถือแสดงเป็นปุ่มรายการแทน | M | room/page.js:442-458 |
| hotspot มีแค่ไอคอนกับ "Tap here!" ไม่มีชื่อห้อง (มี class `.hs-label` อยู่แล้วแต่ไม่ได้ใช้) | ไม่รู้ว่าวงไหนคือห้องอะไร | ใส่ `<span class="hs-label">X-Ray Room</span>` | S | room/page.js:443,454 |
| HUD dock: 4 ไอคอน ขนาด 34px ไม่มีข้อความกำกับ (มีแค่ `title` ซึ่งบนมือถือไม่แสดง) และจุดแดงไม่มีคำอธิบาย | tap target เล็ก และไอคอน Quests (checkbox) กับ Evidence (clipboard) แยกจากกันยาก | ปุ่ม 44px พร้อม label เล็กใต้ไอคอน (desktop) และ `aria-label` | S | globals.css:567-587, room:351-368 |
| บนมือถือของลอยหลายชิ้นทับกัน: dock ซ้ายบน + hint bubble (`left: 96`) + coin/timer ซ้ายล่าง + coach กลางล่าง (`94vw`) | บังฉากและบังกันเอง | coach ใต้ 600px ให้เป็น bottom sheet และย้าย coin/timer ขึ้นไปเป็นแถบบน | M | room:351,376,400,679 |

### 2.7 X-ray room: jigsaw → quiz **[จากโค้ด]**
| ปัญหา | ทำไมสำคัญ | วิธีแก้ | Effort | ไฟล์ |
|---|---|---|---|---|
| **Jigsaw กว้าง 480×540 ตายตัว** และพิกัดทุกชิ้นเป็นค่าคงที่ | บนจอ 390px กล่องล้นจอ ชิ้นด้านขวาหรือถาดถูกตัด อาจเล่นไม่จบ | วัดความกว้างจริงแล้ว `transform: scale(k)` ทั้งกล่อง และหาร pointer delta ด้วย k | S–M | XrayJigsaw.jsx:7-13,109 |
| ใช้ได้แค่การลาก ไม่มี feedback เมื่อวางผิด (ชิ้นค้างอยู่ตรงที่ปล่อย) | ใช้กับคีย์บอร์ดไม่ได้ และผู้เล่นไม่รู้ว่าวางผิด | โหมดแตะชิ้นแล้วแตะช่อง + ชิ้นที่วางผิดเด้งกลับถาด | M | XrayJigsaw.jsx:80-96 |
| **`.lab-split` เป็น `position: fixed; align-items: center` ไม่มี overflow** | บนมือถือ film (312px) + ป้าย + quiz (~420px) สูงเกินจอ ส่วนบนและล่างถูกตัด รวมถึงปุ่ม Confirm | `overflow-y: auto; align-items: safe center` | S | globals.css:283-287 |
| quiz ที่ไม่มี `explain` ไปข้อต่อไปเองใน 0.9 วินาที | อ่านไม่ทันว่าข้อไหนถูก | แสดงปุ่ม Next ทุกครั้ง | S | Quiz.jsx:38-43 |
| ตัวเลือกไม่มีตัวอักษร A/B/C/D และสถานะถูก/ผิดใช้อักขระ `✓ ✗` + สีเป็นหลัก | การอ้างถึงตัวเลือกและการอ่านสถานะด้วยตาทำได้ยากขึ้น | ใส่ badge A–D และไอคอน SVG check/cross | S | Quiz.jsx:84-86 |
| ป้าย "answer" ตัวขาวบน `#2bd67b` (1.9:1) และ lockHint `#e08a00` (2.6:1) | ไม่ผ่าน AA | พื้น `#15803d` และใช้ amber เข้มขึ้น | S | Quiz.jsx:86,100 |
| PatientReaction ("Oh no…", "That makes sense!") ตอนทำ quiz X-ray/histo | ในเรื่องผู้ป่วยไม่ได้อยู่ในห้อง lab และประโยคสุ่มไม่ได้ช่วยการเรียนรู้ | ใช้ reaction เฉพาะหน้า Diagnosis/Treatment (ตอนที่หมอคุยกับคนไข้) | S | room/page.js:580 |

### 2.8 Microscope Lab: labeling → quiz → fullscreen **[จากโค้ด]**
| ปัญหา | ทำไมสำคัญ | วิธีแก้ | Effort | ไฟล์ |
|---|---|---|---|---|
| feedback ดีมาก: ถูกแล้วล็อกเขียว ผิดแล้วกล่องสั่น พร้อม progress bar และปุ่ม gated ที่มีข้อความชัด ("Label every box to continue") | — | เก็บไว้ ใช้เป็นแบบให้ jigsaw | — | — |
| ใช้ได้แค่การลาก (pointer) | ใช้กับคีย์บอร์ดไม่ได้ และลากบนมือถือเล็กๆ ยาก | แตะ chip เพื่อเลือก แล้วแตะกล่อง (state `selected`) | M | HistoMatchOverlay.jsx:103-114 |
| บนมือถือสไลด์ 16:9 กว้าง ~360px สูง ~200px แต่กล่องป้ายกว้างขั้นต่ำ 58px และตัวอักษร 14px | กล่องทับกันและบังจุดสำคัญของสไลด์ | ใต้ 600px ให้กล่องบนสไลด์เป็นแค่หมายเลข 1, 2, 3 และย้ายช่องคำตอบมาเป็นรายการใต้ภาพ | M | HistoMatchOverlay:179-210 |
| หัวข้อเป็น gradient ฟ้าไปม่วง `#7a5cf0` | สีนอกพาเลต | ใช้สี token เดียว | S | HistoMatchOverlay:145 |
| `zoom-lure`, `guide-hand`, `guide-bob` วนไม่หยุด | รบกวนสายตาตอนอ่านโจทย์ | หยุดหลังผู้เล่น interact ครั้งแรก | S | globals.css:605,669-673 |

### 2.9 Overlay ทั่วไป: Quests / Evidence Log / Modal **[จากโค้ด]**
| ปัญหา | ทำไมสำคัญ | วิธีแก้ | Effort | ไฟล์ |
|---|---|---|---|---|
| Evidence Log empty state เขียนว่า "talk to the patient" ซึ่งเกมไม่มีฟีเจอร์คุยกับผู้ป่วยแล้ว และส่วน HISTORY CLUES ก็มาจาก flow เก่า | ข้อความไม่ตรงกับสิ่งที่ผู้เล่นทำได้ | "No evidence yet — start the clinical exam." | S | EvidenceLog.jsx:22 |
| finding ของ X-ray/histo ก่อนทำ quiz แสดงเป็นการ์ดว่างๆ | ผู้เล่นเข้าใจว่าเป็นบั๊ก | ใส่ placeholder "Interpretation unlocks after the quiz" พร้อมไอคอนแม่กุญแจ | S | EvidenceLog.jsx:33 |
| มี overlay 3 ระบบ (Modal.jsx / blue board / fixed div) ที่ใช้ backdrop 3 สี, ปุ่ม × 4 ขนาด (30/32/44px) และไม่มี `role="dialog"` หรือ focus trap | ดูไม่เป็นชุดเดียวกัน และใช้กับคีย์บอร์ดหรือ screen reader ไม่ได้ | ให้ทุก overlay ใช้ `Modal.jsx` (มี Esc อยู่แล้ว) เพิ่ม `aria-modal` + focus trap และใช้ปุ่มปิด 44px ขนาดเดียว | M | Modal.jsx, room/page.js, PatientRecord |
| รายการใน Quest เป็น `<div onClick>` | ใช้คีย์บอร์ดไม่ได้ | เปลี่ยนเป็น `<button>` | S | QuestPanel.jsx:85 |
| ไม่มี `:focus-visible` ทั้งแอป (มีแค่ `.opd-input:focus`) | คนที่ใช้คีย์บอร์ดไม่รู้ว่าโฟกัสอยู่ที่ไหน | กฎกลาง `:focus-visible{outline:3px solid var(--opd-ink);outline-offset:2px}` | S | globals.css |

### 2.10 Diagnosis + Treatment (`app/play/[id]/diagnosis/page.js`) **[จากโค้ด]**
| ปัญหา | ทำไมสำคัญ | วิธีแก้ | Effort | ไฟล์ |
|---|---|---|---|---|
| ต้องเปิด Patient File และ Evidence Log ทีละ modal | ทำ reasoning จริงไม่ได้ เพราะต้องเห็นหลักฐานพร้อมกันตอนวินิจฉัย | **Evidence board**: ภาพย่อ clinical / X-ray / histo + 1 บรรทัด finding อยู่ข้างช่องคำตอบ (desktop 2 คอลัมน์, มือถือเป็นแถบเลื่อนแนวนอน) แตะเพื่อขยาย | M | diagnosis:373-437 |
| ตอบผิดแล้วได้แค่ "✗ Not quite — Correct diagnosis: X" | ไม่มีส่วนที่สอน | เพิ่ม "Why" 2–3 บรรทัดต่อเคส (ช่องใหม่ใน admin หรือใช้ `description`) | S–M | diagnosis:418-423 |
| treatment โผล่เองหลัง 1.5 วินาทีพร้อม animation เด้ง | ยังอ่านผลวินิจฉัยไม่ทัน | ใช้ปุ่ม "Continue to treatment ▸" และ fade ธรรมดา | S | diagnosis:138-143,441 |
| hint "Review your clues!" มี `hint-nudge` วนตลอด และตำแหน่ง `left: 96` ทับฉากบนมือถือ | เคลื่อนไหวตลอดและบังฉาก | เล่น 2 รอบแล้วหยุด และซ่อนบนมือถือ (ใช้จุดแดงแทน) | S | diagnosis:338-345 |

### 2.11 Result (`diagnosis` phase report) **[จากโค้ด]**
| ปัญหา | ทำไมสำคัญ | วิธีแก้ | Effort | ไฟล์ |
|---|---|---|---|---|
| มี breakdown คะแนนครบแล้ว (ดี) แต่ไม่มีให้ทบทวนว่าข้อไหนผิด | อาจารย์จะถามว่าเรียนรู้อะไรหลังเล่นจบ | ส่วน **Case review** แบบพับได้: ทุกข้อ quiz แสดงคำตอบของเรา คำตอบที่ถูก และ explain (เก็บคำตอบลง sessionStorage ตอนตอบ) | M | diagnosis:514-526, Quiz.jsx |
| star-pop และ report-in เด้ง, คะแนนนับขึ้น 0.9 วินาที | ขัดกับสิ่งที่คุณชอบ | fade + scale 0.98 → 1 แบบไม่ overshoot | S | diagnosis:441,458,475 |
| Teaching Point เป็นกล่องเส้นประท้ายการ์ด และจะแสดงเฉพาะเมื่อ admin กรอกไว้ | สาระสำคัญที่สุดของเคสถูกวางไว้ต่ำที่สุด | ย้ายขึ้นไปใต้คะแนน และทำเป็นการ์ดเด่น | S | diagnosis:521-526 |
| มีฟังก์ชัน `starCount()` ที่ไม่ได้ใช้ | dead code | ลบ | S | diagnosis:29 |

### 2.12 ความสม่ำเสมอทั้งแอป
- **ปุ่ม:** ระบบ `.opd-btn btn-play/btn-2/btn-sm` ใช้กันทั่วแอป (ดี) แต่ลูกศร ▸ ◂ × ✓ ✗ ยังเป็น**อักขระข้อความ** ซึ่งผิดกฎ "SVG icons only" แบบกว้างๆ ควรทำ `<Icon name="chevron">` กลางไว้ใช้ร่วมกัน
- **เงาและขอบ:** การ์ดใช้ขอบ 2px, 3px และ 6px สีขาว และมีเงา 6 สูตร ถ้าทำ Neo-Brutalist จะเหลือสูตรเดียว (`3px solid #111` + `4px 4px 0 #111`)
- **Backdrop:** `rgba(59,42,68)` (ม่วงเก่า), `rgba(8,28,52)`, `rgba(40,28,55)` ควรเป็น token เดียว `--opd-scrim`

---

## 3. คำแนะนำเรื่องตัวละคร: **เลือก 2D (`Character2D.jsx`)**

ผลจากการเปิด `/dev/characters` บนมือถือ **[เห็นจริง]**:

| เกณฑ์ | 2D cutout puppet | 3D procedural / GLB |
|---|---|---|
| ตรงกับภาพอ้างอิง | **ตรงเกือบ 100%** เพราะตัดชิ้นจาก A-pose จริง หน้าทั้ง 7 mood มาจาก PNG ชุดเดียวกัน | procedural ใกล้เคียงแต่หน้าแบนและสีซีด แขนเป็นทรงกระบอก กระเป๋าผ้ากันเปื้อนกลายเป็นวงเล็บ `[ ]` ส่วน GLB ต้องจ่าย Meshy (~฿256) และ AI mesh ทำ blend shape สีหน้าไม่ได้ |
| เข้ากับ Neo-Brutalist | **ดี** ภาพมีเส้นขอบเข้มอยู่แล้ว ใส่กรอบดำและเงาแข็งรอบ bust ได้ทันที | toon shading ขัดกับสไตล์ flat และเงาแข็ง |
| ประสิทธิภาพบนมือถือ | **CSS ล้วน ~100 KB** ไม่ใช้ JS ทุกเฟรม | three.js + R3F ราว 600 KB+ (gzip ~180 KB) ใช้ WebGL กินแบตเตอรี่ และเสี่ยงบนมือถือเครื่องเก่า |
| งานเพิ่มผู้ป่วยใหม่ | ภาพ A-pose + หน้า 7 PNG (ทำแบบเดียวกับเคส 1) แล้วรัน `scripts/build_puppet.py` + เพิ่ม 1 บล็อกใน `lib/characters.js` **ใช้ราว 1–2 ชม./ตัว** | procedural ต้องจูนพาเลตและทรงผมทีละตัว และหน้ายังเพี้ยน ส่วน GLB ต้องจ่ายเงินและ rig ทุกตัว |

ตัวละครช่วยหรือรบกวน:
- **ช่วย:** walk-in ตอนเปิดเคสช่วยสร้างเรื่อง ใบหน้า worried บน Record ทำให้รู้สึกว่านี่คือคนไข้จริง และ bust ใน Result (happy/sad) ปิดเรื่องได้ดี
- **รบกวน:** reaction ระหว่าง quiz ในห้อง lab (ผู้ป่วยไม่ได้อยู่ในห้องนั้น), ท่าทาง idle วนไม่หยุด, และตัวอักษร 30px ในกรอบคำพูดบนมือถือที่ใหญ่เกินไป

สิ่งที่ควรทำต่อ:
1. ใช้ 2D เป็นทางหลัก ส่วน 3D ให้คงไว้แค่ในหน้า dev lab (ตอนนี้ไม่ได้อยู่ใน bundle ของเกมอยู่แล้ว) หรือลบ `Character3D/GLB/toon` และ dependency `three` ทิ้งเมื่อแน่ใจ
2. เขียนสูตรเพิ่มผู้ป่วยใหม่เป็นขั้นตอนใน `docs/` ได้แก่ ขนาดภาพ, ชื่อไฟล์ mood, การรันสคริปต์ และ `emptyRoom`
3. ลด motion: idle ใช้แค่หายใจ ไม่ใช้ sway ส่วน reaction ใช้แค่หน้า diagnosis และกรอบคำพูดให้มี `font: clamp(16px, 4.5vw, 24px)`
4. ทำ "frame" แบบ Neo-Brutalist สำหรับ bust (ขอบ 3px #111 + เงาแข็ง) ให้เข้ากับธีมใหม่

---

## 4. แผนแก้ตามลำดับ

### Quick wins (≤ 30 นาทีต่อข้อ)
| # | งาน | แก้ข้อ |
|---|---|---|
| Q1 | กฎกลาง `:focus-visible` + กฎ reduced-motion ทั้งแอป (`animation-iteration-count: 1`) | 1.5 |
| Q2 | สลับสีที่ไม่ผ่าน AA เป็น token (เทา `#6d6577`, amber เข้ม, เขียว `#15803d`, ฟ้าเข้ม `#1f5fa8` สำหรับตัวอักษรเล็ก) | 1.5 |
| Q3 | Patient Record และ Clinical findings เรียงแนวตั้งใต้ 640px | 1.1 |
| Q4 | ปุ่มที่มีข้อความ "Begin exam ▸" / "File to Evidence ▸" แทนแท็บ ▸ และ × | 1.2 |
| Q5 | `.lab-split` เลื่อนจอได้ (`overflow-y: auto; align-items: safe center`) | 1.1 |
| Q6 | Home: `min(440px, …)` + การ์ดโปรไฟล์ไม่ทับปุ่มบนมือถือ, Leaderboard คอลัมน์ไม่บีบชื่อ | 1.1 |
| Q7 | Quiz: badge A–D, Next ทุกข้อ, ไอคอน SVG check/cross | 2.7 |
| Q8 | เอา easing แบบเด้ง (10 จุด) ออก ใช้ ease-out | 0, 1.3 |
| Q9 | ข้อความ Evidence Log (empty state + placeholder "unlocks after the quiz") | 2.9 |
| Q10 | HUD ปุ่ม 44px + label, hotspot มีชื่อห้อง | 2.6 |
| Q11 | timer: ค่าเดียว, เริ่มนับตอนกด Begin exam, ข้าม splash ได้ | 2.6 |

### Medium
| # | งาน | Effort |
|---|---|---|
| M1 | Jigsaw responsive (scale) + โหมดแตะชิ้นแล้วแตะช่อง + ชิ้นผิดเด้งกลับ | M |
| M2 | hotspot ผูกกับพิกัดในรูป (หรือเป็นปุ่มรายการบนมือถือ) | M |
| M3 | Histo labeling: แตะเพื่อเลือก + layout มือถือแบบรายการหมายเลข | M |
| M4 | **Evidence board** บนหน้า Diagnosis | M |
| M5 | **Case review** บน Result + "Why" เมื่อวินิจฉัยผิด | M |
| M6 | รวม overlay ทั้งหมดเข้า `Modal.jsx` (dialog, Esc, focus trap) | M |
| M7 | Coach และ HUD บนมือถือ (bottom sheet, ไม่ทับกัน) | M |

### Large
| # | งาน | หมายเหตุ |
|---|---|---|
| L1 | **Re-theme Neo-Brutalist**: tokens ใหม่ (`--opd-accent: #710193`, `--opd-ink: #111`, `--opd-border: 3px solid`, `--opd-shadow-hard: 4px 4px 0`), เปลี่ยน Fredoka เป็น IBM Plex Sans, เอา gradient ออก, ทำ `.opd-btn` / `.opd-card` / `Modal` ใหม่ แล้ว inline style ที่เหลือจะได้ค่าใหม่ผ่าน `var()` | 2–3 วัน ต้องเปลี่ยนค่า inline style ที่ฮาร์ดโค้ดสี (`rgba(31,95,168…)`) หลายร้อยจุด |
| L2 | **ระบบ IP** (ถ้ายังต้องการ): รูปฟรี ส่วนรายงานเขียน (clinical / X-ray / histo interpretation) ต้องกด "Reveal report — 2 IP" โดยแสดงราคาก่อนกด และแสดง IP คงเหลือใน HUD | ต้องตัดสินใจเรื่อง game design ก่อน |
| L3 | **Differential diagnosis**: ให้เลือก 3 โรคที่สงสัยจากรายการก่อน แล้วค่อยพิมพ์ final diagnosis และให้คะแนนส่วนนี้แยก | เพิ่มคุณค่าทางการเรียนรู้มากที่สุดในสายตาอาจารย์ |
| L4 | Character pipeline 2D สำหรับเคส 2–7 + ลบ 3D | 1–2 ชม./ตัว + ½ วันทำเอกสาร |

---

## 5. ทางเลือกแผน

| แผน | ทำอะไร | เวลาโดยประมาณ |
|---|---|---|
| **A. มือถือ + ความชัดเจนก่อน** | Q1–Q11 + M1, M2 | ~1.5 วัน |
| **B. A + คุณค่าการเรียนรู้** ⭐ แนะนำ | A + M4 (Evidence board) + M5 (Case review + Why) + M6 | ~3 วัน |
| **C. B + Re-theme Neo-Brutalist** | B + L1 + M3 + M7 | ~5–6 วัน |
| **D. Re-theme อย่างเดียว** | L1 + Q8 | ~2–3 วัน (ยังเล่นบนมือถือไม่จบเคส) |

**เหตุผลที่แนะนำ B:** ตอนนี้นักศึกษาส่วนใหญ่จะเล่นบนมือถือแต่ยังเล่นไม่จบเคส ส่วนอาจารย์จะดูว่าเกม "สอน reasoning" หรือไม่ ซึ่ง Evidence board และ Case review ตอบโจทย์นี้ตรงที่สุด ส่วน re-theme (L1) เป็นงานใหญ่ที่แตะเกือบทุกไฟล์ ควรทำหลังจาก layout นิ่งแล้ว เพื่อไม่ต้องแก้ซ้ำสองรอบ

---

## สถานะการแก้ (Plan B) — 2026-12-05

ทำแล้ว (ยังไม่ commit):
- **Q1–Q11 quick wins**
  - contrast tokens (`--opd-muted`, `--opd-amber-text`, `--opd-ok`, `--opd-bad`)
  - ตัด bounce easing ทุกจุด
  - `:focus-visible` และ reduced-motion
  - tap target 44px
  - HUD caption
  - Login, Loader (1.1s และหยุด RAF), Home profile บนมือถือ
  - Stages: มี teaser และบอกเหตุผลที่ล็อก
  - Leaderboard บนมือถือ
  - Evidence Log: empty state และ locked state
  - Quest panel: แถวเป็น `<button>`, กด Esc ปิดได้, จับ focus ไว้ใน panel
- **M1 Jigsaw**: scale ให้พอดีจอ และ tap-to-place
- **M2 Hotspots**: map ตาม cover-crop บนจอเล็กใช้ปุ่มแถบล่าง
- **M4 Evidence board** บนหน้า Diagnosis: การ์ด patient file และ finding และกดเปิด lightbox ได้
- **M5**
  - บล็อก "WHY" ใต้คำตอบ diagnosis
  - Teaching Point ย้ายขึ้นไปใต้คะแนน
  - Case review (`<details>`) แสดงคำตอบทุกข้อพร้อมเฉลยและคำอธิบาย
  - ปุ่ม "Continue to treatment ▸" แทนการสลับหน้าเองหลัง 1.5s
- **M6**: ใช้ `Overlay` และ `useDialogFocus` ร่วมกันใน Modal, PatientRecord, clinical paper, jigsaw, quiz intro, zoom, evidence lightbox

ยังไม่ได้ทดสอบ: หน้าเล่นจริงต้อง login ก่อน (เช็ก compile ได้ครบทุก route แล้ว)

# Character 3D — สถานะและปัญหา (Case 1 Patient)

อัปเดต: 2026-12-05 · อ้างอิงสเปก: [`character-model-spec.md`](character-model-spec.md)

## ทำเสร็จแล้ว
- ภาพอ้างอิงครบใน `docs/character-ref/` และไฟล์ตัดแยกใน `docs/character-ref/case1/`
  - `apose_front|side|back(_white).png` — A-pose 1024×1024
  - `calm, happy, worried, surprised, sad, angry, blink.png` — หน้า 512×512 พื้นโปร่งใส (ชื่อตรงกับ `mood` ในโค้ด)
  - `fx_sweat.png`, `fx_tear.png`, `prop_magnifier|tablet|laptop|chair.png`
  - `_contact_sheet.png` — ภาพรวมทุกชิ้น
- สร้างโมเดลใน Meshy (image-to-3D) สำเร็จ ได้ textured mesh ท่า A-pose หน้าตาตรงชีต

## ปัญหา
1. **Meshy ล็อกการดาวน์โหลดไว้ให้แพ็กเกจเสียเงิน** (Starter ~฿256/เดือน) บัญชีฟรีสร้างได้แต่โหลดไฟล์ไม่ได้
2. บัญชีฟรีให้ license **CC BY 4.0** (สาธารณะ ต้องให้เครดิต) ถ้าจะใช้แบบ private หรือเชิงพาณิชย์ต้องจ่าย
3. AI image-to-3D ทำ blend shape สีหน้าไม่ได้ ต้องใช้วิธี B ในสเปก (สลับ texture หน้า) อยู่ดี

## ทางเลือก (ให้ Claude Code ประเมินและเสนอ)
| | วิธี | ค่าใช้จ่าย | ข้อดี | ข้อเสีย |
|---|---|---|---|---|
| A | **อัปเกรด `components/game/Character3D.jsx` (procedural three.js)** ให้ตรงชีต: สัดส่วน 2.5 หัว, พาเลตสเปกข้อ 2, ผ้ากันเปื้อน + สายไขว้ X + โบว์, ใช้ `case1/<mood>.png` เป็น face decal/texture แทนการวาดหน้าด้วย geometry | ฟรี | ควบคุมได้ 100%, ไฟล์เล็ก, `pose`/`mood` เดิมใช้ต่อได้, ไม่ติด license | หน้าตาเป็นทรงเรขาคณิต ไม่เนียนเท่า AI mesh |
| B | Image-to-3D ฟรีแบบ open-source (เช่น TRELLIS / Hunyuan3D บน Hugging Face Spaces) → GLB → rig ที่ Mixamo | ฟรี (ต้องตรวจ license ของแต่ละโมเดล) | ได้ mesh จริงจากภาพ `apose_front_white.png` | คุณภาพไม่แน่นอน, Space อาจคิวยาวหรือล่ม |
| C | สมัคร Meshy 1 เดือน โหลด `.fbx` ที่สร้างไว้แล้ว แล้วยกเลิก | ~฿256+ | โมเดลพร้อมแล้ว คุณภาพดี | เสียเงิน |

## คำขอถึง Claude Code
1. อ่าน `Character3D.jsx`, `lib/characters.js`, สเปก และภาพใน `docs/character-ref/case1/`
2. ประเมินว่าวิธี A ทำให้ตรงชีตได้แค่ไหน และเสนอแผนแก้ (ไฟล์ที่ต้องแก้, ขั้นตอน)
3. ถ้าทำวิธี A: คงชื่อ `pose` (idle, wave, nod, cheer, think, walk) และ `mood` (calm, happy, worried, surprised, sad, angry, blink) ตามเดิม
4. ออกแบบตัวโหลดให้รองรับ `public/models/case1_patient.glb` ในอนาคต (ถ้ามีไฟล์ให้ใช้ GLB ถ้าไม่มีให้ fallback เป็น procedural)

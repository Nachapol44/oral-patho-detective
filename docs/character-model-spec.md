# Character 3D Model Spec — Case 1 Patient

สเปกนี้ใช้สั่งสร้างโมเดล 3D ของคนไข้ Case 1 ให้ได้ "ถูกและครบ" ในรอบเดียว ใช้ได้ทั้งกับ **AI 3D generator** (Meshy / Tripo / Rodin) และ **นักปั้น 3D**
ชื่อทุกอย่างในหัวข้อ 6–8 (สีหน้า / ท่า / ของถือ) **ต้องตรงตัวอักษร** เพราะโค้ดเกมจะเรียกด้วยชื่อนั้น

- ภาพอ้างอิงหลัก (ใช้ชุดนี้ก่อน):
  - [`case1-apose-turnaround.png`](character-ref/case1-apose-turnaround.png) — A-pose หน้า / ข้าง / หลัง (ใช้ปั้น + ใส่ AI 3D)
  - [`case1-expressions.png`](character-ref/case1-expressions.png) — สีหน้า 7 แบบ + `tear` (ชื่อตรงตามข้อ 6)
  - [`case1-assets.png`](character-ref/case1-assets.png) — `sad` (ตาปิด), `fx_sweat`, `fx_tear`, props 4 ชิ้นตามข้อ 8
- ภาพอ้างอิงเดิม: [`docs/character-ref/case1-sheet.webp`](character-ref/case1-sheet.webp) (turnaround + expressions + sprites)
- ⚠️ สีในภาพ AI ต่างจากพาเลตเล็กน้อย → **ยึด hex ในข้อ 2 เป็นหลัก** และในภาพ turnaround สายไขว้ด้านหลังเป็นสีเขียว แต่ที่ถูกคือ **สีครีม `#FFF4E2`**
- ภาพในเกมเดิม: Supabase `image/patient/1_patient.png`
- โมเดลชั่วคราวในโค้ด (ไว้เทียบ): `components/game/Character3D.jsx` → ดูที่ `/dev/characters`

---

## 1. ตัวละคร

| หัวข้อ | ค่า |
|---|---|
| ชื่อในระบบ | `case1_patient` |
| บทบาท | คนไข้ในเกมนักสืบพยาธิวิทยาช่องปาก (ผู้หญิงวัยทำงาน) |
| บุคลิก | อ่อนโยน ขี้กังวลเล็กน้อย เป็นมิตร |
| สไตล์ | **Chibi anime, cel-shaded (toon)** สีเรียบ ไม่มีพื้นผิวสมจริง ไม่มีรูขุมขน/ผ้าลายละเอียด |
| สัดส่วน | หัวโต ประมาณ **2.5 หัว** ต่อความสูงทั้งตัว (ตามแถว "In-Game Sprites" ในชีต) |
| ทรงผม | ผมตรงสีน้ำตาล ยาวประบ่า **แสกกลาง** ผมม้าปัดสองข้าง ปลายงุ้มเข้าเล็กน้อย |
| ชุด | สเวตเตอร์คอกลมแขนยาวลายร่องสีครีม · ผ้ากันเปื้อนสีเขียวมิ้นต์ยาวถึงเข่า มีกระเป๋าหน้า สายสีครีมพาดไหล่ ไขว้ X ด้านหลัง ผูกโบว์ที่เอว · กางเกงขากว้างสีน้ำตาล · รองเท้าหุ้มส้นสีครีม |
| หน้า | ตาจุดดำมีไฮไลต์ขาว แก้มชมพูอ่อน จมูกเล็ก ปากเส้นบาง |

## 2. พาเลตสี (ใช้ค่านี้ตรงๆ)

| ส่วน | Hex |
|---|---|
| ผิว | `#FEE5CE` |
| แก้ม | `#F4A3A3` (โปร่ง ~55%) |
| ผม | `#8B5A3C` (เงา `#6E4128`) |
| สเวตเตอร์ | `#F2D6AA` |
| ผ้ากันเปื้อน | `#C5E6B5` |
| สายผ้ากันเปื้อน / รองเท้า | `#FFF4E2` |
| กางเกง | `#7B4A2B` |
| ตา / เส้นขอบ | `#2A2E3A` |
| ปาก (อ้า) | `#B8574A` |
| เหงื่อ / น้ำตา | `#9ED4F2` |

## 3. เรขาคณิต (Geometry)

- **Polycount: 8,000–15,000 triangles** (ห้ามเกิน 20k เพราะต้องเล่นบนมือถือ)
- Topology สะอาด มี edge loop รอบ ไหล่ ศอก ข้อมือ สะโพก เข่า คอ (ให้ขยับแล้วไม่ยุบ)
- **ท่าตั้งต้น: A-pose** (แขนกาง ~45°) หน้าตรง
- **แกน: Y-up, หันหน้าไปทาง +Z**, origin อยู่ **กลางระหว่างเท้าที่พื้น**
- หน่วยเมตร สูงรวม ~**1.2 m** (โค้ดจะปรับสเกลเอง แต่ห้าม scale ค้าง — Apply transforms ก่อน export)
- แยก mesh ได้ตามชื่อ: `body`, `hair`, `apron`, `eyes`, `brows`, `mouth` (ไม่บังคับ แต่ช่วยเรื่องสีหน้า)
- ผม: ทำเป็นก้อนแข็ง (ไม่ใช้ hair cards / strands)

## 4. วัสดุและพื้นผิว (Materials)

- **Base color อย่างเดียว** ไม่ต้องมี normal / roughness / metallic map (เกมใช้ toon shader)
- Texture atlas เดียว **1024×1024** (สูงสุด 2048) sRGB, PNG ฝังใน .glb
- หรือใช้ **vertex color / สีล้วนต่อ material** ได้เลย (ดีที่สุดสำหรับสไตล์นี้)
- ตั้งชื่อ material: `skin`, `hair`, `sweater`, `apron`, `strap`, `pants`, `shoes`, `eye`, `mouth`
- ไม่ต้องอบเงา (no baked lighting / AO) — เงาให้ shader ทำ

## 5. โครงกระดูก (Rig)

- Humanoid skeleton **ชื่อแบบ Mixamo** (`mixamorig:Hips`, `Spine`, `Spine1`, `Spine2`, `Neck`, `Head`, `LeftShoulder`, `LeftArm`, `LeftForeArm`, `LeftHand`, … ขา `LeftUpLeg`, `LeftLeg`, `LeftFoot`, `LeftToeBase` และฝั่ง Right)
- นิ้ว: มือแบบ mitten หรือ 3 นิ้ว + โป้ง ก็พอ
- **ไม่เกิน 4 bone influences ต่อ vertex**, ไม่เกิน 65 bones
- (ไม่บังคับ) กระดูกผม 2–4 ชิ้นสำหรับผมไหว: `hair_L`, `hair_R`, `hair_back`

## 6. สีหน้า (Expressions) — ต้องครบ 6 + กะพริบตา

ทำได้ 2 วิธี เลือกวิธีเดียว:

**A. Morph targets / blend shapes (แนะนำ)** — ชื่อต้องตรงนี้:

| ชื่อ | ลักษณะ (ตามแถว Expressions ในชีต) |
|---|---|
| `calm` | ยิ้มเล็กน้อย ตาเปิดปกติ (หน้าตั้งต้น) |
| `happy` | ตาปิดโค้ง ^ ^ ปากอ้ายิ้ม |
| `worried` | คิ้วด้านในยกขึ้น ปากเป็นคลื่น |
| `surprised` | ตาโตขึ้น คิ้วยกสูง ปากกลมรูป O |
| `sad` | ตาปิดโค้งลง คิ้วตก ปากคว่ำ |
| `angry` | คิ้วด้านในกดลง ปากคว่ำเล็กน้อย |
| `blink` | หลับตา (ใช้กะพริบอัตโนมัติ) |

**B. สลับ texture หน้า** — ทำภาพหน้า 7 แบบ (ชื่อเดียวกับตาราง) เป็น texture แยก ขนาด 512×512 พื้นโปร่งใส
→ ใช้วิธีนี้ถ้าสร้างด้วย AI เพราะ AI ทำ blend shape ไม่ได้
→ ครอปจาก `case1-expressions.png` (ใช้ `sad` จาก `case1-assets.png` แทน เพราะตาปิดตรงสเปกกว่า)
→ **ทำแล้ว (ทาง A):** `scripts/extract_face_decals.py` ตัดหน้า 7 แบบจาก `docs/character-ref/case1/` ไว้ที่ `public/characters/case1/face/` + `face.json` (ตอนนี้ `sad` ใช้ `sad_open_eyes.png` เพราะอ่านอารมณ์ชัดกว่าตอนตัวเล็ก)

**เอฟเฟกต์ประกอบ** (mesh แยก ซ่อนไว้ตั้งต้น): `fx_sweat` (หยดเหงื่อข้างแก้มซ้าย), `fx_tear` (น้ำตาใต้ตาซ้าย) — ภาพอ้างอิงใน `case1-assets.png`

## 7. ท่าทาง (Animations) — ชื่อ clip ต้องตรงนี้

- **30 fps, in-place** (ไม่เดินออกจากจุดเดิม / ไม่มี root motion)
- ท่าที่วน (loop) ต้องต่อเฟรมแรก–สุดท้ายเนียน

| Clip | ยาว | Loop | ลักษณะ |
|---|---|---|---|
| `idle` | 2–3 s | ✓ | ยืนหายใจ ตัวขยับขึ้นลงเบาๆ หัวเอียงนิดๆ |
| `wave` | 1.5 s | ✓ | ยกมือขวาโบก |
| `nod` | 1 s | ✓ | พยักหน้า 2 ครั้ง |
| `cheer` | 1.2 s | ✓ | ชูสองแขนเป็นรูป V กระโดดเบาๆ |
| `think` | 2 s | ✓ | มือขวาแตะคาง แขนซ้ายพับใต้ศอก |
| `walk` | 1 s | ✓ | เดินอยู่กับที่ แกว่งแขนสลับขา |
| `inspect` | 2 s | ✓ | ถือแว่นขยายส่องไปข้างหน้า (ใช้ `prop_magnifier`) |
| `tablet` | 2 s | ✓ | ถือแท็บเล็ตสองมือ มองจอ (ใช้ `prop_tablet`) |
| `run` | 0.8 s | ✓ | วิ่งอยู่กับที่ |
| `sit_laptop` | 2 s | ✓ | นั่งเก้าอี้พิมพ์แล็ปท็อป (ใช้ `prop_laptop`, `prop_chair`) |

(4 ท่าล่างไม่บังคับในรอบแรก — 6 ท่าบนต้องมี)

## 8. ของประกอบ (Props) — mesh แยก ซ่อนไว้ตั้งต้น

ภาพอ้างอิง: `case1-assets.png` (แถวล่าง)

| ชื่อ | ติดกับ | ลักษณะ |
|---|---|---|
| `prop_magnifier` | มือขวา | แว่นขยายกรอบทอง ด้ามไม้น้ำตาล |
| `prop_tablet` | มือขวา | แท็บเล็ตสีน้ำเงิน |
| `prop_laptop` | วางบนโต๊ะ | แล็ปท็อปสีเทา |
| `prop_chair` | พื้น | เก้าอี้ไม้เล็ก |

## 9. Export

- **ไฟล์: `case1_patient.glb`** (glTF 2.0 binary) — ฝัง texture, animation, morph targets ไว้ในไฟล์เดียว
- **ขนาด ≤ 3 MB** (เป้าหมาย ~1.5 MB) บีบอัดด้วย **Meshopt** เท่านั้น (`gltfpack -cc` หรือ `gltf-transform meshopt`) — ตัวโหลดในเกมยังไม่รองรับ Draco
- **ถ้าไม่มี morph targets หน้า** (เช่น โมเดลจาก AI): ต้องมี empty ชื่อ `face_anchor` ผูกกับกระดูกหัว วางที่จุดกลางหัว ขนาด scale ให้รัศมีหัว = 1 หน่วย หันหน้า +Z → เกมจะแปะหน้า 2D (`public/characters/case1/face/`) ไว้ที่จุดนี้เอง
- ไม่มี camera / light ในไฟล์
- ส่งไฟล์ต้นฉบับมาด้วย (`.blend` หรือ `.fbx`) เผื่อแก้ทีหลัง
- วางไฟล์ที่ `public/models/case1_patient.glb`

## 10. Checklist ตรวจรับ

- [ ] หน้าตา/สี/ชุด ตรงกับชีตทุกมุม (หน้า–ข้าง–หลัง: สายไขว้ X + โบว์ด้านหลัง)
- [ ] สูง ~1.2 m, Y-up, หันหน้า +Z, origin ที่เท้า, transforms applied
- [ ] Triangles ≤ 15k, ไฟล์ ≤ 3 MB
- [ ] สีหน้าครบ 7 ชื่อ (รวม `blink`) + `fx_sweat`, `fx_tear`
- [ ] Animation ครบ 6 ชื่อหลัก, 30 fps, in-place, loop เนียน
- [ ] ไหล่/ศอก/เข่า ไม่ยุบตอนขยับ
- [ ] ชื่อ material / mesh / clip ตรงตามสเปก

---

## Prompt สำเร็จรูป (คัดลอกไปใช้)

### A. AI image-to-3D (Meshy / Tripo / Rodin)
แนบ `case1-apose-turnaround.png` แบบ **multi-view** (ครอปเป็น 3 ภาพ: front / side / back) ถ้าเครื่องมือรับได้ทีละภาพ ให้ใช้ front แล้ววาง:

```
Chibi anime woman, full body, A-pose, front view. Straight brown shoulder-length hair with a center part and side-swept bangs. Cream ribbed long-sleeve crew-neck sweater, mint green knee-length apron with a front pocket and cream (not green) shoulder straps that cross in an X on the back with a bow at the waist, wide brown trousers, cream slip-on shoes. Big head (about 2.5 heads tall), dot eyes with white highlights, soft pink cheeks, small calm smile. Cel-shaded toon style, flat colors, no realistic texture, clean stylized game asset, symmetrical, low poly friendly.
```

Negative prompt (ถ้ามีช่อง):
```
realistic skin, photoreal, wrinkles, fabric noise, extra fingers, merged arms, open mouth, heavy shadows, baked lighting, base platform
```

ตั้งค่า: Art style = **Cartoon / Stylized**, Topology = **Quad**, Target polycount ≈ **12k**, Texture = **1024**, PBR = **off**

จากนั้น:
1. **Auto-rig** ในตัวเครื่องมือ หรืออัปโหลด .fbx ไปที่ Mixamo → เลือกท่า Idle / Waving / Head Nod Yes / Cheering / Thinking / Walking (ติ๊ก *In Place*) → ดาวน์โหลด แล้วเปลี่ยนชื่อ clip ให้ตรงตารางข้อ 7
2. สีหน้า: AI ทำ blend shape ไม่ได้ → ใช้ **วิธี B (สลับ texture หน้า)** หรือส่งต่อให้นักปั้นทำใน Blender

### B. ส่งงานให้นักปั้น 3D (ไทย)
```
ขอโมเดล 3D ตัวละคร chibi สำหรับเว็บเกม (three.js) ตามไฟล์สเปก character-model-spec.md และภาพ character sheet ที่แนบ
ส่งมอบ: case1_patient.glb (≤3MB, ≤15k tris, Y-up หันหน้า +Z, rig แบบ Mixamo)
ต้องมี: morph targets 7 ชื่อ (calm, happy, worried, surprised, sad, angry, blink), animation 6 ท่า (idle, wave, nod, cheer, think, walk) 30fps in-place, props แยก mesh ซ่อนไว้
สไตล์ toon/cel-shaded สีเรียบตามพาเลตในสเปก ไม่ต้องมี PBR map
แนบไฟล์ต้นฉบับ .blend มาด้วย
```

---

## เมื่อได้ไฟล์แล้ว (ฝั่งโค้ด)

วางไฟล์ที่ `public/models/case1_patient.glb` แล้วบอกว่า "ได้ glb แล้ว"
→ ผมจะเพิ่มตัวโหลด GLB ให้ `Character3D` เลือกใช้ไฟล์โมเดลถ้ามี และใช้โมเดลแบบประกอบจากโค้ดเป็น fallback ถ้าไม่มี
ชื่อ `pose` / `mood` ในโค้ด (`lib/characters.js`) ตรงกับชื่อ clip / morph target ในสเปกนี้แล้ว

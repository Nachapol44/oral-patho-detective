-- ===========================================================================
-- Seed ข้อมูล 2 เคส (ตรงกับ seed ในเครื่อง) — รันหลัง schema.sql
-- ⚠ แทนที่ <PROJECT> ใน image_url ด้วย ref โปรเจกต์ Supabase ของคุณ
--    และอัปโหลดไฟล์ภาพไปที่ bucket "medical-images" ตาม path ที่อ้างถึง
-- ===========================================================================

-- ── CASE 001 — Pleomorphic Adenoma ─────────────────────────────────────────
insert into public.cases
  (id, title, region, difficulty, starting_ip, patient_code, patient_line1,
   chief_complaint, history, diagnosis_options, correct_diagnosis,
   correct_diagnosis_label, explanation, refs)
values (
  'case-001-pleomorphic-adenoma',
  'ก้อนโตช้าที่เพดานปาก', 'ต่อมน้ำลาย (Salivary Gland)', 'ปานกลาง', 100,
  'PT-0451', 'ผู้ป่วยหญิง อายุ 45 ปี',
  'มีก้อนบวมบริเวณเพดานปากโตช้า ๆ มาประมาณ 1 ปี ไม่เจ็บ ไม่มีแผล',
  '["ปฏิเสธประวัติสูบบุหรี่/ดื่มสุรา","ไม่มีไข้ ไม่มีน้ำหนักลด","ก้อนค่อย ๆ โตขึ้นช้า ๆ ไม่เคยมีอาการเจ็บ"]',
  '[{"value":"","label":"— เลือกการวินิจฉัยขั้นสุดท้าย —"},{"value":"pleomorphic_adenoma","label":"Pleomorphic Adenoma"},{"value":"mucoepidermoid_carcinoma","label":"Mucoepidermoid Carcinoma"},{"value":"adenoid_cystic_carcinoma","label":"Adenoid Cystic Carcinoma"},{"value":"necrotizing_sialometaplasia","label":"Necrotizing Sialometaplasia"},{"value":"palatal_abscess","label":"Palatal Abscess"}]',
  'pleomorphic_adenoma', 'Pleomorphic Adenoma',
  'การวินิจฉัยที่ถูกต้องคือ Pleomorphic Adenoma เนื้องอกต่อมน้ำลายชนิดไม่ร้ายแรงที่พบบ่อยที่สุด มักพบที่เพดานแข็งด้านข้าง เบาะแสคือก้อนโตช้า ไม่เจ็บ ขอบเขตชัด ไม่ลุกลามกระดูก ร่วมกับ duct-like structures ปะปนกับ myoepithelial cells ใน chondromyxoid stroma',
  '["WHO Classification of Head and Neck Tumours (5th ed.), IARC — Pleomorphic adenoma","Cawson''s Essentials of Oral Pathology and Oral Medicine (9th ed.)","Neville et al. — Oral and Maxillofacial Pathology (4th ed.)"]'
) on conflict (id) do nothing;

insert into public.evidence (case_id, type, label, sublabel, cost, image_url, caption, finding, sort) values
('case-001-pleomorphic-adenoma','clinical','Clinical Examination','ดูขอบเขต พื้นผิว และคลำก้อน',10,
 'https://<PROJECT>.supabase.co/storage/v1/object/public/medical-images/case-001/clinical.jpg',
 'ก้อนที่เพดานแข็งด้านข้าง ผิวเยื่อบุปกติ',
 'ก้อนเดี่ยวบริเวณ hard palate ด้านข้าง ~2 ซม. ผิวปกติ ขอบเขตชัด คลำแข็งยืดหยุ่น เคลื่อนไหวได้ ไม่เจ็บ',1),
('case-001-pleomorphic-adenoma','radiographic','Radiographic Findings','Panoramic / CBCT',20,
 'https://<PROJECT>.supabase.co/storage/v1/object/public/medical-images/case-001/radiograph.jpg',
 'ไม่พบการละลายของกระดูก',
 'ไม่พบการทำลายกระดูก เห็นเงาเนื้อเยื่ออ่อนหนาตัวเหนือเพดานแข็ง ขอบเขตชัด ไม่ลุกลามกระดูก',2),
('case-001-pleomorphic-adenoma','microscopic','Microscopic Lab','ส่องสไลด์หา Key Histological Features',30,
 'https://<PROJECT>.supabase.co/storage/v1/object/public/medical-images/case-001/histo.jpg',
 'H&E — duct-like structures + myoepithelial cells ใน chondromyxoid stroma',
 'พบ duct-like structures ปะปนกับ myoepithelial cells ยื่นเข้าไปใน chondromyxoid stroma',3)
on conflict (case_id, type) do nothing;

insert into public.microscopic_hotspots (case_id, x, y, radius, feature, sort) values
('case-001-pleomorphic-adenoma',34,38,12,'Duct-like structures',1),
('case-001-pleomorphic-adenoma',63,52,12,'Myoepithelial cells',2),
('case-001-pleomorphic-adenoma',48,74,13,'Chondromyxoid stroma',3);

insert into public.supporting_evidence (case_id, id, text, correct, sort) values
('case-001-pleomorphic-adenoma','e1','ก้อนโตช้า ไม่เจ็บ (พฤติกรรม benign)',true,1),
('case-001-pleomorphic-adenoma','e2','ขอบเขตชัด เคลื่อนไหวได้ ไม่ลุกลามกระดูก',true,2),
('case-001-pleomorphic-adenoma','e3','Duct-like structures',true,3),
('case-001-pleomorphic-adenoma','e4','Myoepithelial cells ใน chondromyxoid stroma',true,4),
('case-001-pleomorphic-adenoma','d1','Multilocular (soap-bubble) radiolucency',false,5),
('case-001-pleomorphic-adenoma','d2','Palisading basal nuclei',false,6),
('case-001-pleomorphic-adenoma','d3','พบการลุกลามทำลายกระดูกชัดเจน',false,7)
on conflict (case_id, id) do nothing;

-- ── CASE 002 — Ameloblastoma ───────────────────────────────────────────────
insert into public.cases
  (id, title, region, difficulty, starting_ip, patient_code, patient_line1,
   chief_complaint, history, diagnosis_options, correct_diagnosis,
   correct_diagnosis_label, explanation, refs)
values (
  'case-002-ameloblastoma',
  'ก้อนบวมที่ขากรรไกรล่าง', 'เนื้องอกจากเซลล์สร้างฟัน (Odontogenic)', 'ยาก', 100,
  'PT-0762', 'ผู้ป่วยชาย อายุ 32 ปี',
  'มีก้อนบวมแข็งบริเวณมุมขากรรไกรล่างด้านขวา โตช้า ๆ มาหลายเดือน ไม่ค่อยเจ็บ',
  '["สังเกตเห็นใบหน้าด้านขวาบวมขึ้นช้า ๆ","ไม่มีอาการชาริมฝีปาก ไม่มีไข้","ฟันบริเวณนั้นเริ่มโยกเล็กน้อย"]',
  '[{"value":"","label":"— เลือกการวินิจฉัยขั้นสุดท้าย —"},{"value":"ameloblastoma","label":"Ameloblastoma"},{"value":"okc","label":"Odontogenic Keratocyst (OKC)"},{"value":"dentigerous_cyst","label":"Dentigerous Cyst"},{"value":"cgcg","label":"Central Giant Cell Granuloma"},{"value":"ameloblastic_fibroma","label":"Ameloblastic Fibroma"}]',
  'ameloblastoma', 'Ameloblastoma',
  'การวินิจฉัยที่ถูกต้องคือ Ameloblastoma เนื้องอกจากเซลล์สร้างฟันชนิดไม่ร้ายแรงแต่ลุกลามเฉพาะที่ พบบ่อยที่ขากรรไกรล่าง molar-ramus ภาพรังสีคลาสสิกคือ multilocular soap-bubble ร่วมกับ cortical expansion และ root resorption ภาพ histo คือ palisading basal nuclei ที่มี reverse polarity ล้อมรอบ stellate reticulum-like network',
  '["WHO Classification of Head and Neck Tumours (5th ed.), IARC — Ameloblastoma","Cawson''s Essentials of Oral Pathology and Oral Medicine (9th ed.)","Neville et al. — Oral and Maxillofacial Pathology (4th ed.)"]'
) on conflict (id) do nothing;

insert into public.evidence (case_id, type, label, sublabel, cost, image_url, caption, finding, sort) values
('case-002-ameloblastoma','clinical','Clinical Examination','ดูขอบเขต พื้นผิว และคลำก้อน',10,
 'https://<PROJECT>.supabase.co/storage/v1/object/public/medical-images/case-002/clinical.jpg',
 'การขยายตัวของกระดูกขากรรไกร',
 'พบการขยายตัวของกระดูกขากรรไกรล่าง (bony hard expansion) บริเวณ body/ramus ด้านขวา ฟันโยกเล็กน้อย ไม่มีอาการชา',1),
('case-002-ameloblastoma','radiographic','Radiographic Findings','Panoramic / CBCT',20,
 'https://<PROJECT>.supabase.co/storage/v1/object/public/medical-images/case-002/radiograph.jpg',
 'Multilocular radiolucency แบบ soap-bubble',
 'รอยโรคโปร่งรังสีหลายช่อง soap-bubble/honeycomb ขยายกระดูก มี root resorption ของฟันข้างเคียง',2),
('case-002-ameloblastoma','microscopic','Microscopic Lab','ส่องสไลด์หา Key Histological Features',30,
 'https://<PROJECT>.supabase.co/storage/v1/object/public/medical-images/case-002/histo.jpg',
 'H&E — palisading basal nuclei + stellate reticulum-like network',
 'ameloblast-like cells เรียงตัวขอบ palisading นิวเคลียส reverse polarity ล้อมรอบ stellate reticulum-like network',3)
on conflict (case_id, type) do nothing;

insert into public.microscopic_hotspots (case_id, x, y, radius, feature, sort) values
('case-002-ameloblastoma',38,44,13,'Palisading basal nuclei (reverse polarity)',1),
('case-002-ameloblastoma',60,58,14,'Stellate reticulum-like network',2);

insert into public.supporting_evidence (case_id, id, text, correct, sort) values
('case-002-ameloblastoma','e1','Multilocular (soap-bubble) radiolucency',true,1),
('case-002-ameloblastoma','e2','Cortical expansion + root resorption',true,2),
('case-002-ameloblastoma','e3','Palisading basal nuclei (reverse polarity)',true,3),
('case-002-ameloblastoma','e4','Stellate reticulum-like network',true,4),
('case-002-ameloblastoma','d1','Duct-like structures + myoepithelial cells',false,5),
('case-002-ameloblastoma','d2','Chondromyxoid stroma',false,6),
('case-002-ameloblastoma','d3','ไม่พบการเปลี่ยนแปลงของกระดูกเลย',false,7)
on conflict (case_id, id) do nothing;

# ผลวิเคราะห์ Feedback รวมทุกเวอร์ชัน (Final)

> Issue: #277 (sub-issue ของ #278) · ผู้วิเคราะห์: @SunanthidaPhaengbao · ผู้ตรวจ: @Tatdanai6609611964
> ตรวจกับโค้ดบน `main` ที่ commit `4ffc8ed` เมื่อ 2 ธ.ค. 2569 · ฉบับก่อนหน้า: [V2](v2-feedback-analysis.md), [V3](v3-feedback-analysis.md), [V4](v4-feedback-analysis.md)

**สถานะ:** ✅ แก้แล้ว (PR merge อยู่บน `main` หรืออ่านโค้ดแล้วยืนยันได้) · ❌ ยังไม่แก้ (อ่านโค้ดบน `main` แล้วยืนยันได้) · 🔸 ยืนยันได้บางส่วน · ⏳ ยังไม่มีผล
**คำตัดสิน:** **แก้ก่อนส่ง** · **ข้อจำกัด** (เขียนลง Final Report ผ่าน #282) · **ไม่ทำ** (มีเหตุผลกำกับ) · **นอก 4.x** (มี issue ของตัวเองแล้ว)
**ศัพท์:** "4.x" คือ sub-issue แก้ตาม Feedback ของ #278 (แผน #264) · "D-1 หยุดแก้โค้ด" มาจาก `docs/working-agreement.md` §10.1 ข้อ 13

---

## 1. สรุป

- Feedback ที่รวบรวมได้มาจาก comment ใน issue, รีวิว PR และเอกสาร `docs/reviews/` ตั้งแต่ V3-FB ถึง V7 ข้อที่แก้แล้วมี PR merge อยู่บน `main` ทุกข้อ (§3) ส่วนข้อที่ยังเปิดอยู่มี 30 ข้อ (§2)
- **ยังไม่มีผลทดสอบรวม** เอกสารนี้จึงยังไม่ครบตาม AC ของ #277
  - #274 มีชุด test case 60 ข้อ และผล baseline บนระบบชั่วคราว ([comment](https://github.com/KaylahJin/CS361-Project/issues/274#issuecomment-7287584500)) แต่ยังไม่ได้ทดสอบเต็มบนระบบจาก #273
  - #276 (ผู้ใช้นอกทีม) ยังไม่มีผล และยังไม่ได้กำหนดผู้ทดสอบ
  - #272 (D-2) โพสต์ผลแค่ส่วน #262 (BLOCKED, ผ่าน 5/6) ส่วน #268 และ #271 ยังไม่มีผล
  - เมื่อมีผลจาก #274 และ #276 ต้องเพิ่มเป็นข้อใหม่ในเอกสารนี้ **ห้ามเติมผลแทนเด็ดขาด**
- ข้อที่เสนอให้ **แก้ก่อนส่ง** มีข้อเดียวคือ F01 (`npm run db:load` พัง) และต้องได้ข้อยกเว้น D-1 จากทีมก่อน ข้อที่เหลือเสนอให้บันทึกเป็นข้อจำกัด เพราะเป็นงานแก้โค้ดในวันที่หยุดแก้โค้ดแล้ว (§4)

---

## 2. Feedback ที่ยังเปิดอยู่

### 2.1 การติดตั้งและสร้างระบบใหม่

| ID | Feedback | ที่มา | สถานะบน `main` | คำตัดสิน | เหตุผล |
|---|---|---|---|---|---|
| F01 | `npm run db:load` รันไม่ได้ เพราะ `infra/load-db.sh` มี syntax error ในลูป `apply_v3_migration` (ไม่มีคำสั่งรันในลูปและไม่มี `done`) | [#226 Pawit 30 พ.ย.](https://github.com/KaylahJin/CS361-Project/issues/226#issuecomment-7287583564) | ❌ `bash -n` ไม่ผ่านที่บรรทัด 159 · ผ่านที่ `bced0e1^1` แต่ไม่ผ่านตั้งแต่ merge #166 (`bced0e1`) จนถึง `4ffc8ed` · CI ไม่ได้ตรวจ shell script จึงยังขึ้นเขียว | **แก้ก่อนส่ง** (ต้องได้ข้อยกเว้น D-1) | คู่มือ `docs/terraform-setup-guide.md` ขั้น 4 สั่งให้รันคำสั่งนี้ ทำให้ #273 สร้างระบบใหม่ตามคู่มือไม่ได้ และ #285 ต้องใช้คำสั่งนี้เตรียมข้อมูล demo ถ้าทีมไม่ให้ข้อยกเว้น ให้บันทึกเป็นข้อจำกัดพร้อมวิธีเลี่ยง (รัน `psql` ทีละไฟล์ตามที่ Pawit ทำได้) |
| F02 | `npm run verify:auth` ยิงทุก route เป็น GET รวมถึง route ที่เป็น POST, PATCH และ DELETE จึงได้ 404 จาก API Gateway แทน 401 หรือ 403 | [#226 Pawit 30 พ.ย.](https://github.com/KaylahJin/CS361-Project/issues/226#issuecomment-7287583564) | ❌ `infra/verify-auth.mjs:69` ตัด method ออกจาก route key และ `fetch` ที่บรรทัด 93 ไม่ส่ง method · `route-policy.mjs` มี route ที่ไม่ใช่ GET 10 route (บรรทัด 22–35) | **ข้อจำกัด** | เป็นเครื่องมือตรวจ ไม่ใช่โค้ดของระบบ และ D-1 หยุดแก้โค้ดแล้ว ผลของ route ที่ไม่ใช่ GET จากสคริปต์นี้ใช้เป็นหลักฐานไม่ได้ ส่วน route อย่าง `POST /coop-plans` ที่มี `GET /coop-plans` อยู่ด้วยอาจผ่านด้วยเหตุผลที่ผิด |
| F03 | #226 ยังไม่ปิด และ AC "สมาชิกที่ไม่ได้เขียนคู่มือทำตามได้" ยังไม่ติ๊ก แม้ Pawit ทำตามคู่มือบนบัญชีใหม่แล้ว | [#226](https://github.com/KaylahJin/CS361-Project/issues/226#issuecomment-7287583564) | 🔸 ทำตามได้ถึง `terraform apply` และ `verify:api/roles/scope` ผ่าน แต่ติด F01 และ F02 | **นอก 4.x** | ปิด #226 ได้หลังผลของ F01 ชัด |
| F04 | ต้องแก้ `my_ip_cidr` เองทุกครั้งที่ IP เปลี่ยน, credential ของ Learner Lab หมดอายุราว 4 ชม. และ Terraform state อยู่บนเครื่องคนเดียว | [#222 audit](https://github.com/KaylahJin/CS361-Project/issues/222#issuecomment-6711349100) | ✅ ยืนยันว่ายังเป็นแบบนี้ (เป็นข้อจำกัดของสภาพแวดล้อม) | **ข้อจำกัด** | เป็นข้อจำกัดของ AWS Learner Lab |
| F05 | ยังไม่มีผลสร้างระบบใหม่ตั้งแต่ศูนย์ (#273) และผลทดสอบรวม (#274, #275) | #273, #274 | ⏳ | **นอก 4.x** | มี issue ของตัวเองแล้ว ถ้าทำไม่ทัน 3 ธ.ค. ให้ #282 เขียนว่า Not Run |

### 2.2 Architecture และความปลอดภัย

| ID | Feedback | ที่มา | สถานะบน `main` | คำตัดสิน | เหตุผล |
|---|---|---|---|---|---|
| F06 | RDS เปิด `publicly_accessible = true` | [รีวิว #166](https://github.com/KaylahJin/CS361-Project/pull/166), [#260](https://github.com/KaylahJin/CS361-Project/issues/260#issuecomment-7167223287) | ❌ `infra/terraform/rds.tf:15` (Security Group รับเฉพาะ lambda-sg กับ IP `/32` ตาม #260) | **ข้อจำกัด** | ต้องใช้ `psql` จากเครื่องนักพัฒนา และ Learner Lab ไม่มีทางเข้าแบบอื่น โดย #258 รับ trade-off นี้ไว้แล้ว |
| F07 | `my_ip_cidr` รับ CIDR กว้างถึง `/0` ซึ่งเคยมี rule `0.0.0.0/0` บนพอร์ต 5432 มาแล้ว | [#261 แผน](https://github.com/KaylahJin/CS361-Project/issues/261#issuecomment-7167224153), [รีวิว #217](https://github.com/KaylahJin/CS361-Project/pull/217) | ❌ regex ที่ `infra/terraform/variables.tf:58` รับ `/\d{1,2}` | **ข้อจำกัด** (ถ้า #261 ไม่ merge ก่อน 3 ธ.ค.) | เป็นงานของ #261 ซึ่งยังไม่มี PR และ D-1 หยุดแก้โค้ดแล้ว |
| F08 | RDS ไม่มี automated backup และ PITR | [#260](https://github.com/KaylahJin/CS361-Project/issues/260#issuecomment-7167223287) | ❌ `rds.tf` ไม่ได้ตั้ง `backup_retention_period` และตั้ง `skip_final_snapshot = true` | **ข้อจำกัด** (ถ้า #261 ไม่ merge) | ข้อมูลใน dev สร้างใหม่จาก seed ได้ ไม่มีข้อมูลจริง |
| F09 | Lambda อาจเปิด connection เกินที่ RDS รับได้ (pool 5 ต่อ context และไม่จำกัด concurrency) โดยยังไม่ได้วัด `max_connections` จาก RDS จริง | [#260](https://github.com/KaylahJin/CS361-Project/issues/260#issuecomment-7167223287), [#261](https://github.com/KaylahJin/CS361-Project/issues/261#issuecomment-7167224153) | ❌ `infra/lambda/companies/db.mjs:16` `MAX_CONNECTIONS = 5` และ `lambda.tf` ไม่มี `reserved_concurrent_executions` | **ข้อจำกัด** (ถ้า #261 ไม่ merge) | ภาระระดับวิชาไม่ถึงเพดานราว 16 context ที่คำนวณไว้ใน #260 |
| F10 | เว็บบน S3 website endpoint เป็น HTTP ไม่มี TLS, ทุก Lambda ใช้ LabRole ร่วมกัน, RDS อยู่ AZ เดียวและไม่เข้ารหัส storage | [#257](https://github.com/KaylahJin/CS361-Project/issues/257), [#258](https://github.com/KaylahJin/CS361-Project/issues/258), [#283](https://github.com/KaylahJin/CS361-Project/issues/283#issuecomment-7287794137) | ✅ ยืนยันว่ายังเป็นแบบนี้ (`rds.tf` ไม่มี `multi_az` และ `storage_encrypted`) | **ข้อจำกัด** | Learner Lab ไม่มี CloudFront (#258) และไม่ให้สร้าง IAM role (`V5-01-infra-audit.md` §6 ข้อ 1) ส่วน Multi-AZ มีค่าใช้จ่าย ทั้งหมดถูกรับเป็น trade-off ใน #258 แล้ว |
| F11 | ตรวจ signature `%PDF` เฉพาะฝั่งหน้าเว็บ ถ้าเรียก API ตรงจะข้ามการตรวจนี้ได้ | [รีวิว #216](https://github.com/KaylahJin/CS361-Project/pull/216) | ❌ `attachmentRules.mjs` ตรวจแค่นามสกุล `.pdf` กับ content type | **ข้อจำกัด** | bucket เป็น private และเปิดไฟล์ได้เฉพาะผู้มีสิทธิ์ผ่าน presigned URL 300 วินาที ความเสียหายจึงจำกัด |
| F12 | URL ของ API Gateway อยู่ในเอกสาร benchmark | [#242](https://github.com/KaylahJin/CS361-Project/issues/242#issuecomment-6875564763), [รีวิว #245](https://github.com/KaylahJin/CS361-Project/pull/245) | 🔸 สคริปต์ใน `scripts/benchmark/` รับ URL จาก argument/env แล้ว แต่ `docs/evidence/v6-01-employers-baseline/procedure.md:25` ยังมี URL | **ไม่ทำ** | ไม่ใช่ credential และ route ส่วนตัวทุก route อยู่หลัง JWT |

### 2.3 ฟีเจอร์และ FR

| ID | Feedback | ที่มา | สถานะบน `main` | คำตัดสิน | เหตุผล |
|---|---|---|---|---|---|
| F13 | Dashboard FR9 (#266) ยังไม่อยู่บน `main` และ #267 (สถานประกอบการ ภาระงาน แนวโน้ม) ยังไม่เริ่ม | [#283](https://github.com/KaylahJin/CS361-Project/issues/283#issuecomment-7287794137), [รีวิว #291](https://github.com/KaylahJin/CS361-Project/pull/291) | ⏳ PR #291 ยัง OPEN (Pawit แจ้งว่าแก้ตามรีวิวแล้ว 30 พ.ย. แต่ยังไม่มี re-review) | **นอก 4.x** | อยู่ใน #268 ถ้าไม่ merge ก่อน 3 ธ.ค. ให้เขียนว่า FR9 ทำได้บางส่วน |
| F14 | Import FR10 ยังไม่ atomic เพราะ script เดิม commit ทีละแถวและข้ามแถวที่พัง | [#270](https://github.com/KaylahJin/CS361-Project/issues/270#issuecomment-7138739119) | ⏳ PR #292 ยัง OPEN | **นอก 4.x** | อยู่ใน #271 ถ้าไม่ merge ให้เขียนเป็นข้อจำกัดของ FR10 |
| F15 | สถานะ deadline ใน CSV export ใช้วันที่ตาม UTC แต่รายการแผนใช้ Asia/Bangkok ทำให้ช่วง 00:00–06:59 น. นับวันคลาดไป 1 วัน | [รีวิว #289](https://github.com/KaylahJin/CS361-Project/pull/289) | ❌ `exportCoopPlans.mjs:61–67` ใช้ `toISOString()` | **ข้อจำกัด** | ผู้รีวิวระบุว่าไม่ block และ D-1 หยุดแก้โค้ดแล้ว |
| F16 | ไม่มีหน้าแก้เกณฑ์ GPA และจำนวนรับรายรอบ (TC-P5-01 BLOCKED) | [#184](https://github.com/KaylahJin/CS361-Project/issues/184#issuecomment-6556057745) | ❌ `src/pages/Periods.tsx` ดูได้อย่างเดียว และไม่มี route เขียน periods | **ข้อจำกัด** | ตั้งค่าได้ผ่าน migration/SQL และ API ใช้เกณฑ์รายรอบถูกต้องแล้ว (#184 ผ่าน 22/22) |
| F17 | Admin ไม่มีหน้าจัดการบัญชีและ role | [#181](https://github.com/KaylahJin/CS361-Project/issues/181#issuecomment-6530795788), V3 F14 | ❌ ไม่มีหน้านี้ใน `src/pages/` | **ข้อจำกัด** | จัดการผ่าน `seed-app-users.sh` ได้ และไม่กระทบ flow หลัก |
| F18 | RT2 กรณี `REJECTED` เป็น Not Run เพราะไม่มี endpoint ไหนตั้งสถานะนี้ | [#195](https://github.com/KaylahJin/CS361-Project/issues/195#issuecomment-6733434221) | ✅ ยืนยันว่าไม่มี handler ตั้ง `REJECTED` (มีแค่ใน list ของตัวกรองและ export) | **ไม่ทำ** | เป็นสถานะเดิมจาก V2 ส่วน workflow ปัจจุบันใช้ `NOT_ELIGIBLE` / `NOT_SELECTED` |
| F19 | อาจารย์ที่เปิดแผนที่ไม่ได้ดูแลเห็นข้อความ 403 เรื่อง role แทน "ไม่ใช่นักศึกษาในที่ปรึกษา" | [#189](https://github.com/KaylahJin/CS361-Project/issues/189#issuecomment-6734033371) | ❌ `src/pages/CoopPlans.tsx:262` | **ข้อจำกัด** | เป็นแค่ถ้อยคำ เพราะ backend ปฏิเสธสิทธิ์ถูกต้องแล้ว |
| F20 | ตอนส่งแผนกลับให้แก้ อาจารย์ใส่ได้แค่ข้อความอิสระ ยังระบุไม่ได้ว่าช่องไหนต้องแก้ | [#181](https://github.com/KaylahJin/CS361-Project/issues/181#issuecomment-6530795788) | ❌ | **ไม่ทำ** | เป็นฟีเจอร์ใหม่ อยู่นอกขอบเขตก่อนส่ง |
| F21 | ข้อมูลบริษัทและตำแหน่งเป็นประกาศปี 2567–2568, ข้อมูลตำแหน่งมีหลายชุด และบางตำแหน่งผูกกับรหัสบริษัทที่ยังไม่ยืนยัน | [#193](https://github.com/KaylahJin/CS361-Project/issues/193#issuecomment-6686212871), V3 F16, F29 | ❌ `src/constants/dataContext.ts:10`, `infra/migrate/build-positions-seed.mjs:84` | **ข้อจำกัด** | ข้อมูลตั้งต้นเป็นแบบ static และอยู่นอก flow แผนสหกิจ |

### 2.4 ประสิทธิภาพ (V6)

| ID | Feedback | ที่มา | สถานะบน `main` | คำตัดสิน | เหตุผล |
|---|---|---|---|---|---|
| F22 | ยังไม่มีผล After และค่าใช้จ่ายของ V6-04 และรายงานผล V6 ย้ายไป #279 | #241, #242 | ⏳ PR #290 ยัง OPEN | **นอก 4.x** | อยู่ใน #279 ถ้าไม่ทัน ให้เขียนส่วนที่ขาดเป็นข้อจำกัด |
| F23 | ข้อจำกัดของผลวัด: V6-03 วัด 5 รอบแทน 30, S2/S4 หลังปรับช้ากว่าเดิมเพราะ network, cold start มีแค่ 2 ครั้ง และยังไม่ได้แก้ต้นทุนการ sort ตาม collation | [#239](https://github.com/KaylahJin/CS361-Project/issues/239#issuecomment-7108288237), [#240](https://github.com/KaylahJin/CS361-Project/issues/240#issuecomment-6914654785), `v6-01…/report.md` §11 | ✅ ยืนยันว่ายังเป็นแบบนี้ตามรายงานบน `main` | **ข้อจำกัด** | เป็นข้อจำกัดของการวัด ไม่ใช่บั๊ก |
| F24 | ข้อเสนอที่ไม่ block ของสคริปต์ benchmark (environment hardcode, ไม่พิมพ์ status เมื่อได้ 500, รันซ้ำแล้วเขียนต่อท้าย warm-up) | [รีวิว #245](https://github.com/KaylahJin/CS361-Project/pull/245) | ⏳ ไม่ได้ตรวจ | **ไม่ทำ** | เป็นเครื่องมือ ไม่กระทบผลที่บันทึกไว้แล้ว |

### 2.5 หลักฐานการทดสอบและกระบวนการ

| ID | Feedback | ที่มา | สถานะ | คำตัดสิน | เหตุผล |
|---|---|---|---|---|---|
| F25 | หลายกรณีมีแค่ผล automated test ไม่มีผลบนระบบจริง: TC1 live retest, REL5 Not Run, TC2 ผ่านบางส่วน, API live ของ #229 Not Run, resubmission live ของ #179 ไม่ได้รันซ้ำ และภาพหน้าจอของ #189 กับ #195 ไม่ได้แนบ | [#191](https://github.com/KaylahJin/CS361-Project/issues/191#issuecomment-6853631221), [#229](https://github.com/KaylahJin/CS361-Project/issues/229#issuecomment-6765018153), [#179](https://github.com/KaylahJin/CS361-Project/issues/179#issuecomment-6853654035), #189, #195 | ✅ ยืนยันจาก thread | **ข้อจำกัด** | ทำย้อนหลังไม่ทันแล้ว จึงเขียนตามจริงว่าหลักฐานเป็น automated test |
| F26 | ใน #180 TC-P1-05 (รายการ 9 ข้อของ F15) และ TC-P1-07 (ติดตั้งบนเครื่องใหม่) เป็น Not Run และ issue ปิดโดยไม่มีรายการ 9 ข้อนั้น | [#180](https://github.com/KaylahJin/CS361-Project/issues/180#issuecomment-6853642484) | 🔸 test ที่ล้มในวันนั้นแก้แล้วด้วย #253 และ CI ที่ `4ffc8ed` ผ่าน แต่รายการ 9 ข้อยังไม่มี | **ข้อจำกัด** | ส่วน F03 แสดงว่ามีคนติดตั้งบนบัญชีใหม่แล้วเมื่อ 30 พ.ย. |
| F27 | ตารางสรุปใน #154 ยังเขียนว่า P5 NOT TESTED แต่ช่อง Final QA ติ๊กครบ | [#154](https://github.com/KaylahJin/CS361-Project/issues/154#issuecomment-6927072585) | 🔸 ผล P5 มาทีหลังใน [#184](https://github.com/KaylahJin/CS361-Project/issues/184) (23 พ.ย.) | **ไม่ทำ** | ใช้ผลของ #184 แทน และอ้างใน report ตามลำดับเวลาจริง |
| F28 | issue ที่ปิดแล้วแต่ AC ยังไม่ติ๊กหรือไม่มีบันทึกการรีวิว: #190, #194, #218, #219, #224, #236 | dump ของแต่ละ issue | ✅ ยืนยันจาก issue | **ข้อจำกัด** (ด้านกระบวนการ) | ไม่แก้ย้อนหลัง ส่วนการเก็บกวาดอยู่ใน #287 |
| F29 | ผลทดสอบรวมและผลจากผู้ใช้นอกทีมยังไม่มี (ดู §1) | #272, #274, #276 | ⏳ | รอผล | เพิ่มเป็นข้อใหม่เมื่อมีผล |
| F30 | คำตอบ Grill ที่รับโดยไม่มีคนค้าน (#257 ข้อ 2, 6 และ #258 ข้อ 3, 7) ยังไม่ได้อัปเดตใน body ของ issue | [#257](https://github.com/KaylahJin/CS361-Project/issues/257), [#258](https://github.com/KaylahJin/CS361-Project/issues/258) | ✅ body ยังเขียนว่า "รอคำตอบ" | **นอก 4.x** | เป็นงานของเจ้าของ #257/#258 ตอนปิด issue ไม่ใช่การแก้ระบบ |

---

## 3. Feedback ที่แก้แล้ว

ทุกแถวตรวจด้วย `git merge-base --is-ancestor` แล้วว่า merge commit ของ PR อยู่บน `main` ที่ `4ffc8ed` **แต่ไม่ได้ทดสอบซ้ำบนระบบจริง**

| Feedback | ที่มา | แก้ใน | ตรวจเพิ่ม |
|---|---|---|---|
| ปุ่ม เมนู และฟอร์มที่ไม่ตรง role (#185–#187, #201–#203) | [#181](https://github.com/KaylahJin/CS361-Project/issues/181#issuecomment-6530795788), [#182](https://github.com/KaylahJin/CS361-Project/issues/182#issuecomment-6560056387) | #196, #215 | – |
| รีเฟรชแล้วเด้งกลับหน้าแรก #200 (รวม V2 F12) | #182 | #214 | – |
| แนบไฟล์ช้า #198 และไฟล์ข้อความที่เปลี่ยนนามสกุลเป็น .pdf ผ่าน #199 | #182 | #213, #216 | ฝั่ง backend ยังไม่ตรวจ → F11 |
| หน้ารายละเอียดไม่แสดง role ของผู้พิจารณา #227 (TC-ST2-03) | [#179](https://github.com/KaylahJin/CS361-Project/issues/179#issuecomment-6558577478) | #228 | – |
| ตัวกรองสถานะตอบ 400 กับสถานะใหม่ #229 | #193, #189 | #230 | `VALID_STATUSES` มี `ENDORSED`…`NOT_SELECTED` ครบ |
| `schema.sql` ไม่ตรงกับ migration และ import เขียนทับด้วย NULL (TC-P5-07/08) | [#184](https://github.com/KaylahJin/CS361-Project/issues/184#issuecomment-6853649133) | #244 | `schema.sql` มีตาราง V3 ครบทั้ง 3 ตาราง |
| CI บน `main` แดงหลัง #232/#233 (#252) | #252 | #253 | CI ที่ `4ffc8ed` ผ่าน |
| วงเล็บไม่ปิดใน `lambda.tf` (#255) | [รีวิว #235](https://github.com/KaylahJin/CS361-Project/pull/235) | #235 | วงเล็บครบ 11/11 แต่**ไม่ได้รัน** `terraform validate` เพราะเครื่องนี้ไม่มี terraform |
| รายงาน audit V5-01 ผิด 7 จุด | [#222](https://github.com/KaylahJin/CS361-Project/issues/222#issuecomment-6734044907) | #231 | – |
| `sync-env` ไม่ส่งค่า Cognito, ไม่ได้รัน `npm ci` ก่อน zip Lambda | #222 audit | #234 | – |
| bucket ไฟล์แนบ: ตรวจสิทธิ์ LabRole, encryption, CORS | [รีวิว #235](https://github.com/KaylahJin/CS361-Project/pull/235) | #235 | – |
| ข้อรีวิว V4-03 (ตัวกรองรอบ, refresh หลังยื่น, error/retry, ป้าย deadline) | [รีวิว #197](https://github.com/KaylahJin/CS361-Project/pull/197) | #197 | – |
| ข้อรีวิวสคริปต์และเอกสาร benchmark V6-01 | [#238](https://github.com/KaylahJin/CS361-Project/issues/238#issuecomment-7110370417) | #245, #246, #247 | ข้อที่ไม่ block → F24 |
| เรียก `GET /companies` ซ้ำและโหลดโลโก้ทั้งหมด (คอขวด V6-02) | [#239](https://github.com/KaylahJin/CS361-Project/issues/239#issuecomment-7108288237) | #251 | – |
| หนึ่งนักศึกษามีได้หนึ่งแผนต่อรอบ (V2 F15) | v2-feedback-analysis | `v3_01_upgrade.sql:66` และ #209 (`v3_05` นับผลคัดเลือกด้วย) | – |

**ยังไม่นับว่าแก้แล้ว:** ข้อรีวิวของ #291 (สถานะสุดท้ายในคิวรี overdue, ป้าย "รอตรวจ" กับ "ยังไม่ส่ง", การ์ดบนมือถือ) ผู้เขียนแจ้งว่าแก้แล้วเมื่อ 30 พ.ย. แต่ PR ยังไม่ merge และยังไม่มี re-review → F13

---

## 4. ข้อเสนอ 4.x (ร่าง ยังไม่เปิด issue)

**ข้อจำกัดของเวลา:** ส่ง Final Report 3 ธ.ค. และพรีเซนต์ 4 ธ.ค. ตาม §10.1 ข้อ 13 วัน D-1 หยุดแก้โค้ด ถ้านับ D เป็นวันส่ง report (3 ธ.ค.) วันนี้ (2 ธ.ค.) คือ D-1 จึงเสนอเฉพาะงานที่ทำทันจริง และมีงานแก้โค้ดแค่ข้อเดียวซึ่งต้องได้ข้อยกเว้นจากทีมก่อน ทุกข้อต้องมี issue รองรับก่อนเริ่ม

| 4.x | งาน | Feedback | เวลา | เงื่อนไข |
|---|---|---|---|---|
| 4.1 | แก้ `infra/load-db.sh` ให้ผ่าน `bash -n` และ `npm run db:load` รันจบบนฐานข้อมูลว่าง | F01 | 1.5 ชม. | ทีมต้องให้ข้อยกเว้น D-1 สำหรับไฟล์นี้ไฟล์เดียว และเจ้าของไฟล์เป็นคนแก้ ถ้าไม่ได้ข้อยกเว้นให้ตัดข้อนี้ทิ้ง แล้วใส่วิธีเลี่ยงไว้ใน 4.2 แทน |
| 4.2 | เพิ่มหัวข้อ "Known issues" ใน `docs/terraform-setup-guide.md`: ผลของ 4.1 หรือวิธีเลี่ยง, F02, F04 และลิงก์ไปที่ข้อจำกัดใน Final Report | F01, F02, F04 | 1.5 ชม. | แก้เอกสารอย่างเดียว ไม่แตะโค้ด |
| **รวม** | | | **3 ชม.** | ต่ำกว่ากรอบ 10 ชม. ใน #264 เพราะข้อที่เหลือเป็นงานแก้โค้ดที่ทำไม่ได้ใน D-1 |

**Assignee / Reviewer / Tester:** ให้ทีมกำหนดตอนเปิด issue (Reviewer หมุนตาม #278) ข้อ 4.1 ควรให้คนที่ไม่ได้แก้รัน `db:load` ซ้ำ เช่น @Pawit-Billamas ซึ่งเป็นคนเจอบั๊กและบอกไว้ว่าจะรันเช็กให้อีกรอบ เมื่อเปิด 4.x แล้วให้ปรับ estimate ของ #278 เป็น 4 + 3 = 7 ชม. และกำหนด Tester ของ #278 ตาม Task ของ #277

---

## 5. ข้อจำกัดสำหรับ Final Report

ส่วนนี้เขียนให้ #282 คัดไปใช้ได้ทันที เมื่อมีผลจาก #274 และ #276 แล้วต้องเพิ่มข้อ หรือลบข้อที่แก้ได้ทันออก

**สภาพแวดล้อมและการติดตั้ง**
- ระบบรันบน AWS Learner Lab ซึ่ง credential หมดอายุราว 4 ชม. และ Terraform state อยู่บนเครื่องของผู้ deploy คนเดียว ต้องแก้ `my_ip_cidr` เองเมื่อ IP เปลี่ยน (F04, #222)
- ⚠️ ใช้ข้อนี้เฉพาะเมื่อ 4.1 ไม่ได้ทำ: ณ วันส่ง `npm run db:load` รันไม่ได้เพราะ `infra/load-db.sh` มี syntax error ตั้งแต่ #166 ต้องรัน `psql` ทีละไฟล์แทน โดยวิธีนี้ทดลองแล้วบนบัญชีใหม่เมื่อ 30 พ.ย. (F01, #226)
- สคริปต์ `npm run verify:auth` ตรวจทุก route ด้วย GET ผลของ route ที่เป็น POST, PATCH และ DELETE จากสคริปต์นี้จึงใช้เป็นหลักฐานเรื่อง 401/403 ไม่ได้ (F02)

**Architecture และความปลอดภัย** (trade-off ที่ทีมรับไว้ใน #258)
- เว็บให้บริการผ่าน S3 website endpoint ซึ่งเป็น HTTP ส่วน API เป็น HTTPS เพราะ Learner Lab ไม่มี CloudFront (F10)
- RDS เปิด public access ไว้ให้ `psql` จากเครื่องนักพัฒนา และ Security Group จำกัดเฉพาะ Lambda กับ IP `/32` แต่ Terraform ยังไม่บังคับ `/32` (F06, F07)
- RDS อยู่ AZ เดียว ไม่เข้ารหัส storage และไม่มี automated backup ข้อมูลใน dev สร้างใหม่จาก seed ได้ (F08, F10)
- ยังไม่ได้วัด `max_connections` บน RDS จริง และยังไม่ได้จำกัด concurrency ของ Lambda (F09)
- ทุก Lambda ใช้ LabRole ร่วมกัน เพราะสร้าง IAM role แยกไม่ได้ (F10)
- การตรวจว่าไฟล์เป็น PDF จริงทำเฉพาะฝั่งหน้าเว็บ แต่ bucket เป็น private และเปิดไฟล์ได้ผ่าน presigned URL 300 วินาทีเท่านั้น (F11)

**ฟีเจอร์**
- ไม่มีหน้าแก้เกณฑ์และจำนวนรับรายรอบ และไม่มีหน้า Admin จัดการบัญชี ต้องทำผ่าน SQL/สคริปต์ (F16, F17)
- สถานะ deadline ใน CSV export นับวันตาม UTC จึงคลาดจากเวลาไทย 1 วันในช่วง 00:00–06:59 น. (F15)
- ข้อความ 403 ที่อาจารย์เห็นเมื่อเปิดแผนที่ไม่ได้ดูแลพูดถึง role ไม่ใช่การมอบหมาย แต่สิทธิ์ถูกปฏิเสธถูกต้อง (F19)
- ข้อมูลบริษัทและตำแหน่งเป็นประกาศปี 2567–2568 แบบ static (F21)
- ⚠️ ใช้ข้อนี้เฉพาะเมื่อ PR #291 / #292 ไม่ merge ก่อนส่ง: FR9 Dashboard และ FR10 Atomic Import ยังไม่อยู่ในระบบที่ส่ง (F13, F14)

**การทดสอบและการวัด**
- กรณี REJECTED ใน RT2 เป็น Not Run เพราะ workflow ปัจจุบันไม่มีขั้นที่ตั้งสถานะนี้ (F18)
- หลายกรณีใน V4 มีผลเป็น automated test เท่านั้น ไม่ได้ทดสอบซ้ำบนระบบจริง ได้แก่ TC1, REL5 และ API ของ #229 (F25, F26)
- ผลวัดประสิทธิภาพ V6 เป็น single-client concurrency 1 ผ่านอินเทอร์เน็ตไป `us-east-1`, cold start มีแค่ 2 ตัวอย่าง และ Before/After ของ V6-03 วัด 5 รอบ (F23)
- ⚠️ ยังไม่มีผล ให้เติมเมื่อมีผลจริงเท่านั้น: ผลทดสอบรวม FR1–FR10 บนระบบที่สร้างใหม่ (#274) และผลจากผู้ใช้นอกทีม (#276) ถ้าไม่มีผลก่อนส่ง ให้เขียนว่า Not Run พร้อมเหตุผล (F29)

**กระบวนการ**
- issue บางตัวถูกปิดโดย AC ยังไม่ติ๊กหรือไม่มีบันทึกการรีวิว (F28) และตารางสรุป QA ใน #154 ไม่ตรงกับผลที่ตามมาใน #184 (F27)

---

## 6. สิ่งที่เอกสารนี้ไม่ได้ตรวจ

- ไม่ได้ทดสอบบนระบบ AWS จริง ทุกสถานะในเอกสารนี้มาจากการอ่านโค้ดบน `main`, ประวัติ git และข้อความใน issue/PR
- ไม่ได้รัน `terraform validate` และ `npm test` บนเครื่องนี้ (ใช้ผล CI ของ `4ffc8ed`)
- ข้อ "แก้แล้ว" ใน §3 ยืนยันแค่ว่า PR merge แล้ว ไม่ได้ยืนยันพฤติกรรมของระบบ
- ไม่ได้ตรวจว่า `verify:roles` และ `verify:scope` ครอบคลุม route ที่ไม่ใช่ GET หรือไม่
- รายการ Feedback รวบรวมจาก issue และ PR ที่ระบุใน #277 รวมถึง issue ที่เกี่ยวข้องตั้งแต่ #125 ขึ้นไป แต่ไม่รวมการคุยนอก GitHub

## 7. อ้างอิง

- แผน: #264 (ข้อ 4), #277, #278 · Final Report: #282 · ทดสอบ: #272, #274, #275, #276
- [Working Agreement §10.1](../working-agreement.md) · [V7 Grill](https://github.com/KaylahJin/CS361-Project/issues/258)

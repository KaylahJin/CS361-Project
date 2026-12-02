# ผลวิเคราะห์ Feedback รวมทุกเวอร์ชัน (Final)

> **สรุป:** ต้องแก้ก่อนส่งข้อเดียวคือ `npm run db:load` (#293) ข้อที่มี PR เสร็จแล้วให้ merge ภายใน 2 ธ.ค. 12:00 ข้อที่เหลือบันทึกเป็นข้อจำกัดใน Final Report (§2) และไม่เปิด 4.x ใหม่ (§4)

Issue: #277 (sub-issue ของ #278) · ผู้วิเคราะห์: @SunanthidaPhaengbao · ผู้ตรวจ: @Tatdanai6609611964 · ตรวจกับ `main` ที่ `4ffc8ed` เมื่อ 2 ธ.ค. 2569 · ใช้ [ผลตัดสิน D-1 ใน #263](https://github.com/KaylahJin/CS361-Project/issues/263#issuecomment-7330016780) เป็นคำตัดสินของข้อที่เกี่ยวข้อง

## 1. คำตัดสิน

| คำตัดสิน | Feedback | ใคร | เมื่อไร |
|---|---|---|---|
| 🔧 **แก้ก่อนส่ง** | F01 `npm run db:load` รันไม่ได้ → #293 | @SunanthidaPhaengbao (รีวิว @Pawit-Billamas) | 2 ธ.ค. 12:00 |
| ✅ **merge งานที่เสร็จแล้ว** | F13 Dashboard #291 · F14 Atomic Import #292 · F22 V6-04 #290 · F31 V7 Overview #265 และหลักฐาน #288 | รีวิวตามผลตัดสิน D-1 | 2 ธ.ค. 12:00 |
| 🧪 **ทดสอบต่อ** | F05 สร้างระบบใหม่ + test 60 ข้อ (#273, #274) · F29 QA V7 (#272) | @KaylahJin, @Pawit-Billamas, @ruvcandyfruit | 2 ธ.ค. 18:00 (ไม่ทัน → ข้อจำกัด) |
| 📄 **ข้อจำกัด** | F02, F04, F06–F11, F15–F17, F19, F21, F23, F25, F26, F28 · F13 ส่วน #267 · F29 ส่วน #276 | @ruvcandyfruit (#281 รวมเล่ม) คัด §2 ไปวาง | 3 ธ.ค. 12:00 |
| ⛔ **ไม่ทำ** | F12, F18, F20, F24, F27 | – | – |
| ↪️ **ปิดตาม issue เดิม** | F03 ปิด #226 หลัง #293 merge · F30 อัปเดตผล Grill ใน #257/#258 | @KaylahJin · @SunanthidaPhaengbao | ก่อนปิดโปรเจกต์ (#287) |

**ยังไม่ครบ:** ผลของ #274 (ทดสอบเต็ม) และ #272 (ส่วน #268, #271) ยังไม่มี เมื่อมีผลให้เพิ่มเป็นข้อใหม่ **ห้ามเติมผลแทน** ส่วน #276 ตัดเป็นข้อจำกัดตามผลตัดสิน D-1

---

## 2. ข้อจำกัดสำหรับ Final Report (คัดไปวางได้ทันที)

> ข้อที่มีป้าย ⚠️ ให้เลือกใช้ตามผลจริง ณ วันส่ง

**สภาพแวดล้อมและการติดตั้ง**
- ระบบรันบน AWS Learner Lab ซึ่ง credential หมดอายุราว 4 ชั่วโมง Terraform state อยู่บนเครื่องของผู้ deploy คนเดียว และต้องแก้ `my_ip_cidr` เองเมื่อ IP เปลี่ยน
- สคริปต์ `npm run verify:auth` ส่งทุก route ด้วย GET ผลของ route ที่เป็น POST, PATCH และ DELETE จากสคริปต์นี้จึงใช้เป็นหลักฐานเรื่อง 401/403 ไม่ได้
- ⚠️ ถ้า #293 ไม่ merge: `npm run db:load` รันไม่ได้ตั้งแต่ #166 ต้องรัน `psql` ทีละไฟล์แทน ซึ่งทดลองแล้วบนบัญชีใหม่เมื่อ 30 พ.ย. 2569 (#226)
- ⚠️ ถ้า #273/#274 ไม่เสร็จ: การสร้างระบบใหม่ตั้งแต่ศูนย์อ้างผลวันที่ 30 พ.ย. 2569 (#226) ซึ่งผ่านถึง `terraform apply`, `verify:api`, `verify:roles` และ `verify:scope` แต่ยังไม่ได้ทดสอบ FR1–FR10 ครบบนระบบนั้น

**Architecture และความปลอดภัย** (trade-off ที่ทีมรับไว้ใน #258)
- เว็บให้บริการผ่าน S3 website endpoint ซึ่งเป็น HTTP ส่วน API เป็น HTTPS เพราะ Learner Lab ไม่มี CloudFront
- RDS เปิด public access เพื่อให้ใช้ `psql` จากเครื่องนักพัฒนาได้ Security Group จำกัดเฉพาะ Lambda กับ IP `/32` แต่ Terraform ยังไม่บังคับ `/32`
- RDS อยู่ AZ เดียว ไม่เข้ารหัส storage และไม่มี automated backup ข้อมูลใน dev สร้างใหม่จาก seed ได้
- ยังไม่ได้วัด `max_connections` บน RDS จริง และยังไม่ได้จำกัด concurrency ของ Lambda
- ข้อเสนอปรับ config ใน #261 (เปิด backup, บังคับ `/32`, ลด connection pool) มีหลักฐานจาก #288 แต่ไม่ได้ apply เพราะต้อง deploy บน Learner Lab ในวัน D-1 ซึ่งเสี่ยงทำระบบ demo พัง
- ทุก Lambda ใช้ LabRole ร่วมกัน เพราะ Learner Lab ไม่ให้สร้าง IAM role
- การตรวจว่าไฟล์เป็น PDF จริงทำเฉพาะฝั่งหน้าเว็บ แต่ bucket เป็น private และเปิดไฟล์ได้ผ่าน presigned URL อายุ 300 วินาทีเท่านั้น

**ฟีเจอร์**
- FR9 ทำได้บางส่วน: ยังไม่มีส่วนสถานประกอบการ ช่วงภาระงานสูง และแนวโน้มใน Dashboard (#267 ตัดในวัน D-1) มีแค่จำนวนตามสถานะและรายการค้าง (#266)
- ⚠️ ถ้า #291 / #292 ไม่ merge: FR9 Dashboard ทั้งหมดและ FR10 Atomic Import ไม่อยู่ในระบบที่ส่ง
- ไม่มีหน้าแก้เกณฑ์และจำนวนรับรายรอบ และไม่มีหน้า Admin จัดการบัญชี ต้องทำผ่าน SQL หรือสคริปต์
- สถานะ deadline ใน CSV export นับวันตาม UTC จึงคลาดจากเวลาไทย 1 วันในช่วง 00:00–06:59 น.
- อาจารย์ที่เปิดแผนที่ไม่ได้ดูแลเห็นข้อความ 403 ที่พูดถึง role ไม่ใช่การมอบหมาย แต่ระบบปฏิเสธสิทธิ์ได้ถูกต้อง
- ข้อมูลบริษัทและตำแหน่งเป็นประกาศปี 2567–2568 แบบ static

**การทดสอบและการวัด**
- ไม่ได้ทดสอบกับผู้ใช้นอกทีม (#276) เพราะยังไม่มีผู้ทดสอบและระบบกลางที่พร้อม โดยโจทย์กำหนดเรื่องผู้ใช้จริงไว้แบบ "หากเป็นไปได้"
- หลายกรณีใน V4 มีแค่ผล automated test ไม่ได้ทดสอบซ้ำบนระบบจริง ได้แก่ TC1, REL5 และ API ของ #229 ส่วนกรณี REJECTED ใน RT2 เป็น Not Run เพราะ workflow ปัจจุบันไม่มีขั้นที่ตั้งสถานะนี้
- ผลวัดประสิทธิภาพ V6 เป็น single-client concurrency 1 ผ่านอินเทอร์เน็ตไป `us-east-1` cold start มีตัวอย่างแค่ 2 ครั้ง และ Before/After ของ V6-03 วัด 5 รอบ
- ⚠️ ผลทดสอบรวม FR1–FR10 (#274): ใช้ตามผลจริงเท่านั้น ถ้าไม่มีให้เขียนว่า Not Run พร้อมเหตุผล

**กระบวนการ**
- issue บางตัวปิดโดยที่ AC ยังไม่ติ๊กหรือไม่มีบันทึกการรีวิว (#190, #194, #218, #219, #224, #236) และตารางสรุป QA ใน #154 ไม่ตรงกับผลที่ตามมาใน #184

---

## 3. รายละเอียดและเหตุผล

**สถานะ:** ✅ ยืนยันได้ (PR merge บน `main` หรืออ่านโค้ดแล้วตรง) · ❌ ยังไม่แก้ (อ่านโค้ดบน `main` แล้วยืนยันได้) · 🔸 ยืนยันได้บางส่วน · ⏳ ยังไม่มีผล

### 3.1 การติดตั้งและสร้างระบบใหม่

| ID | Feedback | ที่มา | สถานะบน `main` | คำตัดสิน · เหตุผล |
|---|---|---|---|---|
| F01 | `infra/load-db.sh` มี syntax error ในลูป `apply_v3_migration` (ไม่มีคำสั่งรันในลูปและไม่มี `done`) | [#226 Pawit 30 พ.ย.](https://github.com/KaylahJin/CS361-Project/issues/226#issuecomment-7287583564) | ❌ `bash -n` ไม่ผ่านที่บรรทัด 159 · ผ่านที่ `bced0e1^1` แต่ไม่ผ่านตั้งแต่ merge #166 (`bced0e1`) จนถึง `4ffc8ed` · CI ไม่ตรวจ shell script จึงยังขึ้นเขียว | **แก้ก่อนส่ง (#293)** · กั้น #273 สร้างระบบใหม่ตามคู่มือ ได้รับยกเว้น D-1 แล้ว |
| F02 | `verify:auth` ยิง route ที่เป็น POST, PATCH และ DELETE เป็น GET จึงได้ 404 แทน 401/403 | [#226](https://github.com/KaylahJin/CS361-Project/issues/226#issuecomment-7287583564) | ❌ `infra/verify-auth.mjs:69` ตัด method และ `fetch` ที่บรรทัด 93 ไม่ส่ง method · ใน `route-policy.mjs` มี route ที่ไม่ใช่ GET 10 route | **ข้อจำกัด** · เป็นเครื่องมือตรวจ ไม่ใช่ระบบ และไม่กั้นงานไหน ส่วน D-1 ไม่รับงานใหม่ |
| F03 | #226 ยังไม่ปิด AC "คนอื่นทำตามคู่มือได้" ยังไม่ติ๊ก | [#226](https://github.com/KaylahJin/CS361-Project/issues/226#issuecomment-7287583564) | 🔸 Pawit ทำตามได้ถึง `apply` และ `verify:*` แต่ติด F01 และ F02 | **ปิดตาม issue เดิม** · ปิดได้หลัง #293 |
| F04 | ต้องแก้ `my_ip_cidr` เอง, credential หมดอายุราว 4 ชม. และ state อยู่เครื่องเดียว | [#222 audit](https://github.com/KaylahJin/CS361-Project/issues/222#issuecomment-6711349100) | ✅ ยังเป็นแบบนี้ | **ข้อจำกัด** · เป็นข้อจำกัดของ Learner Lab |
| F05 | ยังไม่มีผลสร้างระบบใหม่ (#273) และผลทดสอบรวม (#274, #275) | #273, [#274](https://github.com/KaylahJin/CS361-Project/issues/274#issuecomment-7287584500) | ⏳ #274 มีชุด 60 ข้อและผล baseline บนระบบชั่วคราว | **ทดสอบต่อ** · ตามผลตัดสิน D-1 เส้นตาย 2 ธ.ค. 18:00 |

### 3.2 Architecture และความปลอดภัย

| ID | Feedback | ที่มา | สถานะบน `main` | คำตัดสิน · เหตุผล |
|---|---|---|---|---|
| F06 | RDS `publicly_accessible = true` | [รีวิว #166](https://github.com/KaylahJin/CS361-Project/pull/166), [#260](https://github.com/KaylahJin/CS361-Project/issues/260#issuecomment-7167223287) | ❌ `infra/terraform/rds.tf:15` | **ข้อจำกัด** · ต้องใช้ `psql` จากเครื่องนักพัฒนา และ #258 รับ trade-off นี้แล้ว |
| F07 | `my_ip_cidr` รับได้ถึง `/0` และเคยมี rule `0.0.0.0/0` บนพอร์ต 5432 | [#261](https://github.com/KaylahJin/CS361-Project/issues/261#issuecomment-7167224153), [รีวิว #217](https://github.com/KaylahJin/CS361-Project/pull/217) | ❌ `variables.tf:58` | **ข้อจำกัด** · ผลตัดสิน D-1 ไม่ให้ apply #261 |
| F08 | ไม่มี automated backup และ PITR | [#260](https://github.com/KaylahJin/CS361-Project/issues/260#issuecomment-7167223287) | ❌ `rds.tf` ไม่มี `backup_retention_period` | **ข้อจำกัด** · ผลตัดสิน D-1 ไม่ให้ apply #261 และข้อมูล dev สร้างใหม่จาก seed ได้ |
| F09 | Lambda อาจเปิด connection เกินที่ RDS รับได้ และยังไม่ได้วัด `max_connections` | [#260](https://github.com/KaylahJin/CS361-Project/issues/260#issuecomment-7167223287) | ❌ `db.mjs:16` `MAX_CONNECTIONS = 5` และไม่มี reserved concurrency | **ข้อจำกัด** · ผลตัดสิน D-1 ไม่ให้ apply #261 และภาระระดับวิชาไม่ถึงเพดาน |
| F10 | เว็บเป็น HTTP, ใช้ LabRole ร่วมกัน, RDS อยู่ AZ เดียวและไม่เข้ารหัส | [#257](https://github.com/KaylahJin/CS361-Project/issues/257), [#258](https://github.com/KaylahJin/CS361-Project/issues/258), [#283](https://github.com/KaylahJin/CS361-Project/issues/283#issuecomment-7287794137) | ✅ ยังเป็นแบบนี้ | **ข้อจำกัด** · Learner Lab ไม่มี CloudFront และไม่ให้สร้าง IAM role (`V5-01-infra-audit.md` §6) |
| F11 | ตรวจ `%PDF` เฉพาะฝั่งหน้าเว็บ | [รีวิว #216](https://github.com/KaylahJin/CS361-Project/pull/216) | ❌ `attachmentRules.mjs` ตรวจแค่นามสกุลกับ content type | **ข้อจำกัด** · bucket เป็น private และ presigned URL มีอายุ 300 วินาที ความเสียหายจึงจำกัด |
| F12 | URL ของ API Gateway อยู่ในเอกสาร benchmark | [#242](https://github.com/KaylahJin/CS361-Project/issues/242#issuecomment-6875564763) | 🔸 สคริปต์รับ URL จาก env แล้ว แต่ `procedure.md:25` ยังมี URL | **ไม่ทำ** · ไม่ใช่ credential และ route ส่วนตัวอยู่หลัง JWT |

### 3.3 ฟีเจอร์และ FR

| ID | Feedback | ที่มา | สถานะบน `main` | คำตัดสิน · เหตุผล |
|---|---|---|---|---|
| F13 | Dashboard FR9 ยังไม่อยู่บน `main` และ #267 ยังไม่เริ่ม | [รีวิว #291](https://github.com/KaylahJin/CS361-Project/pull/291), [#283](https://github.com/KaylahJin/CS361-Project/issues/283#issuecomment-7287794137) | ⏳ PR #291 ยัง OPEN | **merge #291** · **#267 เป็นข้อจำกัด** เพราะยังไม่มี PR ในวัน D-1 |
| F14 | Import ไม่ atomic (commit ทีละแถว) | [#270](https://github.com/KaylahJin/CS361-Project/issues/270#issuecomment-7138739119) | ⏳ PR #292 ยัง OPEN | **merge #292** · งานเสร็จแล้ว ติดแค่รีวิว |
| F15 | deadline ใน CSV export ใช้ UTC แต่รายการแผนใช้เวลาไทย | [รีวิว #289](https://github.com/KaylahJin/CS361-Project/pull/289) | ❌ `exportCoopPlans.mjs:61–67` | **ข้อจำกัด** · ผู้รีวิวบอกว่าไม่ block และ D-1 ไม่รับงานแก้โค้ดใหม่ |
| F16 | ไม่มีหน้าแก้เกณฑ์รายรอบ (TC-P5-01 BLOCKED) | [#184](https://github.com/KaylahJin/CS361-Project/issues/184#issuecomment-6556057745) | ❌ `Periods.tsx` ดูได้อย่างเดียว และไม่มี route เขียน | **ข้อจำกัด** · เป็นฟีเจอร์ใหม่ ส่วน API ใช้เกณฑ์รายรอบถูกแล้ว |
| F17 | ไม่มีหน้า Admin จัดการบัญชี | [#181](https://github.com/KaylahJin/CS361-Project/issues/181#issuecomment-6530795788) | ❌ | **ข้อจำกัด** · เป็นฟีเจอร์ใหม่ และใช้ `seed-app-users.sh` แทนได้ |
| F18 | RT2 กรณี `REJECTED` เป็น Not Run | [#195](https://github.com/KaylahJin/CS361-Project/issues/195#issuecomment-6733434221) | ✅ ไม่มี handler ไหนตั้ง `REJECTED` | **ไม่ทำ** · เป็นสถานะจาก V2 ส่วน workflow ปัจจุบันใช้ `NOT_ELIGIBLE` / `NOT_SELECTED` |
| F19 | ข้อความ 403 ของอาจารย์พูดถึง role ไม่ใช่การมอบหมาย | [#189](https://github.com/KaylahJin/CS361-Project/issues/189#issuecomment-6734033371) | ❌ `CoopPlans.tsx:262` | **ข้อจำกัด** · เป็นแค่ถ้อยคำ สิทธิ์ถูกต้องแล้ว |
| F20 | ส่งกลับให้แก้ได้แค่ข้อความอิสระ | [#181](https://github.com/KaylahJin/CS361-Project/issues/181#issuecomment-6530795788) | ❌ | **ไม่ทำ** · เป็นฟีเจอร์ใหม่ |
| F21 | ข้อมูลปี 2567–2568 แบบ static มีหลายชุด และบางตำแหน่งผูกกับบริษัทที่ยังไม่ยืนยัน | [#193](https://github.com/KaylahJin/CS361-Project/issues/193#issuecomment-6686212871), V3 F16/F29 | ❌ `dataContext.ts:10`, `build-positions-seed.mjs:84` | **ข้อจำกัด** · อยู่นอก flow แผนสหกิจ |
| F31 | V7 Overview (#265) และหลักฐาน 6 ด้าน (#288) ยังไม่อยู่บน `main` ทำให้ TC-262-03 ใน #272 เป็น BLOCKED | [#272](https://github.com/KaylahJin/CS361-Project/issues/272#issuecomment-7232944142) | ⏳ PR ยัง OPEN | **merge** · งานเสร็จแล้วตามผลตัดสิน D-1 |

### 3.4 ประสิทธิภาพ (V6)

| ID | Feedback | ที่มา | สถานะบน `main` | คำตัดสิน · เหตุผล |
|---|---|---|---|---|
| F22 | ยังไม่มีผล After และค่าใช้จ่าย V6-04 | #241, #242 | ⏳ PR #290 ยัง OPEN | **merge #290** · งานเสร็จแล้ว ติดแค่รีวิว |
| F23 | V6-03 วัด 5 รอบ, S2/S4 ช้าลงเพราะ network, cold start มีแค่ 2 ครั้ง และยังไม่ได้แก้ต้นทุนการ sort | [#239](https://github.com/KaylahJin/CS361-Project/issues/239#issuecomment-7108288237), [#240](https://github.com/KaylahJin/CS361-Project/issues/240#issuecomment-6914654785) | ✅ ตามรายงานบน `main` | **ข้อจำกัด** · เป็นข้อจำกัดของการวัด ไม่ใช่บั๊ก |
| F24 | ข้อเสนอไม่ block ของสคริปต์ benchmark | [รีวิว #245](https://github.com/KaylahJin/CS361-Project/pull/245) | ⏳ ไม่ได้ตรวจ | **ไม่ทำ** · เป็นเครื่องมือ ไม่กระทบผลที่บันทึกไว้แล้ว |

### 3.5 หลักฐานการทดสอบและกระบวนการ

| ID | Feedback | ที่มา | สถานะ | คำตัดสิน · เหตุผล |
|---|---|---|---|---|
| F25 | มีแค่ผล automated: TC1 live, REL5, API live ของ #229, resubmission live ของ #179 และภาพหน้าจอของ #189/#195 | [#191](https://github.com/KaylahJin/CS361-Project/issues/191#issuecomment-6853631221), [#229](https://github.com/KaylahJin/CS361-Project/issues/229#issuecomment-6765018153), [#179](https://github.com/KaylahJin/CS361-Project/issues/179#issuecomment-6853654035) | ✅ ตาม thread | **ข้อจำกัด** · ทำย้อนหลังไม่ทันแล้ว |
| F26 | #180 TC-P1-05 (รายการ 9 ข้อ) และ TC-P1-07 เป็น Not Run แต่ issue ถูกปิด | [#180](https://github.com/KaylahJin/CS361-Project/issues/180#issuecomment-6853642484) | 🔸 test ที่ล้มแก้แล้วใน #253 และ CI ที่ `4ffc8ed` ผ่าน | **ข้อจำกัด** · ไม่มีรายการ 9 ข้อให้ตรวจ |
| F27 | ตารางใน #154 เขียนว่า P5 NOT TESTED แต่ Final QA ติ๊กครบ | [#154](https://github.com/KaylahJin/CS361-Project/issues/154#issuecomment-6927072585) | 🔸 ผล P5 มาทีหลังใน #184 | **ไม่ทำ** · ใช้ผลของ #184 แทน |
| F28 | issue ที่ปิดโดย AC ยังไม่ติ๊กหรือไม่มีบันทึกรีวิว | #190, #194, #218, #219, #224, #236 | ✅ | **ข้อจำกัด** · ไม่แก้ย้อนหลัง |
| F29 | ผลทดสอบ QA V7 (#272) และผลจากผู้ใช้นอกทีม (#276) | #272, #276 | ⏳ | **#272 ทดสอบต่อ** ถึง 18:00 · **#276 เป็นข้อจำกัด** ตามผลตัดสิน D-1 |
| F30 | ผล Grill ที่รับโดยไม่มีคนค้านยังไม่อยู่ใน body ของ #257/#258 | #257, #258 | ✅ body ยังเขียนว่า "รอคำตอบ" | **ปิดตาม issue เดิม** · ไม่ใช่การแก้ระบบ |

---

## 4. ทำไมไม่เปิด 4.x ใหม่

- แผน #264 กันเวลา 10 ชม. ไว้สำหรับ 4.x แต่ใช้จริง 0 ชม.
- บั๊กเดียวที่ต้องแก้ก่อนส่ง (F01) เปิดเป็น #293 แล้ว และอยู่ใต้ #275 เพราะกั้นการสร้างระบบใหม่ จึงไม่ย้ายมาเป็น 4.x เพื่อไม่ให้นับซ้ำ
- ข้อที่แก้โค้ดได้ในเวลาสั้น (F02, F15) ไม่กั้นงานไหน และผลตัดสิน D-1 ไม่รับงานแก้โค้ดใหม่ เพราะเสี่ยงทำระบบ demo พัง
- ข้อที่เหลือเป็นฟีเจอร์ใหม่ เป็นงาน Terraform ที่ต้อง deploy หรือเป็นหลักฐานย้อนหลังที่ทำไม่ทัน
- estimate ของ #278 จึงเท่ากับผลรวมของ sub-issue จริงคือ 4 ชม. (#277)

## 5. Feedback ที่แก้แล้ว

ทุกแถวตรวจด้วย `git merge-base --is-ancestor` ว่า merge commit อยู่บน `main` ที่ `4ffc8ed` แต่**ไม่ได้ทดสอบซ้ำบนระบบจริง**

| Feedback | ที่มา | แก้ใน |
|---|---|---|
| ปุ่ม เมนู และฟอร์มที่ไม่ตรง role (#185–#187, #201–#203) | [#181](https://github.com/KaylahJin/CS361-Project/issues/181#issuecomment-6530795788), [#182](https://github.com/KaylahJin/CS361-Project/issues/182#issuecomment-6560056387) | #196, #215 |
| รีเฟรชแล้วเด้งกลับหน้าแรก #200 (รวม V2 F12) | #182 | #214 |
| แนบไฟล์ช้า #198 และไฟล์ .pdf ปลอม #199 (ฝั่งหน้าเว็บ) | #182 | #213, #216 |
| ไม่แสดง role ของผู้พิจารณา #227 | [#179](https://github.com/KaylahJin/CS361-Project/issues/179#issuecomment-6558577478) | #228 |
| ตัวกรองสถานะตอบ 400 กับสถานะใหม่ #229 | #193, #189 | #230 (`VALID_STATUSES` มีสถานะใหม่ครบ) |
| `schema.sql` ไม่ตรงกับ migration และ import เขียนทับด้วย NULL | [#184](https://github.com/KaylahJin/CS361-Project/issues/184#issuecomment-6853649133) | #244 |
| CI บน `main` แดง #252 | #252 | #253 (CI ที่ `4ffc8ed` ผ่าน) |
| วงเล็บไม่ปิดใน `lambda.tf` #255 | [รีวิว #235](https://github.com/KaylahJin/CS361-Project/pull/235) | #235 (วงเล็บครบ 11/11 แต่ไม่ได้รัน `terraform validate`) |
| รายงาน audit V5-01 ผิด 7 จุด | [#222](https://github.com/KaylahJin/CS361-Project/issues/222#issuecomment-6734044907) | #231 |
| `sync-env` ไม่ส่งค่า Cognito และไม่ได้รัน `npm ci` ก่อน zip Lambda | #222 | #234 |
| สิทธิ์ LabRole, encryption และ CORS ของ bucket ไฟล์แนบ | [รีวิว #235](https://github.com/KaylahJin/CS361-Project/pull/235) | #235 |
| ข้อรีวิวของ V4-03 (ตัวกรองรอบ, refresh หลังยื่น, error/retry, ป้าย deadline) | [รีวิว #197](https://github.com/KaylahJin/CS361-Project/pull/197) | #197 |
| ข้อรีวิวสคริปต์และเอกสาร benchmark V6-01 | [#238](https://github.com/KaylahJin/CS361-Project/issues/238#issuecomment-7110370417) | #245, #246, #247 |
| คอขวด V6-02 (เรียก API ซ้ำ, โหลดโลโก้ทั้งหมด) | [#239](https://github.com/KaylahJin/CS361-Project/issues/239#issuecomment-7108288237) | #251 |
| หนึ่งนักศึกษามีได้หนึ่งแผนต่อรอบ (V2 F15) | v2-feedback-analysis | `v3_01_upgrade.sql:66`, #209 |

**ยังไม่นับว่าแก้แล้ว:** ข้อรีวิวของ #291 เพราะผู้เขียนแจ้งว่าแก้แล้วเมื่อ 30 พ.ย. แต่ PR ยังไม่ merge (ดู F13)

## 6. สิ่งที่เอกสารนี้ไม่ได้ตรวจ

- ไม่ได้ทดสอบบนระบบ AWS จริง สถานะทั้งหมดมาจากการอ่านโค้ดบน `main`, ประวัติ git และข้อความใน issue/PR
- ไม่ได้รัน `terraform validate` และ `npm test` บนเครื่องนี้ แต่ใช้ผล CI ของ `4ffc8ed` แทน
- ไม่ได้ตรวจว่า `verify:roles` และ `verify:scope` ครอบคลุม route ที่ไม่ใช่ GET หรือไม่
- รวบรวม Feedback จาก issue และ PR ตั้งแต่ #125 ขึ้นไป และจาก `docs/reviews/` ไม่รวมการคุยนอก GitHub
- **ศัพท์:** "4.x" มาจากแผน #264 · "D-1" มาจาก `docs/working-agreement.md` §10.1 ข้อ 13 · ฉบับก่อนหน้า: [V2](v2-feedback-analysis.md), [V3](v3-feedback-analysis.md), [V4](v4-feedback-analysis.md)

# Final Report — Architecture & Reasoning และ Decisions

> **Issue:** #280 [Final-06-1] (sub-issue ของ #282) · **ต้นทาง:** [`V7-overview.md`](../overview/V7-overview.md) (#259) และหลักฐาน [#260](../evidence/v7-01/architecture-evidence-report.md) · **ตรวจกับ `main`:** `4677794` (2 ธ.ค. 2569)
>
> ส่วนนี้เขียนให้ #281 คัดไปรวมเล่มได้ทันที ทุก decision ใช้รูปแบบเดียวกับ V7-overview §4 (Activity Be-a-System-Designer หน้า 13) คือ **เลือกอะไร → เพราะอะไร → พิจารณาทางอื่นแต่ไม่เลือกเพราะอะไร → trade-off → หลักฐาน**

---

## 1. Architecture & Reasoning

### 1.1 ระบบประกอบด้วยอะไร

ระบบวางแผนสหกิจศึกษาเป็นเว็บแอปแบบ serverless บน AWS Academy Learner Lab (`us-east-1`) ใช้งานได้ 5 role คือ `STUDENT`, `ADVISOR`, `COMMITTEE`, `STAFF` และ `ADMIN` แผนภาพเต็มอยู่ใน [V7-overview §3](../overview/V7-overview.md#3-architecture-ทั้งระบบ)

```mermaid
flowchart LR
    U["ผู้ใช้ 5 role"] -->|"โหลดหน้าเว็บ (HTTP)"| WEB["S3 static website<br/>React + Vite"]
    U -->|login| COG["Cognito User Pool"]
    U -->|"HTTPS + JWT"| API["API Gateway HTTP API<br/>JWT authorizer"]
    API --> L["Lambda companies<br/>Node.js 22, 128 MB"]
    L -->|"5432, SG ต่อ SG"| DB[("RDS PostgreSQL 16<br/>db.t4g.micro single-AZ")]
    L -->|"presigned URL 300 วินาที<br/>ผ่าน S3 gateway endpoint"| S3A["S3 attachments<br/>private + SSE"]
```

| Component | รองรับ requirement | ทำไมเลือก (ป้องกันปัญหาอะไร) | Trade-off / Cost |
|---|---|---|---|
| S3 static website | FR1–FR10 (หน้าเว็บ) | ไม่ต้องดูแล server สำหรับไฟล์ static | เป็น HTTP เพราะ Learner Lab ใช้ CloudFront ไม่ได้ |
| Cognito User Pool | FR7 ตัวตนและสิทธิ์ | ไม่ต้องเก็บรหัสผ่านเอง (รหัสผ่าน ≥ 12 ตัวอักษร, token อายุ 60 นาที) | ผูกกับ AWS ยังไม่เชื่อม SSO ของมหาวิทยาลัย |
| API Gateway + JWT authorizer | FR3–FR10 | route ที่ต้อง login จะปฏิเสธ request ที่ไม่มี token ก่อนถึง Lambda ส่วน route สาธารณะ (ขั้นตอน เกณฑ์ กำหนดการ บริษัท และตำแหน่ง) ตั้งใจไม่มี authorizer ตาม `route-policy.mjs` | ใช้ throttling ค่า default ของบัญชี |
| Lambda `companies` ตัวเดียว | FR1–FR10 | ตรวจสิทธิ์จาก `sub` ใน JWT ไม่เชื่อ `student_id` ที่ client ส่งมา | ใช้ `LabRole` ร่วมกัน, ทุก route อยู่ใน function เดียว |
| RDS PostgreSQL | FR2, FR5–FR9 (Source of Truth) | constraint ของสถานะและความสัมพันธ์บังคับที่ DB | single-AZ, `publicly_accessible = true` |
| S3 attachments | FR3 ไฟล์แนบ | bucket private, Block Public Access, SSE-AES256 | สร้างด้วย script ไม่ใช่ Terraform |
| S3 gateway endpoint | FR3 | Lambda ใน VPC คุยกับ S3 ได้โดยไม่ต้องมี NAT Gateway | ใช้ได้เฉพาะ S3 |

### 1.2 ทำไมเลือก architecture แบบนี้

1. **Serverless ทั้งระบบ ยกเว้น DB** เพราะทีมมี 5 คน ระบบใช้ในรายวิชา และ traffic ต่ำ จึงไม่ควรต้องดูแล server เอง ค่า Lambda และ API Gateway คิดตามจำนวน request ส่วนค่าคงที่มีแค่ RDS
2. **PostgreSQL เป็น Source of Truth เดียว** เพราะข้อมูลแผนสหกิจผูกกันหลายตาราง (นักศึกษา ตำแหน่ง รอบ ประวัติรีวิว) ต้องใช้ transaction และ constraint ระดับ DB ตัวเลข Dashboard (FR9) จึงคำนวณสดจาก `coop_plans` ไม่เก็บซ้ำ
3. **ตรวจสิทธิ์สองชั้น** ชั้นแรกคือ API Gateway ตรวจว่า token ถูกต้องสำหรับ route ที่ต้อง login ชั้นที่สองคือ Lambda ตรวจ role และความเป็นเจ้าของข้อมูล เพราะ Learner Lab ไม่ให้แยก IAM role ต่อ function ความปลอดภัยจึงต้องอยู่ที่ระดับแอปและ DB user `coop_app` ที่สิทธิ์จำกัด (สิทธิ์ที่ขั้นรับรอง คัดกรอง และคัดเลือกต้องใช้ แก้ในโค้ดแล้วใน #296/PR #298 แต่ยังไม่มีหลักฐานว่า apply บน RDS)
4. **ออกแบบให้สร้างใหม่ได้จาก repo** (Terraform, `schema.sql`, migration, seed) เพราะ session ของ Learner Lab หมดอายุเป็นรอบและเครดิตมีจำกัด การสร้างใหม่จึงเป็นแผน DR หลักของระบบ แต่ยังไม่มีหลักฐานว่าสร้างใหม่ได้ครบทุกขั้น (สถานะอยู่ใน D-A1)

### 1.3 ข้อจำกัดของ environment ที่กำหนดการตัดสินใจ

Learner Lab ใช้ `LabRole` ร่วมกัน สร้าง IAM role และ CloudFront ไม่ได้ session หมดอายุเป็นรอบ และเครดิตมีจำกัด (มีสมาชิกเครดิตหมดระหว่าง V7 ตาม #263) ผลตัดสิน D-1 ([V7-overview §6.1](../overview/V7-overview.md#61-ผลตัดสิน-d-1-2-ธค-2569)) ให้ merge เฉพาะงานที่เสร็จแล้ว และ**ไม่ apply config ของ #261 บน AWS** ข้อเสนอของ #261 จึงอยู่ในรายงานนี้ในฐานะข้อเสนอพร้อมหลักฐาน ไม่ใช่สิ่งที่อยู่บนระบบที่ส่ง

---

## 2. Decisions ทั้ง 6 ด้าน

### 2.1 Security

**D-S1 — ใช้ Cognito + JWT authorizer และตรวจสิทธิ์ซ้ำใน Lambda**
- **เลือก:** route ที่แตะข้อมูลส่วนบุคคลต้องมี JWT จาก Cognito และ Lambda อ่านตัวตนจาก `sub` แล้วตรวจ role ใน `authorize.mjs` ทุก handler
- **เพราะ:** ต้องรู้ตัวตนก่อนตรวจสิทธิ์ตาม role และกันการปลอมตัวเป็นนักศึกษาคนอื่น (IDOR) โดยไม่เชื่อ `student_id` จาก client
- **พิจารณาแต่ไม่เลือก:** SSO ของมหาวิทยาลัย เพราะต้องได้รับอนุญาตจากมหาวิทยาลัย (#93)
- **Trade-off:** ผู้ใช้ต้องมีบัญชี Cognito แยก และทุก handler ต้องเรียกตรวจสิทธิ์เอง ถ้าลืมก็หลุด
- **หลักฐาน:** [`authorize.mjs`](../../infra/lambda/companies/authorize.mjs), [`apigateway.tf`](../../infra/terraform/apigateway.tf), [`route-policy.mjs`](../../infra/terraform/route-policy.mjs); test `route-policy`, `auth`, `authorize` ผ่าน 95/95 ([#260 §1.1](../evidence/v7-01/architecture-evidence-report.md))

**D-S2 — จำกัดพอร์ต 5432 ด้วย Security Group แทนการปิด public ของ RDS**
- **เลือก:** SG ของ RDS รับ 5432 จาก SG ของ Lambda และจาก `my_ip_cidr` ของนักพัฒนาเท่านั้น
- **เพราะ:** นักพัฒนาต้องใช้ `psql` จากเครื่องตัวเองเพื่อโหลด schema และ seed
- **พิจารณาแต่ไม่เลือก:** ปิด public แล้วใช้ bastion host หรือ SSM เพราะเพิ่ม resource และค่าใช้จ่าย และเกินเวลาของโปรเจกต์
- **Trade-off:** `publicly_accessible = true` และ `variables.tf` ยังรับ CIDR ได้ถึง `/0` หลักฐานเก่าเคยพบ rule `0.0.0.0/0` บนพอร์ต 5432
- **ข้อเสนอ (#261, ไม่ apply ตาม D-1):** บังคับ `my_ip_cidr` ให้รับเฉพาะ `/32` ด้วย Terraform validation
- **หลักฐาน:** [`security_groups.tf`](../../infra/terraform/security_groups.tf), [#260 §1.2](../evidence/v7-01/architecture-evidence-report.md), [`190-06-aws-rds-security-group-inbound.txt`](../evidence/190-06-aws-rds-security-group-inbound.txt)

### 2.2 Privacy

**D-P1 — ส่งออกเป็น CSV ที่กรองฟิลด์ตาม role แทนการเพิ่ม role ผู้บริหาร**
- **เลือก:** `GET /coop-plans/export` ใช้ได้เฉพาะ `STAFF` และ `ADMIN` เลือกแค่ 10 คอลัมน์ใน `CSV_HEADERS` ที่ฝั่ง server และบันทึกผู้ส่งออก เวลา และตัวกรองลง `export_audit` (FR10, #269)
- **เพราะ:** ผู้บริหารต้องการแค่รายงาน และตาราง `students` มีข้อมูลที่ไม่ควรออกนอกระบบ (`email`, `phone`, `birth_date`, `gpa`)
- **พิจารณาแต่ไม่เลือก:** เพิ่ม role ผู้บริหาร เพราะต้องแก้สิทธิ์ทั้งระบบและเพิ่มหน้าจอใหม่ (Grill ข้อ 2–3 ใน #258)
- **Trade-off:** ไฟล์ที่ส่งออกไปแล้วอยู่นอกการควบคุมของระบบ
- **หลักฐาน:** [`exportCoopPlans.mjs`](../../infra/lambda/companies/exportCoopPlans.mjs), [`exportCoopPlans.test.mjs`](../../infra/lambda/companies/exportCoopPlans.test.mjs)

**D-P2 — ไฟล์แนบอยู่ใน bucket private และเปิดได้ผ่าน presigned URL อายุ 300 วินาที**
- **เลือก:** Block Public Access + SSE-AES256 และให้ Lambda ออก presigned URL อายุ 300 วินาทีหลังตรวจสิทธิ์แล้ว
- **เพราะ:** ไฟล์แผนสหกิจเป็นข้อมูลส่วนบุคคล ต้องไม่มีลิงก์สาธารณะที่ใช้ได้ตลอด
- **พิจารณาแต่ไม่เลือก:** ให้ Lambda ส่งไฟล์เองใน response เพราะติดขนาด payload และเพิ่ม duration ของ Lambda
- **Trade-off:** ลิงก์หมดอายุเร็ว และการตรวจว่าเป็น PDF จริงทำเฉพาะฝั่งหน้าเว็บ ส่วนข้อมูลใน RDS ไม่ได้เข้ารหัสตอนจัดเก็บ (`storage_encrypted = false` ตาม tfstate จริงใน #260 §1.4) ไฟล์แนบใน S3 จึงได้รับการป้องกันมากกว่าข้อมูลในตาราง
- **หลักฐาน:** [`attachmentRules.mjs`](../../infra/lambda/companies/attachmentRules.mjs) (`UPLOAD/DOWNLOAD_URL_TTL_SECONDS = 300`), [`deploy-attachments-bucket.sh`](../../infra/deploy-attachments-bucket.sh)

**D-P3 — อาจารย์เห็นเฉพาะแผนของนักศึกษาที่ตัวเองดูแล**
- **เลือก:** กรองด้วยตาราง `advisor_student_assignments` ที่ฝั่ง API
- **เพราะ:** role `ADVISOR` อย่างเดียวกว้างเกินไป
- **พิจารณาแต่ไม่เลือก:** ให้ `ADVISOR` เห็นทุกแผน เพราะอาจารย์จะเห็นข้อมูลส่วนบุคคลของนักศึกษาที่ไม่ได้ดูแล ซึ่งเกินความจำเป็นของงาน
- **Trade-off:** ต้องดูแลข้อมูลการจับคู่อาจารย์กับนักศึกษาให้ถูก
- **หลักฐาน:** [`reviewAccess.test.mjs`](../../infra/lambda/companies/reviewAccess.test.mjs), [`permission-matrix.md`](../permission-matrix.md)

### 2.3 Availability

**D-A1 — ใช้ DR pattern แบบ Backup and Restore โดยสร้างระบบใหม่จาก repo แทน Multi-AZ**
- **เลือก:** สร้างระบบใหม่ด้วย Terraform, schema, migration และ seed (ACA M16 หน้า 30–42)
- **เพราะ:** ระบบใช้ในรายวิชา และ Multi-AZ มีค่าใช้จ่ายเกินข้อจำกัดของ Learner Lab
- **พิจารณาแต่ไม่เลือก:** Multi-AZ, Pilot Light และ Warm Standby เพราะเกินงบและสิทธิ์ (Grill ข้อ 2 ใน #258)
- **Trade-off:** มี downtime ระหว่างสร้างใหม่ (RTO ประมาณ 10–15 นาที เป็นค่าประมาณ ยังไม่ได้วัด) ค่าจริงใน tfstate คือ `backup_retention_period = 0` ข้อมูล seed กู้คืนได้ (RPO ≈ 0) แต่แผนและประวัติรีวิวที่ผู้ใช้สร้างหลังสร้าง DB จะหายทั้งหมด
- **สถานะของการสร้างใหม่:** ยังไม่มีหลักฐานว่าสร้างใหม่ได้ครบทุกขั้น รอบ #226 วันที่ 30 พ.ย. 2569 บนบัญชีใหม่ `terraform apply` และ `verify:api`/`verify:roles`/`verify:scope` ผ่าน แต่ `npm run db:load` พังเพราะ syntax error ใน `load-db.sh` ซึ่งเพิ่งแก้ใน #293/PR #294 วันที่ 2 ธ.ค. 2569 และผลสร้างใหม่ตั้งแต่ศูนย์ของ #273 ยังไม่มี RTO 10–15 นาทีจึงเป็นค่าประมาณที่ยังไม่ได้พิสูจน์
- **ข้อเสนอ (#261, ไม่ apply ตาม D-1):** ตั้ง `backup_retention_period = 1` ใน `rds.tf` จะได้ daily snapshot และ PITR (RPO ≤ 5 นาที) โดย backup storage ไม่เกิน 20 GB ที่จัดสรรไว้จึงไม่มีค่าใช้จ่ายเพิ่ม
- **หลักฐาน:** [#260 §1.4](../evidence/v7-01/architecture-evidence-report.md), [`terraform-and-aws-checks.txt`](../evidence/v7-01/terraform-and-aws-checks.txt), [`rds.tf`](../../infra/terraform/rds.tf), [`final-feedback-analysis.md`](../reviews/final-feedback-analysis.md) (F01, F03, F05), [`load-db.sh`](../../infra/load-db.sh)

**D-A2 — นำเข้านักศึกษาแบบ Atomic Import**
- **เลือก:** ทั้งไฟล์อยู่ใน transaction เดียว ถ้ามีแถวผิดให้ยกเลิกทั้งไฟล์ และให้ตรวจด้วย Dry Run ก่อน (FR10, #270)
- **เพราะ:** ไฟล์ที่ผิดบางแถวต้องไม่ทำให้ข้อมูลเข้าไปครึ่งเดียว
- **พิจารณาแต่ไม่เลือก:** commit ทีละแถวแบบ #102 เพราะเมื่อมีแถวผิด แถวก่อนหน้าจะถูกบันทึกไปแล้ว ต้องตามลบเองและข้อมูลเดิมเสี่ยงเสีย
- **Trade-off:** แถวที่ถูกต้องต้องรอจนแก้แถวที่ผิดครบ
- **หลักฐาน:** [`import-students-grades.ts`](../../infra/migrate/source/student-import/import-students-grades.ts) (บรรทัด 454–501: `BEGIN` … `COMMIT` ของทั้งไฟล์), [`270-00-test-evidence.txt`](../evidence/270-00-test-evidence.txt) (`Bad-row atomicity: PASS`), [`270-03-bad-row.json`](../evidence/270-03-bad-row.json)

### 2.4 Scalability

**D-Sc1 — ไม่ใช้ RDS Proxy ให้ Lambda ต่อ RDS ตรงด้วย pool ขนาดเล็ก**
- **เลือก:** ตัด RDS Proxy ที่ V2 ใช้ออกใน V3 ให้ Lambda ต่อ RDS ตรงด้วย `pg.Pool` ต่อ execution context
- **เพราะ:** ลดความซับซ้อน ปัญหา timeout และข้อจำกัดสิทธิ์ IAM ใน Learner Lab และ Proxy ทำให้ต้องรอราว 5 นาทีทุกครั้งที่ apply โดยไม่ได้ประโยชน์ที่ traffic ระดับนี้
- **พิจารณาแต่ไม่เลือก:** RDS Proxy (CS361 Module06 หน้า 18 และ 24–26 ส่วนปัญหา Too many connections อยู่หน้า 15)
- **Trade-off:** ต้องคุมจำนวน connection เอง ตามสูตร CS361 Module10 หน้า 27 กับ `max_connections` จากสูตรของ RDS (112 สำหรับ 1 GiB เป็นเพดานบน ค่าจริงต่ำกว่านี้) และ `MAX_CONNECTIONS = 5` ต่อ context ได้เพดาน ⌊(112 − 12) × 0.8 ÷ 5⌋ = **16 contexts** ยังไม่ได้วัด `max_connections` สด เพราะไม่ได้เปิด RDS ค้างไว้เพื่อประหยัดเครดิต
- **ข้อเสนอ (#261, ไม่ apply ตาม D-1):** ลด `MAX_CONNECTIONS` เหลือ 2 เพราะ 1 context รันทีละ 1 invocation จะได้เพดาน ⌊(112 − 12) × 0.8 ÷ 2⌋ = **40 contexts** และตั้ง `reserved_concurrent_executions` เมื่อโควตาของบัญชีพอ (Learner Lab มักบังคับให้เหลือ unreserved ≥ 10)
- **หลักฐาน:** [`db.mjs`](../../infra/lambda/companies/db.mjs), [#260 §1.3](../evidence/v7-01/architecture-evidence-report.md)

**D-Sc2 — ตัวเลข Dashboard (FR9) คำนวณสดด้วย aggregate query**
- **เลือก:** `GET /coop-plans/dashboard` ใช้ `GROUP BY status` บน `coop_plans` ทุกครั้งที่เปิดหน้า ไม่เก็บตัวเลขซ้ำ (Grill ข้อ 5 ใน #258)
- **เพราะ:** ตัวเลขตรงกับข้อมูลเสมอ ไม่ต้องมีงานซิงก์
- **พิจารณาแต่ไม่เลือก:** materialized view หรือตารางสรุป เพราะข้อมูลระดับรุ่นยังเล็ก และเพิ่มจุดที่ตัวเลขอาจไม่ตรง
- **Trade-off:** ทุกครั้งที่เปิดหน้าคือ query ใหม่ อาจช้าลงเมื่อข้อมูลโต
- **หลักฐาน:** [`getDashboardSummary.mjs`](../../infra/lambda/companies/getDashboardSummary.mjs), [`getDashboardSummary.test.mjs`](../../infra/lambda/companies/getDashboardSummary.test.mjs) (#266)

### 2.5 Performance

**D-Pf1 — ปรับ critical path หน้า Employers ตามผลวัด (Monitor → Measure → Decide)**
- **เลือก:** วัด baseline ก่อน (V6-01) หาคอขวด (V6-02) แล้วแก้เฉพาะจุด (V6-03, #240/PR #251) คือเลิกเรียก API ซ้ำและเลิกโหลดโลโก้ทั้งหมดตอนเปิดหน้า
- **เพราะ:** CS361 Module10 หน้า 3 ให้วัดก่อนตัดสินใจ และผลวัดชี้ว่าคอขวดคือ request ซ้ำ ไม่ใช่ขนาด instance
- **พิจารณาแต่ไม่เลือก:** เพิ่ม memory ของ Lambda หรือขยาย RDS เพราะเพิ่มค่าใช้จ่ายโดยไม่แก้ต้นเหตุ
- **ผล:** request ตอนเปิดหน้าลดจาก 2 เหลือ 1 และ payload ลดจาก 110,320 เหลือ 55,160 bytes
- **Trade-off:** วัดเฉพาะเส้นทาง Employers แบบ single-client ไป `us-east-1` และ cold start มีตัวอย่างแค่ 2 ครั้ง
- **หลักฐาน:** [`V6-overview.md`](../overview/V6-overview.md), [`v6-03/before-after-ab-results.json`](../evidence/v6-03/before-after-ab-results.json), [`v6-04-employers-after/`](../evidence/v6-04-employers-after/)

### 2.6 Cost

**D-C1 — RDS instance เล็กสุดที่ใช้ได้ และไม่มี NAT Gateway**
- **เลือก:** RDS `db.t4g.micro` instance เดียว และใช้ S3 gateway endpoint แทน NAT Gateway
- **เพราะ:** เครดิต Learner Lab มีจำกัดจริง และ NAT Gateway คิดค่าใช้จ่ายรายชั่วโมงตลอดเวลาที่เปิดไว้ ทั้งที่ Lambda ต้องคุยกับ S3 อย่างเดียว ซึ่ง S3 gateway endpoint ทำได้โดยไม่มีค่าใช้จ่าย
- **พิจารณาแต่ไม่เลือก:** Multi-AZ และ CloudFront เพราะเกินงบหรือเกินสิทธิ์ของ Learner Lab (Grill ข้อ 2 ใน #258)
- **ผลจาก V6:** ที่ 100,000 การเปิดหน้า ค่า API Gateway ลดจาก 0.20 เหลือ 0.10 USD และค่า Lambda request ลดจาก 0.04 เหลือ 0.02 USD ส่วน RDS เป็นค่าคงที่ ไม่ลดตาม request
- **Trade-off:** RDS เป็นค่าใช้จ่ายคงที่แม้ไม่มีคนใช้ ไม่มี standby และ Lambda ออกอินเทอร์เน็ตไม่ได้
- **หลักฐาน:** [`cost-worksheet.csv`](../evidence/v6-04-employers-after/cost-worksheet.csv), [`security_groups.tf`](../../infra/terraform/security_groups.tf), [`variables.tf`](../../infra/terraform/variables.tf) (`db_instance_class`)

---

## 3. จุดที่ต้องชี้แจงต่อกรรมการ

| จุด | สถานะบนระบบที่ส่ง | เหตุผล | ความเสี่ยงที่ลดไว้ / แผน | หลักฐาน |
|---|---|---|---|---|
| RDS `publicly_accessible = true` | เปิดอยู่ | นักพัฒนาต้องใช้ `psql` โหลด schema และ seed จากเครื่องตัวเอง | SG รับ 5432 เฉพาะ SG ของ Lambda และ `my_ip_cidr` ข้อเสนอ #261 บังคับ `/32` | [#260 §1.2](../evidence/v7-01/architecture-evidence-report.md), D-S2 |
| เว็บไม่มี HTTPS | ข้อจำกัด | Learner Lab ใช้ CloudFront ไม่ได้ | API เป็น HTTPS ข้อมูลส่วนบุคคลและ token วิ่งผ่าน API ไม่ใช่ผ่าน S3 website | [`s3_web.tf`](../../infra/terraform/s3_web.tf) |
| ทุก function ใช้ `LabRole` | ข้อจำกัด | Learner Lab สร้าง IAM role ไม่ได้ จึงขัดหลัก least privilege ระดับ IAM (Module03 หน้า 5) | ตรวจสิทธิ์ซ้ำใน Lambda (D-S1) และใช้ DB user `coop_app` ที่สิทธิ์จำกัด (#296 แก้สิทธิ์ในโค้ดแล้วใน PR #298 ยังไม่มีหลักฐานว่า apply บน RDS) | [`lambda.tf`](../../infra/terraform/lambda.tf), [`V5-01-infra-audit.md`](../overview/V5-01-infra-audit.md) |
| RDS single-AZ และไม่เข้ารหัส | ตั้งใจ | Multi-AZ เกินงบของ Learner Lab และ `storage_encrypted` ไม่ได้ตั้งจึงเป็น `false` | ออกแบบให้สร้างใหม่จาก repo (D-A1 ยังไม่มีหลักฐานสร้างใหม่ครบ) ข้อเสนอ #261 เปิด backup 1 วันเพื่อได้ PITR | [#260 §1.4](../evidence/v7-01/architecture-evidence-report.md) |
| ไม่มี RDS Proxy | ตั้งใจ | ลดความซับซ้อนและเวลา apply ที่ traffic ระดับนี้ | pool ต่อ context เพดาน 16 contexts ข้อเสนอ #261 ลด pool เหลือ 2 ได้เพดาน 40 | [#260 §1.3](../evidence/v7-01/architecture-evidence-report.md), D-Sc1 |
| `lambda.tf` บน main | แก้แล้วใน `599e48c` (#223) | `terraform validate` บน `main` ผ่าน | — | [#260 §1.1](../evidence/v7-01/architecture-evidence-report.md), [`terraform-and-aws-checks.txt`](../evidence/v7-01/terraform-and-aws-checks.txt) |

## 4. ข้อเสนอจาก #261 (ไม่ apply บนระบบที่ส่ง)

ตามผลตัดสิน D-1 ข้อเสนอทั้ง 3 ข้อด้านล่าง**ยังไม่อยู่บน `main` และไม่ได้ deploy** เพราะต้อง apply บน Learner Lab ในวันก่อนส่ง ซึ่งเครดิตไม่แน่นอนและเสี่ยงทำระบบ demo พัง

| ข้อเสนอ | ไฟล์ | Before (หลักฐาน #260) | After (ที่เสนอ) | ด้าน |
|---|---|---|---|---|
| เปิด automated backup | `infra/terraform/rds.tf` | `backup_retention_period = 0`, ไม่มี PITR | `backup_retention_period = 1`, RPO ≤ 5 นาที | Availability |
| บังคับ `/32` | `infra/terraform/variables.tf` | regex รับ `/0`–`/32` | รับเฉพาะ `x.x.x.x/32` และปฏิเสธ `0.0.0.0` | Security |
| คุม connection ของ Lambda | `infra/lambda/companies/db.mjs`, `lambda.tf` | pool 5 ต่อ context เพดาน 16 contexts | pool 2 ต่อ context เพดาน 40 contexts, reserved concurrency ตั้งได้เมื่อโควตาพอ | Scalability |

## 5. การตรวจความสอดคล้องกับ V7-overview

- Decision ด้าน Security, Privacy, Availability, Scalability และ Cost ตรงกับ V7-overview §4.1–4.4 และ §4.6 Decision ของ §4.5 (ตัวเลข Dashboard คำนวณสดทุกครั้งที่เปิดหน้า) ย้ายมาเป็น D-Sc2 ส่วนด้าน Performance ใช้ผล V6 (D-Pf1) แทน เพราะมีผลวัดจริง และเพิ่มหลักฐานจาก #260 กับงานที่ merge หลังเขียน V7-overview (#266, #269, #270 และผล V6-04)
- จุดชี้แจงในหัวข้อ 3 ตรงกับ V7-overview §4.7 ครบ 6 แถว (รวมแถว `lambda.tf`) และเพิ่มเรื่อง `storage_encrypted` ในแถว single-AZ
- สถานะ #261 ตรงกับ V7-overview §2 และ §6.1 คือเป็นข้อเสนอ ไม่ apply
- ส่วนที่ V7-overview §4.4–4.5 อ้างผลวัดของ #267 ใช้ไม่ได้แล้ว เพราะ #267 ถูกตัดเป็นข้อจำกัดใน D-1 รายงานนี้จึงอ้างแค่ #266 และผล V6

# V7-01-2: รายงานหลักฐานการทบทวน Architecture 6 ด้าน (#260)

> **Issue:** [#260 — `[V7-01-2] เก็บหลักฐาน Architecture 6 ด้านจาก AWS จริง`](https://github.com/KaylahJin/CS361-Project/issues/260)  
> **อ้างอิงโครงสร้าง:** [`V7-overview.md`](../../overview/V7-overview.md) §4.1–§4.7 (PR [#265](https://github.com/KaylahJin/CS361-Project/pull/265))  
> **Commit SHA ที่ตรวจสอบ:** `286451c5e8cd9f180ea069efbc3255d905f35aa4` (`main`, วันที่ 25 พ.ย. 2569)  
> **ผลรันดิบและข้อมูลที่ปิด Secret แล้ว:** [`terraform-and-aws-checks.txt`](./terraform-and-aws-checks.txt)

---

## 1. สรุปผลการตรวจสอบตาม Task ของ #260

### 1.1 `terraform validate` บน `main` (ยืนยัน `lambda.tf` ที่แก้ใน `599e48c`)
- **ผลตรวจจริง:** รัน `terraform -chdir=infra/terraform fmt -check -recursive` และ `terraform -chdir=infra/terraform validate` บน commit `286451c` (`main` หลัง merge PR #235) → **ผ่าน (`Success! The configuration is valid.`)**
- **หลักฐานเพิ่มเติม:** `npx vitest run infra/terraform/route-policy.test.mjs infra/lambda/companies/auth.test.mjs infra/lambda/companies/authorize.test.mjs` ผ่าน **95/95 tests**, `npm test` ผ่าน **63/63 files (1,121 tests)** และ `npm run build` ผ่านใน `858 ms`

### 1.2 RDS `publicly_accessible` และ Security Group Port 5432 (Module09 หน้า 30)
- **ค่าใน Terraform (`rds.tf` บรรทัด 15, `security_groups.tf` บรรทัด 35–55):**
  - `aws_db_instance.coop_db`: `publicly_accessible = true` (เพื่อให้นักพัฒนาใช้ `psql` โหลด schema/seed จากเครื่องตนเองได้)
  - `aws_security_group.rds`: รับ TCP `5432` เฉพาะจาก `aws_security_group.lambda.id` (`rds_ingress_from_lambda`) และ `var.my_ip_cidr` (`rds_ingress_from_dev_ip`)
- **ค่าที่เคยสังเกตจริงจาก AWS (`terraform.tfstate` ที่บันทึกไว้ก่อนทำลาย และ `docs/evidence/190-06` / `190-07`):**
  - `PubliclyAccessible = true` ยืนยันตรงกันทั้ง `us-east-1` (Learner Lab) และ `ap-southeast-2`
  - ในหลักฐาน [`190-06-aws-rds-security-group-inbound.txt`](../190-06-aws-rds-security-group-inbound.txt) (เก็บเมื่อ 2 พ.ย. 2569 สมัยยังมี RDS Proxy) พบ rule `0.0.0.0/0` ที่ใช้ description `Dev direct access` ตรงกับ `security_groups.tf:54` จึง**ยังไม่มีหลักฐานว่าถูกเพิ่มเองนอก Terraform** (อาจเกิดจากการส่ง `0.0.0.0/0` ผ่านตัวแปร `var.my_ip_cidr` ตอน apply)
  - **ช่องโหว่ที่พบในโค้ดปัจจุบัน:** `variables.tf` (บรรทัด 58) ยอมรับ CIDR รูปแบบ `/0` ถึง `/32` (Terraform **ไม่ได้บังคับ `/32`**) จึงยังเปิดโอกาสให้ใส่ `0.0.0.0/0` เข้า `my_ip_cidr` ได้ → **ข้อเสนอสำหรับ #261 (บันทึกในรายงาน ตามมติ D-1 ใน #263): เพิ่ม validation บังคับ `/32` เท่านั้น**

### 1.3 `max_connections` ของ RDS และเพดาน Concurrency ของ Lambda (Module10 หน้า 27)
- **สถานะการวัดจริงจาก AWS RDS (ข้อจำกัด environment):**
  - **ไม่ได้รัน `SHOW max_connections;` บน AWS RDS:** ไม่ได้เปิด stack ค้างไว้เพื่อประหยัดเครดิต Learner Lab (ทำลาย stack ด้วย `terraform destroy` หลังทดสอบ) และผลตัดสิน D-1 ใน [#263](https://github.com/KaylahJin/CS361-Project/issues/263) ไม่ให้ deploy ทดลอง config เพิ่ม (ตาม AC 1 ของ #260 ที่ให้ระบุเหตุผลหากไม่สามารถวัดสดได้)
- **การคำนวณตามสูตรอ้างอิง (เพดานบนจากสูตร ค่าจริงต่ำกว่านี้ — ไม่ใช่ค่าที่ query สด):**
  - สูตร default parameter group ของ AWS RDS PostgreSQL คือ `LEAST({DBInstanceClassMemory / 9531392}, 5000)` หากแทนด้วย RAM เต็ม `db.t4g.micro` / `db.t3.micro` (1 GiB = `1,073,741,824` bytes) จะได้ **`112` connections** ซึ่งเป็น**เพดานบนจากสูตร ค่าจริงต่ำกว่านี้** เพราะ `DBInstanceClassMemory` หักหน่วยความจำส่วนของ OS และ RDS ออกไปแล้ว
  - ค่า pool ใน `infra/lambda/companies/db.mjs` บรรทัด 16 คือ `MAX_CONNECTIONS = 5` ต่อ 1 Lambda execution context ส่วนใน `lambda.tf` ไม่ได้ตั้ง `reserved_concurrent_executions` (ค่า `-1` คือค่า default unreserved ที่เห็นใน `tfstate`)
  - แทนค่าตามสูตร **CS361 Module10 หน้า 27** โดยกัน `others = 12` (superuser/RDS internals/psql):
    $$\text{Max Lambda Concurrency} = \frac{(112 - 12) \times 0.8}{5} = 16\text{ concurrent contexts (เพดานบนจากสูตร ค่าจริงต่ำกว่านี้)}$$
  - **ข้อเสนอสำหรับรายงาน / #261:** ปัจจุบัน `MAX_CONNECTIONS = 5` ต่อ context แม้ `pg.Pool` จะเปิด connection เมื่อใช้จริงและ handler ปัจจุบันใน `infra/lambda/companies/` (นอกไฟล์ test) ไม่ได้ยิง `Promise.all` ขนาน (`attachmentGuard.mjs:43`, `planStepDecision.mjs:91`, `submitCoopPlan.mjs:87`) จึงถือ 5 เป็นกรณีแย่สุด (worst-case) การลด `MAX_CONNECTIONS` หรือจำกัด concurrency จะช่วยลดโอกาส connection exhaustion ได้ระดับหนึ่ง (อาจไม่ถึง 5 เท่า) ทั้งนี้ต้องคำนึงถึงข้อจำกัดโควตา unreserved concurrency ของบัญชี Learner Lab ด้วย

### 1.4 Backup Retention, RPO / RTO และ DR Pattern (ACA M16 หน้า 30–42)
- **ค่าที่สังเกตจาก AWS จริง (ใน archived `terraform.tfstate` ทั้ง `us-east-1` และ `ap-southeast-2`):**
  - `infra/terraform/rds.tf` ไม่ได้ระบุ `backup_retention_period` จึงได้ค่า **`backup_retention_period = 0`** (ปิด automated backup และ Point-in-Time Recovery), `multi_az = false`, `storage_encrypted = false`, `skip_final_snapshot = true`
- **DR Pattern ที่เลือก (ACA M16 หน้า 30–42):** **Backup and Restore** (เหมาะสมกับระบบการศึกษาและข้อจำกัดงบ/สิทธิ์ของ Learner Lab แทน Pilot Light / Warm Standby / Multi-Site)
- **RPO / RTO ตามสภาพปัจจุบัน vs เป้าหมายหลังแก้ใน #261:**

| ข้อมูล | สถานะปัจจุบัน (`backup_retention_period = 0`) | เป้าหมายหลังแก้ใน #261 (`backup_retention_period = 1`) |
|---|---|---|
| **ข้อมูลตั้งต้น (companies / positions / periods / students seed)** | **RPO ≈ 0** (สร้างใหม่จาก Git + `db:load`) | **RPO ≈ 0** |
| **ข้อมูลแผนและประวัติรีวิว (`coop_plans`, `plan_reviews`)** | **ข้อมูลหลังสร้าง DB หายทั้งหมด** (`backup_retention_period = 0`, `skip_final_snapshot = true` ใน `rds.tf:17` และไม่มีหลักฐานว่ามี manual snapshot) | **RPO ≤ 5 นาที** (Point-in-Time Recovery + daily automated snapshot 1 วัน) |
| **RTO (เวลาฟื้นฟูระบบ)** | **~10–15 นาที (ค่าประมาณ ยังไม่มีผลวัดจริง)** (ประมาณจาก `terraform apply` + `db:load` + `env:sync` / `web:deploy`) | **~10–15 นาที (ค่าประมาณ ยังไม่มีผลวัดจริง)** |

---

## 2. สรุปการแมปหลักฐานเข้ากับตาราง 6 ด้านใน `V7-overview.md` (§4.1–§4.7)

| หัวข้อใน `V7-overview.md` | จุดที่อ้างถึง `#260` | หลักฐานที่เก็บได้ใน `#260` | ข้อเสนอ (สำหรับรายงาน / `#261` ตามมติ D-1) |
|---|---|---|---|
| **§4.1 Security** | ค่าจริง SG 5432 และ `publicly_accessible` | `publicly_accessible = true`; `variables.tf:58` รับ CIDR `/0`–`/32` (ไม่ได้บังคับ `/32`) และใน `190-06` พบ `0.0.0.0/0` ที่ใช้ description `Dev direct access` (ไม่มีหลักฐานว่าเพิ่มเองนอก Terraform) | ข้อเสนอ: เพิ่ม validation บังคับ `my_ip_cidr` เป็น `/32` เท่านั้นใน `variables.tf` |
| **§4.2 Privacy** | *(ตรวจเพิ่มเติมร่วมกับโค้ด)* | `route-policy.test.mjs`, `auth.test.mjs`, `authorize.test.mjs` ผ่าน 95/95; `attachmentRules.mjs` (`UPLOAD/DOWNLOAD_URL_TTL_SECONDS = 300`) | คง control เดิม |
| **§4.3 Availability** | Backup retention และ RPO/RTO | พบ `backup_retention_period = 0` จริงใน `tfstate`, `multi_az = false`, `skip_final_snapshot = true`; RPO ปัจจุบัน = ข้อมูลหลังสร้าง DB หายทั้งหมด | ข้อเสนอ: ตั้ง `backup_retention_period = 1` ใน `rds.tf` |
| **§4.4 Scalability** | `max_connections` และเพดาน Lambda concurrency | `db.mjs` `MAX_CONNECTIONS = 5` (worst-case), `reserved_concurrent_executions = -1` (default unreserved), เพดานบนจากสูตร = `112` connections / `16` contexts (**ค่าจริงต่ำกว่านี้**) | ข้อเสนอ: พิจารณาลด `MAX_CONNECTIONS` ใน `db.mjs` และ/หรือคุม concurrency โดยระวังโควตา Learner Lab |
| **§4.5 Performance** | *(ตรวจเพิ่มเติมร่วมกับหลักฐาน V6)* | อ้างอิง `docs/evidence/v6-01-employers-baseline/`, `v6-02-bottleneck/` (PR #256), `v6-03/` | คงผลและวิธีปรับเดิม |
| **§4.6 Cost** | *(ตรวจเพิ่มเติมร่วมกับ `rds.tf`)* | `db.t4g.micro` (`variables.tf`) / `db.t3.micro` (มาจาก `terraform.tfvars` ในเครื่อง ไม่ได้ commit), S3 Gateway Endpoint แทน NAT | คงรูปแบบเดิม (ไม่เพิ่ม paid resource) |
| **§4.7 จุดชี้แจง (`lambda.tf`)** | รัน `terraform validate` ยืนยัน `599e48c` | `terraform validate` และ `terraform fmt -check` บน `main` (`286451c`) **ผ่าน 100%** | — |

---

## 3. ข้อเสนอสำหรับ Issue #261 (`[V7-01-3]`) จากผลของ #260 (ไม่ apply บน AWS ตามมติ D-1 #263)

> ตามผลตัดสิน D-1 ใน [#263](https://github.com/KaylahJin/CS361-Project/issues/263#issuecomment-7330016780) งาน #261 จะ **ไม่ deploy/apply Config บน AWS** แต่ให้บันทึกข้อเสนอทั้ง 3 ข้อด้านล่างพร้อมหลักฐานชุดนี้ลงใน Final Report (#280 / #281)

1. **`infra/terraform/rds.tf` — ข้อเสนอเปิด Automated Backup (`backup_retention_period = 1`):** แก้ความเสี่ยงจากค่าปัจจุบันที่ `backup_retention_period = 0` และ `skip_final_snapshot = true` เพื่อลด RPO จาก "ข้อมูลหลังสร้าง DB หายทั้งหมด" เป็น Point-in-Time Recovery (RPO ≤ 5 นาที) โดยอยู่ในโควตาพื้นที่ backup ฟรีเท่าขนาด DB ที่จัดสรร (20 GB)
2. **`infra/terraform/variables.tf` — ข้อเสนอล็อก `my_ip_cidr` ให้รับเฉพาะ `/32`:** แก้ช่องโหว่ที่ `variables.tf:58` ยอมรับ `/0`–`/32` เพื่อป้องกันการใส่ `0.0.0.0/0` (แบบที่เคยพบ rule `Dev direct access` เป็น `0.0.0.0/0` ใน `190-06`)
3. **`infra/lambda/companies/db.mjs` และ/หรือ `infra/terraform/lambda.tf` — ข้อเสนอคุม Connection Ceiling ของ Lambda → RDS:** ลด `MAX_CONNECTIONS` ต่อ context (จาก `5` ที่เป็นกรณี worst-case) หรือกำหนด `reserved_concurrent_executions` (ต้องตรวจสอบโควตาบัญชี Learner Lab ที่บังคับเหลือ unreserved concurrency ≥ 10 และจำกัด concurrency รวมของบัญชีก่อน apply)

*(หมายเหตุ: ยังไม่ได้แก้ `docs/overview/V7-overview.md` ใน PR นี้เพื่อหลีกเลี่ยง merge conflict กับ PR [#265](https://github.com/KaylahJin/CS361-Project/pull/265) ที่เปิดรอรีวิวอยู่ เมื่อ #265 merge แล้วสามารถลิงก์มายังโฟลเดอร์ `docs/evidence/v7-01/` ได้ทันที)*

# #285 [Final-07-3] ความพร้อมของระบบและข้อมูล demo + แผนสำรอง

> **Issue:** #285 (sub-issue ของ #286) · **Blocked by:** #273 · **สคริปต์ demo:** #283 · **รายการที่ต้องเตรียม:** คอมเมนต์ของ @Pawit-Billamas ใน #285
>
> ไฟล์นี้**ไม่มีรหัสผ่านหรือ secret** ใดๆ รหัสผ่านบัญชี demo ส่งกันทางส่วนตัวเท่านั้น

## 1. บัญชี demo (ไม่มีรหัสผ่าน)

| บัญชี | Role | ผูกกับ | ใช้ใน demo | สถานะ |
|---|---|---|---|---|
| `student1@example.com` | STUDENT | นักศึกษา `6600000002` | แก้และยื่นแผนร่าง (แผน A) | ☐ |
| `advisor1@example.com` | ADVISOR | ดูแล `6600000001`, `6600000002`, `6900000001`–`6900000003` | รับรองแผน B, โชว์ "ส่งกลับพร้อมเหตุผล" ด้วยแผน E | ☐ |
| `staff1@example.com` | STAFF | — | คัดกรองแผน C, Dashboard, ส่งออก CSV, นำเข้า dry-run | ☐ |
| `committee1@example.com` | COMMITTEE | — | คัดเลือกแผน D | ☐ |
| `admin1@example.com` | ADMIN | — | Dashboard, ส่งออก CSV | ☐ |
| `nobody1@example.com` | (ไม่มีใน `app_users`) | — | ล็อกอินได้แต่เรียกข้อมูลได้ 403 | ☐ |

`student1` ผูกกับ **`6600000002`** (ไม่ใช่ `6600000001` ตามรายการเดิมใน #285) เพราะ `6600000001` ไม่มี คพ.261 ตั้งใจให้ขาดไว้ใน `seed-students.sql` จึงกดยื่นแผนไม่ได้ (API ตอบ 400 `REQUIRED_COURSES_MISSING`) ต้องรัน `db:seed-users` ด้วย `SEED_STUDENT_ID=6600000002` ซึ่งจะผูก `advisor1` กับ `6600000002` ด้วย ส่วนนักศึกษาที่เหลือ `demo-plans.sql` ผูกให้

## 2. ข้อมูลที่ต้องมีบนระบบ

| รายการ | ค่าที่ต้องได้ | วิธีตรวจ | สถานะ |
|---|---|---|---|
| บริษัท | 103 แห่ง | `npm run db:load` พิมพ์ `companies loaded: 103` | ☐ |
| ตำแหน่ง | 64 ตำแหน่ง | `SELECT count(*) FROM positions;` | ☐ |
| Migration `v7_03_review_step_grants` (#296) | apply บน RDS แล้ว ถ้าไม่มี ปุ่มรับรอง/คัดกรอง/คัดเลือกจะตอบ 500 | `$PG -f infra/migrate/migrations/v7_03_review_step_grants_verify.sql` ไม่มี error | ☐ |
| Migration `v7_01` (ส่งออก CSV) | apply แล้ว | `$PG -f infra/migrate/migrations/v7_01_plan_export_verify.sql` ไม่มี error | ☐ |
| รอบ `COOP-2569-01` | มี และปิดรับ 31 ธ.ค. 2569 | หน้า "รอบเวลา" | ☐ |
| แผน A–E | 5 แผน ตามตารางข้อ 2.1 | ผลตรวจท้าย `demo-plans.sql` | ☐ |
| Bucket ไฟล์แนบ | สร้างแล้ว | `npm run attachments:deploy` | ☐ |
| CSV ตัวอย่างสำหรับนำเข้า (ไฟล์ถูก) | `infra/migrate/source/student-import/samples/students.csv` และ `student_courses.csv` | `npm run import:students:dry-run` ผ่าน | ☐ |
| CSV สำหรับโชว์ "ไฟล์ผิด" | คัดลอก `students.csv` ไว้นอก repo แล้วแก้ email แถวแรกให้ผิด (เช่น `not-an-email`) | dry-run ต้องตอบ `row 2: email is not valid` เหมือน [`270-03-bad-row.json`](../evidence/270-03-bad-row.json) และไม่มีแถวไหนถูกบันทึก | ☐ |
| ไฟล์ PDF ตัวอย่างสำหรับแนบ | PDF ใดก็ได้ ≤ 5 MB ที่ไม่มีข้อมูลส่วนบุคคล เก็บไว้ในเครื่องที่ใช้ demo | แนบในแผน A ได้ | ☐ |

### 2.1 แผนตัวอย่าง (สร้างด้วย `infra/demo/demo-plans.sql`)

| แผน | นักศึกษา | รอบ | สถานะ | ใครกดใน demo |
|---|---|---|---|---|
| A | `6600000002` | COOP-2569-01 | PREPARING | student1 แก้ แนบ PDF แล้วยื่น |
| B | `6900000001` | COOP-2569-01 | SUBMITTED | advisor1 รับรอง |
| C | `6900000002` | COOP-2569-01 | ENDORSED | staff1 คัดกรอง |
| D | `6900000003` | COOP-2569-01 | ELIGIBLE | committee1 คัดเลือก |
| E | `6600000001` | DEMO-2569-00 (ปิดรับ 15 พ.ย.) | SUBMITTED | แสดงในตาราง "รายการค้างหรือเกินกำหนด" บน Dashboard และให้ advisor1 โชว์ "ส่งกลับพร้อมเหตุผล" |

แผน E ใช้รอบ `DEMO-2569-00` เพราะรอบ `COOP-2569-01` ปิดรับ 31 ธ.ค. จึงยังไม่เลยกำหนด รอบนี้จะขึ้นในหน้า "รอบเวลา" ด้วยชื่อ "รอบสาธิตที่ปิดรับแล้ว (demo)" เพราะ `listPeriods` คืนทุกรอบ ผู้พรีเซนต์ควรรู้ไว้ถ้ากรรมการถาม

กรรมการคัดเลือกได้ (capacity = 2) แต่โชว์กรณีเกินโควตาไม่ได้ เพราะมีแผน ELIGIBLE แผนเดียว

**ข้อควรระวัง:** การกดใน demo เปลี่ยนสถานะจริง ถ้าซ้อมแล้วต้องเริ่มใหม่ ให้รันส่วน "ล้างข้อมูล demo" ท้าย `demo-plans.sql` แล้วรันไฟล์ซ้ำ

## 3. ขั้นตอนเตรียมระบบ (หลัง #273 สร้างระบบเสร็จ)

> ⚠️ **ถ้า RDS ของ #273 โหลดข้อมูลไว้แล้ว ไม่ต้องรัน `db:load` ซ้ำ** ถ้าต้องรันจริง:
> - `db:load` จะให้ตั้งรหัสของ `coop_app` ใหม่ (`\password coop_app`) **ต้องพิมพ์ให้ตรงกับ `app_db_password` ใน `terraform.tfvars`** ถ้าไม่ตรง Lambda จะต่อ DB ไม่ได้และทุก API จะใช้ไม่ได้
> - ใช้ `--no-seed-users` เพราะตอนนั้นยังไม่ได้ export `COOP_APPROVED_*_SUB` (ทำในข้อ 4) ถ้าไม่ใส่ `db:load` จะจบด้วย error

```bash
# 1. ระบบและข้อมูลหลัก (ข้ามได้ถ้า #273 โหลดไว้แล้ว)
npm run db:load -- --no-seed-users
npm run attachments:deploy

# 2. รอบ COOP-2569-01 และนักศึกษาทดสอบ 69000000xx
PG="psql -h $(terraform -chdir=infra/terraform output -raw rds_endpoint) -U $(terraform -chdir=infra/terraform output -raw db_username) -d $(terraform -chdir=infra/terraform output -raw db_name) -v ON_ERROR_STOP=1"
$PG -f infra/migrate/source/coop-seed/seed-ownership.sql
$PG -f infra/migrate/source/coop-seed/coop-seed.sql

# 2.1 ตรวจ migration ที่ demo ต้องใช้ (ต้องไม่มี error)
$PG -f infra/migrate/migrations/v7_03_review_step_grants_verify.sql
$PG -f infra/migrate/migrations/v7_01_plan_export_verify.sql
# ถ้า v7_03 verify ล้ม: apply ก่อนแล้วรัน verify ซ้ำ
# $PG -f infra/migrate/migrations/v7_03_review_step_grants_upgrade.sql

# 3. บัญชี Cognito 6 บัญชี (รหัสผ่านอยู่ในตัวแปร ไม่เขียนลงไฟล์)
POOL=$(terraform -chdir=infra/terraform output -raw cognito_user_pool_id)
read -rs DEMO_PASSWORD   # พิมพ์รหัสผ่าน (≥ 12 ตัวอักษร) แล้วกด Enter
for u in student1 advisor1 staff1 committee1 admin1 nobody1; do
  aws cognito-idp admin-create-user --user-pool-id "$POOL" --username "$u@example.com" \
    --user-attributes Name=email,Value="$u@example.com" Name=email_verified,Value=true \
    --message-action SUPPRESS >/dev/null
  aws cognito-idp admin-set-user-password --user-pool-id "$POOL" --username "$u@example.com" \
    --password "$DEMO_PASSWORD" --permanent
done

# 4. ดึง sub ของแต่ละ role แล้วผูกเข้า app_users (ไม่ต้องผูก nobody1)
sub() { aws cognito-idp admin-get-user --user-pool-id "$POOL" --username "$1@example.com" \
  --query "UserAttributes[?Name=='sub'].Value" --output text; }
export COOP_APPROVED_STUDENT_SUB=$(sub student1) COOP_APPROVED_ADVISOR_SUB=$(sub advisor1) \
       COOP_APPROVED_STAFF_SUB=$(sub staff1) COOP_APPROVED_ADMIN_SUB=$(sub admin1) \
       COOP_APPROVED_COMMITTEE_SUB=$(sub committee1)
SEED_STUDENT_ID=6600000002 npm run db:seed-users   # student1 = 6600000002

# 5. แผนตัวอย่าง A–E
$PG -f infra/demo/demo-plans.sql

# 6. ตรวจ
npm run verify:api && npm run verify:roles && npm run verify:scope
```

## 4. แผนสำรองถ้า Learner Lab ใช้ไม่ได้

| ช่วงในสคริปต์ #283 | ไฟล์คลิป | ภาพหน้าจอสำรอง | อัดแล้ว |
|---|---|---|---|
| 1 | `demo-01.mp4` | `demo-01-*.png` | ☐ |
| 2 | `demo-02.mp4` | `demo-02-*.png` | ☐ |
| 3 | `demo-03.mp4` | `demo-03-*.png` | ☐ |
| 4 | `demo-04.mp4` | `demo-04-*.png` | ☐ |
| 5 | `demo-05.mp4` | `demo-05-*.png` | ☐ |
| 6 | `demo-06.mp4` | `demo-06-*.png` | ☐ |

- อัดตามสคริปต์ 6 ช่วงใน #283 บนระบบจริง ช่วงละ 1 คลิป และแคปหน้าจอทุกขั้นไว้ด้วย เผื่อเปิดคลิปไม่ได้
- **ก่อนอัด:** ปิดแถบที่มีรหัสผ่าน, token หรือ endpoint ของ RDS และไม่ให้เห็น DevTools หรือ terminal ที่มี secret
- **เก็บ 2 ที่:** (1) เครื่องที่ใช้พรีเซนต์ ในโฟลเดอร์ที่เปิดได้แบบออฟไลน์ (2) Google Drive ของทีม หรือแฟลชไดรฟ์
- **สลับเมื่อ:** ล็อกอินไม่ได้, API ตอบ error เกิน 1 ครั้ง หรือหน้าโหลดนานเกิน 30 วินาที ให้ผู้พรีเซนต์บอกว่า "สลับไปคลิปที่อัดจากระบบจริง" แล้วเปิดคลิปของช่วงนั้นต่อทันที

### 4.1 ซ้อมสลับแผนสำรอง 1 รอบ

| วันเวลา | ผู้ซ้อม | ช่วงที่สลับ | เวลาที่ใช้สลับ | ผล |
|---|---|---|---|---|
| _กรอก_ | _กรอก_ | _กรอก_ | _กรอก_ | ☐ ผ่าน |

## 5. เช็กลิสต์เช้าวันที่ 4 ธ.ค. (ก่อน 8:30)

- [ ] Start Learner Lab และต่ออายุ credential (`aws sts get-caller-identity` ผ่าน)
- [ ] RDS สถานะ `available`
- [ ] ถ้า IP เปลี่ยน: แก้ `my_ip_cidr` แล้ว `terraform apply` (ใช้ `/32`)
- [ ] เปิดหน้าเว็บ แล้วล็อกอินครบ 6 บัญชีตามตารางข้อ 1
- [ ] แผน A–E อยู่ในสถานะเริ่มต้น ถ้าซ้อมแล้วให้ล้างแล้วรัน `demo-plans.sql` ใหม่
- [ ] Dashboard ของ `staff1` เห็นแผน E ในตารางเกินกำหนด
- [ ] เปิดคลิปแผนสำรองได้จากเครื่องพรีเซนต์ แบบไม่ต่ออินเทอร์เน็ต

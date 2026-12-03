# V5 Reproducibility and Deployment Guide

เอกสารนี้รวบรวมเส้นทางจากเครื่องใหม่จนถึงระบบที่ deploy และตรวจสอบได้สำหรับ `#226`
และใช้เป็นวิธีการพิสูจน์จากศูนย์สำหรับ `#273`

## 1. ขอบเขตและข้อจำกัด

- รันทุกคำสั่งจาก Git Bash บน Windows เว้นแต่ระบุเป็นอย่างอื่น
- ใช้ AWS account และ region ที่เหมาะสมก่อนทุกครั้ง
- AWS Academy Learner Lab credentials หมดอายุได้ จึงต้องตรวจ `aws sts get-caller-identity` ก่อน
- ห้าม commit `terraform.tfvars`, `terraform.tfstate`, ไฟล์ plan, `.env`, AWS credentials หรือรหัสผ่านบัญชีทดสอบ
- ห้ามทำ live apply/destroy กับ stack ที่ทีมใช้ร่วมกันโดยไม่มีการประสานงาน

## 2. เตรียมเครื่องมือและ source

```bash
git clone https://github.com/KaylahJin/CS361-Project.git
cd CS361-Project
git checkout <commit-sha>
git rev-parse HEAD

node --version
npm --version
terraform version
aws --version
psql --version
npm install
npm install --omit=dev --prefix infra/lambda/companies
```

บันทึก commit SHA, วันเวลา, OS/command shell และผลตรวจเครื่องมือไว้ใน evidence log

## 3. ตรวจสอบ unit/build ก่อน deploy

```bash
npm test
npm run build
```

Unit test ไม่ติดต่อ AWS; การมีผล pass ไม่ได้พิสูจน์ live AWS deploy

## 4. ตั้งค่า AWS credentials

คัดลอกค่า `[default]` ล่าสุดจาก AWS Details → AWS CLI ไปที่ `~/.aws/credentials`
แล้วตรวจสอบ:

```bash
aws sts get-caller-identity
aws configure get region
```

หากได้ `ExpiredToken` หรือ `InvalidClientTokenId` ให้ refresh credentials แล้วตรวจใหม่

## 5. ตั้งค่า Terraform แบบปลอดภัย

```bash
cd infra/terraform
cp terraform.tfvars.example terraform.tfvars
terraform init
```

แก้ `terraform.tfvars` ทั้งสี่ค่าจำเป็น:

- `name_prefix` ต้องขึ้นต้นด้วยตัวอักษรพิมพ์เล็ก มี lowercase/digit/hyphen เท่านั้น ไม่ซ้ำกับทีม
- `db_password` อย่างน้อย 8 ตัวอักษร ห้าม `/`, `@`, `"`, และช่องว่าง
- `my_ip_cidr` ใช้ public IP ของเครื่องตามด้วย `/32`
- `app_db_password` ใช้รหัสผ่านเฉพาะบัญชี application role ไม่ซ้ำ master password

เมื่อเปลี่ยน `name_prefix` แล้ว Terraform จะมองว่าเป็น stack ใหม่หรือจะทำให้ resources ถูกแทนที่
อย่าเปลี่ยน prefix ของ stack ที่มีอยู่และใช้ฐานข้อมูลสำคัญ

## 6. ตรวจสอบและ deploy infrastructure

```bash
terraform validate
terraform plan -input=false
terraform apply
```

ทุกครั้งต้องอ่าน `plan` และระบุ:

- resource ที่ create/change/destroy
- account/region
- prefix และชื่อ resource
- การเปลี่ยน RDS/database ที่อาจทำข้อมูลเสียหาย

หยุด deploy หากผล plan ไม่ตรงกับ stack ที่ตั้งใจสร้าง

## 7. โหลด schema, migrations และ seed

จาก repo root:

```bash
cd ../..
npm run db:load -- --no-seed-users
```

`npm run db:load` โหลด schema/seed และ migrations V3/V7 ที่รองรับ รวมถึง
`v7_03`; ไม่ต้องรัน `npm run db:migrate-v7` ซ้ำ เพราะคำสั่งนั้นไม่รวม
`v7_03` และ migrations ถูกรันโดย `db:load` อยู่แล้ว
คำสั่งรองรับ rerun และจะข้าม schema/seed หาก database โหลดแล้ว
`--no-seed-users` ใช้ใน fresh setup ก่อนสร้างบัญชี Cognito; หลังสร้างบัญชี
และ export approved `sub` แล้วจึงรัน `npm run db:seed-users` ในขั้นตอนด้านล่าง
ห้ามรัน `npm run db:load -- --reset` กับข้อมูลที่ต้องเก็บรักษา

เตรียมข้อมูลนักศึกษาทดสอบจาก seed ที่มี ownership guard หลัง migration:

```bash
TF_DIR=infra/terraform
PGHOST="$(terraform -chdir="$TF_DIR" output -raw rds_endpoint)"
PGDATABASE="$(terraform -chdir="$TF_DIR" output -raw db_name)"
PGUSER="$(terraform -chdir="$TF_DIR" output -raw db_username)"
read -r -s -p "DB password: " PGPASSWORD; printf '\n'; export PGPASSWORD
psql -h "$PGHOST" -U "$PGUSER" -d "$PGDATABASE" -v ON_ERROR_STOP=1 \
  -f infra/migrate/source/coop-seed/seed-ownership.sql
psql -h "$PGHOST" -U "$PGUSER" -d "$PGDATABASE" -v ON_ERROR_STOP=1 \
  -f infra/migrate/source/coop-seed/coop-seed.sql
unset PGPASSWORD
```

สคริปต์ seed สร้าง period `COOP-2569-01` และนักศึกษาทดสอบ 5 คนแบบ rerunnable
ตรวจสอบว่า seed สำเร็จก่อนสร้าง account:

```bash
psql -h "$PGHOST" -U "$PGUSER" -d "$PGDATABASE" -c \
  "SELECT student_id, first_name, gpa FROM students
   WHERE student_id BETWEEN '6900000001' AND '6900000005'
   ORDER BY student_id;"
```

### Cognito setup and verification

Public self-sign-up ถูกปิด บัญชีทดสอบต้องสร้างโดยผู้ดูแลผ่าน AWS CLI
ตรวจสอบว่า AWS credentials ใช้ได้และ Terraform สร้าง User Pool แล้วก่อนทำขั้นตอนนี้:

```bash
set -euo pipefail
aws sts get-caller-identity
POOL_ID="$(terraform -chdir=infra/terraform output -raw cognito_user_pool_id)"
```

ทำขั้นตอนสร้างบัญชี, ตั้ง password, map `sub` และ seed roles ต่อเนื่องใน
Git Bash session เดียวกัน เพื่อให้ environment variables ยังอยู่

บัญชีที่ใช้ทดสอบ:

| Email | Application role |
|---|---|
| `student1@example.com` | STUDENT |
| `student2@example.com` | STUDENT |
| `student3@example.com` | STUDENT |
| `student4@example.com` | STUDENT |
| `student5@example.com` | STUDENT |
| `advisor1@example.com` | ADVISOR |
| `staff1@example.com` | STAFF |
| `admin1@example.com` | ADMIN |
| `committee1@example.com` | COMMITTEE |
| `nobody1@example.com` | ไม่มี role ใช้ทดสอบ 403 |

บัญชี Student ผูกกับข้อมูลจาก `coop-seed.sql` ตามลำดับ:

| Cognito account | `students.student_id` | Seed student |
|---|---:|---|
| `student1@example.com` | `6900000001` | S01 |
| `student2@example.com` | `6900000002` | S02 |
| `student3@example.com` | `6900000003` | S03 |
| `student4@example.com` | `6900000004` | S04 |
| `student5@example.com` | `6900000005` | S05 |

สร้างบัญชีที่ยังไม่มีใน User Pool เท่านั้น คำสั่งนี้ปิดการส่งอีเมลเชิญ
และไม่สร้างซ้ำเมื่อพบ username อยู่แล้ว:

```bash
create_test_user() {
  local email="$1"

  if aws cognito-idp admin-get-user \
    --user-pool-id "$POOL_ID" --username "$email" >/dev/null 2>&1; then
    echo "already exists: $email"
  else
    aws cognito-idp admin-create-user \
      --user-pool-id "$POOL_ID" \
      --username "$email" \
      --message-action SUPPRESS \
      --user-attributes Name=email,Value="$email" Name=email_verified,Value=true
    NEW_TEST_USERS+=("$email")
    echo "created: $email"
  fi
}

NEW_TEST_USERS=()
create_test_user student1@example.com
create_test_user student2@example.com
create_test_user student3@example.com
create_test_user student4@example.com
create_test_user student5@example.com
create_test_user advisor1@example.com
create_test_user staff1@example.com
create_test_user admin1@example.com
create_test_user committee1@example.com
create_test_user nobody1@example.com
```

กำหนด permanent password แยกให้แต่ละบัญชี โดยรับผ่าน prompt แบบไม่แสดง
และไม่ใส่ password ใน command history, source code หรือ log:

```bash
set_test_password() {
  local email="$1"
  local password
  read -r -s -p "Permanent password for $email: " password
  printf '\n'
  aws cognito-idp admin-set-user-password \
    --user-pool-id "$POOL_ID" \
    --username "$email" \
    --password "$password" \
    --permanent
  unset password
}

for email in "${NEW_TEST_USERS[@]}"; do
  set_test_password "$email"
done
```

Password ต้องยาวอย่างน้อย 12 ตัว และมี lowercase, uppercase, number และ symbol
ตาม policy ใน `infra/terraform/cognito.tf` บัญชีทุกบัญชีควรใช้ password ที่ต่างกัน
Student ใช้ชื่อบัญชีต่อเนื่อง `student1`–`student5` และตั้งรหัสผ่านคนละชุด
ลูปนี้จะตั้งรหัสผ่านเฉพาะบัญชีที่เพิ่งสร้าง ไม่แตะบัญชีที่มีอยู่แล้ว
หากตั้งใจ reset ให้เรียก `set_test_password <email>` แยกต่างหากหลังได้รับอนุมัติ
หาก AWS CLI ปฏิเสธคำสั่ง admin ให้บันทึก error แล้วหยุด; ห้ามเปิด self-sign-up
เพื่อเลี่ยงข้อจำกัดสิทธิ์

ดึง `sub` ของบัญชีที่อนุมัติแล้วส่งให้ `db:seed-users` ผ่าน environment
อย่ากำหนด `nobody1@example.com` เพราะต้องคงเป็น unmapped:

```bash
get_sub() {
  local sub
  sub="$(aws cognito-idp admin-get-user \
    --user-pool-id "$POOL_ID" \
    --username "$1" \
    --query 'UserAttributes[?Name==`sub`].Value | [0]' \
    --output text)"
  if [ -z "$sub" ] || [ "$sub" = "None" ]; then
    echo "error: Cognito sub not found for $1" >&2
    return 1
  fi
  printf '%s\n' "$sub"
}

COOP_APPROVED_STUDENT_SUBS="$(get_sub student1@example.com),$(get_sub student2@example.com),$(get_sub student3@example.com),$(get_sub student4@example.com),$(get_sub student5@example.com)"
SEED_STUDENT_IDS="6900000001,6900000002,6900000003,6900000004,6900000005"
COOP_APPROVED_ADVISOR_SUB="$(get_sub advisor1@example.com)"
COOP_APPROVED_STAFF_SUB="$(get_sub staff1@example.com)"
COOP_APPROVED_ADMIN_SUB="$(get_sub admin1@example.com)"
COOP_APPROVED_COMMITTEE_SUB="$(get_sub committee1@example.com)"
export COOP_APPROVED_STUDENT_SUBS SEED_STUDENT_IDS
export COOP_APPROVED_ADVISOR_SUB
export COOP_APPROVED_STAFF_SUB COOP_APPROVED_ADMIN_SUB
export COOP_APPROVED_COMMITTEE_SUB
npm run db:seed-users
```

ตรวจผลว่า `app_users` มี role ที่คาดไว้ และไม่มี `nobody1@example.com`
จากนั้นใส่ password ใน environment แบบไม่แสดงตัวอักษร ก่อนรัน verification:

```bash
read -r -s -p "Student password: " COOP_STUDENT_PASSWORD; printf '\n'; export COOP_STUDENT_PASSWORD
read -r -s -p "Advisor password: " COOP_ADVISOR_PASSWORD; printf '\n'; export COOP_ADVISOR_PASSWORD
read -r -s -p "Staff password: " COOP_STAFF_PASSWORD; printf '\n'; export COOP_STAFF_PASSWORD
read -r -s -p "Admin password: " COOP_ADMIN_PASSWORD; printf '\n'; export COOP_ADMIN_PASSWORD
read -r -s -p "Unmapped password: " COOP_UNMAPPED_PASSWORD; printf '\n'; export COOP_UNMAPPED_PASSWORD

export OWN_STUDENT=6900000001
npm run verify:auth
npm run verify:roles
npm run verify:scope

unset COOP_STUDENT_PASSWORD COOP_ADVISOR_PASSWORD COOP_STAFF_PASSWORD
unset COOP_ADMIN_PASSWORD COOP_UNMAPPED_PASSWORD
```

บัญชี COMMITTEE สร้างและ map ได้ตามขั้นตอนข้างต้น; หากทดสอบ login ด้วยบัญชีนี้
ให้กรอกรหัสผ่านในหน้าล็อกอินโดยตรง และอย่าบันทึกรหัสผ่านลง command history หรือ evidence

`db:seed-users` ต้องได้รับ approved Cognito `sub` ใน environment เท่านั้น
และห้ามบันทึก password ลง source หรือ evidence/log

## 8. Sync environment และ deploy application

```bash
npm run env:sync
npm run lambda:deploy -- -auto-approve
npm run attachments:deploy
npm run web:deploy
```

หากไม่ต้องการ `-auto-approve` ให้รัน `npm run lambda:deploy` และอ่าน Terraform prompt เอง
สคริปต์ที่ rerun ซ้ำควรเป็นแบบ idempotent และต้องจบด้วย post-deploy check

ขั้นตอนนี้ deploy S3 สอง bucket ที่มีหน้าที่แยกกัน โดยต้องรันหลัง `terraform apply`
เพราะสคริปต์อ่านชื่อ bucket และค่า environment จาก Terraform outputs:

- `npm run attachments:deploy` สร้าง/ซ่อม bucket สำหรับไฟล์แนบของแผนงาน เป็น private bucket
  เปิด Block Public Access และ encryption; คำสั่งนี้ตั้งค่า bucket เท่านั้น ไม่ได้อัปโหลดไฟล์แนบ
- `npm run web:deploy` build frontend และอัปโหลดไฟล์ไปยัง S3 static website bucket
  bucket นี้เปิดอ่านหน้าเว็บแบบ public; สคริปต์ตรวจ URL หลัง deploy และแสดง URL เมื่อสำเร็จ

ชื่อ bucket และ URL ตรวจได้ด้วย `terraform -chdir=infra/terraform output -raw attachments_bucket_name`,
`terraform -chdir=infra/terraform output -raw web_bucket_name` และ
`terraform -chdir=infra/terraform output -raw web_url` ตามลำดับที่ต้องการ
เว็บไซต์ใช้ S3 website endpoint แบบ HTTP ตามข้อจำกัดของ AWS Academy; อย่าเปิด public access
ให้ bucket สำหรับไฟล์แนบ

## 9. Verify

รัน API/database checks โดยไม่ใส่ password ในคำสั่ง:

```bash
npm run verify:api
npm run verify:auth
npm run verify:roles
npm run verify:scope
```

ตั้งค่ารหัสผ่านบัญชีทดสอบด้วย `read -rsp` และลบตัวแปรทันทีหลัง verify

นอกเหนือจาก script ให้ตรวจ:

- Infrastructure: Terraform plan/apply และ AWS resources
- Database: schema, migrations, counts และ role mappings
- API: public/authorized route และ HTTP status
- Authentication: login ทุก role และ unmapped account
- Web: URL ตอบ HTTP 200 และหน้าหลักแสดงผล

## 10. บันทึก evidence

เก็บ log ที่ `docs/evidence/226-reproducibility-log.txt` และ
`docs/evidence/final-02/`

ต้องมี:

- commit SHA
- start/end timestamp และ elapsed time
- tool versions
- AWS caller identity และ account/region โดยปิด secret
- Terraform validate/plan/apply log
- script/verification output
- migration และ seed output
- URL เว็บไซต์
- screenshots login แต่ละ role
- tester result และ limitation

ห้ามบันทึก `terraform.tfvars`, DB password, AWS session token, Cognito password หรือรหัสลับใน evidence

## 11. Rerun และ recovery

- rerun Terraform apply เมื่อไม่มี code change ควร report no changes
- rerun Lambda deploy เมื่อ source/package ไม่เปลี่ยนควรไม่สร้าง resource ที่ซ้ำ
- rerun DB load จะข้าม seed/ทำ migration กับ account mapping ใหม่
- rerun Web deploy จะซ่อม public access/policy และอัปเดต asset
- credentials หมดอายุ: refresh และ rerun
- public IP เปลี่ยน: update `my_ip_cidr` แล้ว apply
- Cognito pool/API recreated: sync `.env` และ rebuild/redeploy web

## 12. Known issues

1. AWS Academy SCP อาจปฏิเสธ IAM/S3 object-lock operations ตามสิทธิ์ Lab
2. Terraform state เป็น local state และต้องถูกเก็บอย่างปลอดภัย นอก repository
3. Learner Lab credentials expire
4. RDS/S3/DNS provisioning อาจใช้เวลานานหรือมี capacity constraint
5. Public IP อาจเปลี่ยน ทำให้ psql timeout
6. `name_prefix` ต้องพิมพ์เล็กและไม่ซ้ำ การเปลี่ยน prefix อาจทำ resource/database ถูกแทนที่


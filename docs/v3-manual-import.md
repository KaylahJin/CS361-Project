# คู่มือการเตรียมไฟล์, รันสคริปต์, ตรวจผล และแก้ไขข้อมูลที่ไม่ผ่าน

---


## 1. เอกสารรูปแบบไฟล์และวิธีจัดการข้อมูลเดิม

### 1.1 ข้อกำหนดรูปแบบไฟล์ (CSV File Format Specification)

ไฟล์ CSV ทุกไฟล์ต้องเข้ารหัสแบบ UTF-8 (Comma-delimited) โดยมีคอลัมน์ดังนี้:

#### ก. ข้อมูลนักศึกษา (students.csv)
- student_id (Text, 10 หลัก, Required, Primary Key): เช่น 6100000001
- first_name (Text, Required): ชื่อภาษาไทย เช่น เอเอ
- last_name (Text, Required): นามสกุล เช่น สะกะดุ้ง
- email (Text, Required): อีเมลมหาวิทยาลัย เช่น test.aa@example.ac.th
- phone (Text, Nullable): เบอร์โทรศัพท์ รองรับทั้ง 08xxxxxxxx และ +66xxxxxxxxx (อนุญาตให้ว่างได้)
- birth_date (Date, Nullable): รูปแบบ YYYY-MM-DD เช่น 2002-01-15 (อนุญาตให้ว่างได้)
- curriculum (Text/Integer, Required): รหัสหลักสูตร เช่น 61, 66
- gpa (Decimal 2 ตำแหน่ง, Nullable): เช่น 3.20 (อนุญาตให้ว่างได้)

#### ข. ข้อมูลผลการเรียนรายวิชา (student_courses.csv)
- student_id (Text, 10 หลัก, Foreign Key อ้างอิง students.student_id)
- course_code (Text, Required): รหัสวิชา รองรับภาษาไทย เช่น คพ.101, คพ.213
- status (Enum/Text, Required): สถานะการเรียน รับค่า PASSED, FAILED, ENROLLED
- grade_point (Decimal 2 ตำแหน่ง, Nullable): เช่น 3.50, 0.00 (กรณีสถานะ ENROLLED ให้เว้นว่าง ระบบจะแปลงเป็น NULL)

> **หมายเหตุ:** การผูกข้อมูลอาจารย์ที่ปรึกษา (`advisor_student_assignments`) จะถูกจัดการผ่านคำสั่ง `npm run db:seed-users` (`infra/seed-app-users.sh`) ตาม Cognito User Pool โดยตรง จึงไม่มีการนำเข้าผ่านสคริปต์นี้


### 1.2 นโยบายการระบุ Key และการจัดการข้อมูลเดิม (Idempotent Upsert Policy)

1. **Key ที่ใช้ระบุข้อมูล:**
   - ข้อมูลนักศึกษา: ใช้ student_id
   - ข้อมูลรายวิชา: ใช้คู่ student_id + course_code

2. **กติกาการจัดการข้อมูลเดิม:**
   - **กรณีข้อมูลใหม่:** ทำการ INSERT เข้าตาราง
   - **กรณีมีข้อมูลเดิมและค่าเปลี่ยนแปลง:** ทำการ UPDATE เฉพาะฟิลด์ที่เปลี่ยน
   - **กรณีมีข้อมูลเดิมและค่าตรงกันทั้งหมด:** นับเป็น SKIPPED และไม่สั่งเขียนข้อมูลซ้ำ
   - **Foreign Key Violation:** หากพบ student_id ในรายวิชาที่ไม่มีในฐานข้อมูล ระบบจะยกเลิกทั้งไฟล์และไม่เขียนข้อมูลใด
   - **Atomic Import:** ต้องรันทั้งสองไฟล์ใน Database Transaction เดียวกัน ทุกข้อผิดพลาดหรือฐานข้อมูลไม่พร้อมรับขึ้นทำให้ transaction rollback โดยข้อมูลและแผนเดิมคงอยู่
   - **Dry Run:** ตรวจรูปแบบและแสดงรายการผลก่อนการนำเข้า โดยไม่เริ่ม transaction ที่เขียนข้อมูลหรือบันทึก import_audit
   - **Import Audit:** การนำเข้าสำเร็จจะบันทึกผู้นำเข้า (`imported_by`) และเวลาที่นำเข้า (`imported_at`) ลงตาราง `import_audit`

---

## 2. คู่มือการเตรียมไฟล์, รันสคริปต์, ตรวจผล และแก้ไขข้อมูลที่ไม่ผ่าน

### 2.1 การตั้งค่า Environment Variables
ระบุค่าในไฟล์ .env ที่ root directory ของโปรเจกต์:

```env
PGHOST=<RDS-Endpoint-หรือ-Host>
PGPORT=5432
PGDATABASE=coop_db
PGUSER=postgres
PGPASSWORD=<DB-Password>
PGSSLMODE=require
```

### 2.2 คำสั่งการทำงาน
1. **ทดสอบความถูกต้องโดยไม่เขียนลงฐานข้อมูล (Dry-run):**
   ```bash
   npm run import:students:dry-run -- --students=<path> --courses=<path> --report=<path>
   ```
2. **นำเข้าข้อมูลจริงลงฐานข้อมูล (Import Run):**
   ```bash
   npm run import:students -- --students=<path> --courses=<path> --report=<path> --imported-by=<ชื่อผู้ดูแล>
   ```
3. **ทดสอบการทำงานซ้ำ (Idempotency Re-run):**
   ```bash
   npm run import:students -- --students=<path> --courses=<path> --report=<path> --imported-by=<ชื่อผู้ดูแล>
   ```

### 2.3 การแก้ไขปัญหาเบื้องต้น (Troubleshooting)

หลังสคริปต์ทำงานเสร็จสิ้น ระบบจะสรุปผลออกทางหน้าจอ Console และบันทึกผลการทำงานแบบละเอียดลงในไฟล์ reports/import-report.json เสมอ

| ปัญหาที่พบ | สาเหตุ | วิธีการแก้ไข |
|---|---|---|
| failed > 0 ในตารางวิชา | student_id ในไฟล์วิชาไม่มีอยู่ใน students.csv (FK Violation) | เพิ่ม นศ. ลงใน students.csv หรือลบวิชาที่ไม่มีเจ้าของออก |
| failed > 0 จากข้อมูลผิด | วันที่ผิด, GPA ไม่ใช่ตัวเลข, หรือรหัส นศ. ไม่ครบ 10 หลัก | ตรวจดู row number ใน reports/import-report.json แล้วแก้ไฟล์ CSV |
| สคริปต์ค้าง ไม่ขยับ | ติด Lock Contention จากคำสั่ง SELECT ... FOR UPDATE | สั่งปลด lock ใน DB: `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE pid <> pg_backend_pid() AND datname = current_database();` |
| Error: no encryption | ไม่ได้ระบุ SSL ในการต่อ Remote RDS | ใส่ `PGSSLMODE=require` ในไฟล์ .env |

### 2.4 เกณฑ์รับรองการนำเข้า
- รันไฟล์เดิมซ้ำ 2 ครั้ง: จำนวน student และ student_course ไม่เพิ่ม
- ไฟล์ที่มีแถวผิด: แก้หรือยกเลิกก่อนจึงไม่มีแถวใดเขียนลงฐานข้อมูล และรายงานระบุไฟล์กับหมายเลขแถว
- นักศึกษาที่มีแผนหรือ `plan_reviews` อยู่แล้ว: การนำเข้าข้อมูลนักศึกษาอัปเดตเฉพาะตารางนักศึกษาและผลการเรียน โดยไม่แก้แผนหรือประวัติการตรวจ
- การนำเข้าสำเร็จต้องมีแถวใน `import_audit` พร้อมผู้นำเข้าและเวลาที่บันทึก
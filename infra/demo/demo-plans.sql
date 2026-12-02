-- =====================================================================
-- demo-plans.sql — แผนตัวอย่างสำหรับ demo วันที่ 4 ธ.ค. 2569 (#285)
--
-- ต้องรันก่อน (ตามลำดับ):
--   1. npm run db:load
--   2. psql ... -f infra/migrate/source/coop-seed/seed-ownership.sql
--   3. psql ... -f infra/migrate/source/coop-seed/coop-seed.sql   (รอบ COOP-2569-01 + นักศึกษา 69000000xx)
--   4. SEED_STUDENT_ID=6600000002 npm run db:seed-users
--      (ตั้ง COOP_APPROVED_*_SUB ครบ 5 role รวม COMMITTEE; student1 ต้องผูกกับ 6600000002)
--   5. migration v7_03_review_step_grants ต้องอยู่บน RDS แล้ว (#296)
--      ไม่งั้นปุ่มรับรอง/คัดกรอง/คัดเลือกตอบ 500
--
-- รัน:
--   psql -h <rds_endpoint> -U <db_username> -d <db_name> -v ON_ERROR_STOP=1 -f infra/demo/demo-plans.sql
--
-- สิ่งที่สร้าง (ไม่มีรหัสผ่านหรือ secret):
--   A. แผนร่าง (PREPARING)  6600000002  COOP-2569-01   ให้นักศึกษา (student1) เปิดแก้และยื่น
--      (6600000002 ผ่านเกณฑ์ทุกข้อ ส่วน 6600000001 ขาด คพ.261 จึงยื่นไม่ได้:
--       API ตอบ 400 REQUIRED_COURSES_MISSING)
--   B. SUBMITTED            6900000001  COOP-2569-01   ให้อาจารย์ (advisor1) กดรับรองสด
--   C. ENDORSED             6900000002  COOP-2569-01   ให้เจ้าหน้าที่ (staff1) กดคัดกรองสด
--   D. ELIGIBLE             6900000003  COOP-2569-01   ให้กรรมการ (committee1) กดคัดเลือกสด
--   E. SUBMITTED เกินกำหนด  6600000001  DEMO-2569-00   รอบที่ปิดรับแล้ว ให้ขึ้นในตาราง "รายการค้างหรือเกินกำหนด" ของ Dashboard
--
-- รันซ้ำได้: ถ้านักศึกษามีแผนในรอบนั้นอยู่แล้ว จะข้าม ไม่สร้างซ้ำ และไม่แตะแผนเดิมนั้น
-- (ส่วนที่ 4 แก้เฉพาะแผนที่ student_note ขึ้นต้นด้วย 'demo:' ซึ่งสคริปต์นี้สร้าง)
-- ล้างทิ้ง: ดูส่วนท้ายไฟล์
-- =====================================================================

\set ON_ERROR_STOP on
BEGIN;

-- ---------------------------------------------------------------------
-- 0. ตรวจว่าขั้นก่อนหน้าครบ
-- ---------------------------------------------------------------------
DO $$
DECLARE
    missing TEXT;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM periods WHERE period_id = 'COOP-2569-01') THEN
        RAISE EXCEPTION 'ไม่พบรอบ COOP-2569-01: รัน seed-ownership.sql และ coop-seed.sql ก่อน';
    END IF;

    SELECT string_agg(e, ', ') INTO missing
    FROM unnest(ARRAY['advisor1@example.com', 'staff1@example.com', 'committee1@example.com']) AS e
    WHERE NOT EXISTS (SELECT 1 FROM app_users u WHERE lower(u.email) = e);
    IF missing IS NOT NULL THEN
        RAISE EXCEPTION 'ไม่พบบัญชีใน app_users: %. รัน npm run db:seed-users ให้ครบทุก role ก่อน', missing;
    END IF;
END $$;

-- ---------------------------------------------------------------------
-- 1. รอบที่ปิดรับสมัครแล้ว สำหรับแผนเกินกำหนด (E)
--    is_active = FALSE จึงไม่ปนกับรอบที่ใช้ demo หลัก
-- ---------------------------------------------------------------------
INSERT INTO periods (period_id, name, academic_year, semester, is_active, min_gpa, min_group_gpa, capacity)
VALUES ('DEMO-2569-00', 'รอบสาธิตที่ปิดรับแล้ว (demo)', 2569, '1', FALSE, 2.50, 2.00, 5)
ON CONFLICT (period_id) DO NOTHING;

INSERT INTO coop_schedules (schedule_id, period_id, title, description, activity_type, start_date, end_date, step_order)
VALUES ('SCH-DEMO-2569-00-APP', 'DEMO-2569-00', 'ยื่นแผนสหกิจศึกษา (รอบสาธิต)',
        'รอบสาธิตสำหรับรายการเกินกำหนดบน Dashboard', 'APPLICATION',
        DATE '2026-10-01', DATE '2026-11-15', 1)
ON CONFLICT (schedule_id) DO NOTHING;

INSERT INTO position_periods (position_id, period_id)
SELECT position_id, 'DEMO-2569-00' FROM positions
ON CONFLICT (position_id, period_id) DO NOTHING;

-- ---------------------------------------------------------------------
-- 2. ให้ advisor1 ดูแลนักศึกษาของแผน A–E
--    (seed-app-users ผูกให้แค่ SEED_STUDENT_ID ซึ่งคือนักศึกษาของแผน A)
-- ---------------------------------------------------------------------
INSERT INTO advisor_student_assignments (advisor_sub, student_id)
SELECT u.cognito_sub, s.student_id
FROM app_users u
CROSS JOIN (VALUES ('6600000002'), ('6900000001'), ('6900000002'), ('6900000003'), ('6600000001')) AS s(student_id)
WHERE lower(u.email) = 'advisor1@example.com'
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------
-- 3. แผนตัวอย่าง A–E
--    ตำแหน่ง: ใช้ตำแหน่งที่ผูกกับรอบนั้น เรียงตาม position_id (ไม่ fix id เพราะ seed อาจเปลี่ยน)
-- ---------------------------------------------------------------------
WITH demo (student_id, period_id, status, pos_offset, note) AS (
    VALUES
        ('6600000002', 'COOP-2569-01', 'PREPARING', 0, 'demo: แผนร่างให้นักศึกษายื่น'),
        ('6900000001', 'COOP-2569-01', 'SUBMITTED', 1, 'demo: รออาจารย์รับรอง'),
        ('6900000002', 'COOP-2569-01', 'ENDORSED',  2, 'demo: รอเจ้าหน้าที่คัดกรอง'),
        ('6900000003', 'COOP-2569-01', 'ELIGIBLE',  3, 'demo: รอกรรมการคัดเลือก'),
        ('6600000001', 'DEMO-2569-00', 'SUBMITTED', 4, 'demo: ค้างในรอบที่ปิดรับแล้ว')
)
INSERT INTO coop_plans (student_id, period_id, position_id, status,
                        acknowledged_pre_course, terms_accepted_at, student_note, submitted_at)
SELECT d.student_id, d.period_id,
       (SELECT pp.position_id FROM position_periods pp
         WHERE pp.period_id = d.period_id
         ORDER BY pp.position_id OFFSET d.pos_offset LIMIT 1),
       d.status,
       d.status <> 'PREPARING',
       CASE WHEN d.status <> 'PREPARING' THEN TIMESTAMPTZ '2026-11-10 10:00+07' END,
       d.note,
       CASE WHEN d.status <> 'PREPARING' THEN TIMESTAMPTZ '2026-11-10 10:00+07' END
FROM demo d
WHERE NOT EXISTS (
    SELECT 1 FROM coop_plans p
    WHERE p.student_id = d.student_id AND p.period_id = d.period_id
);

-- ---------------------------------------------------------------------
-- 4. ประวัติการพิจารณาของแผน C และ D ให้ตรงกับสถานะ
--    (ใส่เฉพาะเมื่อแผนยังไม่มีประวัติ)
-- ---------------------------------------------------------------------
INSERT INTO plan_reviews (plan_id, reviewer_sub, step, decision, comment, reviewed_at)
SELECT p.plan_id, u.cognito_sub, r.step, r.decision, r.comment, r.reviewed_at
FROM (VALUES
        ('6900000002', 'advisor1@example.com', 'ENDORSEMENT', 'ENDORSED', 'รับรองแผน (demo)',      TIMESTAMPTZ '2026-11-12 09:00+07'),
        ('6900000003', 'advisor1@example.com', 'ENDORSEMENT', 'ENDORSED', 'รับรองแผน (demo)',      TIMESTAMPTZ '2026-11-12 09:00+07'),
        ('6900000003', 'staff1@example.com',   'SCREENING',   'ELIGIBLE', 'ผ่านเกณฑ์ของรอบ (demo)', TIMESTAMPTZ '2026-11-14 09:00+07')
     ) AS r(student_id, email, step, decision, comment, reviewed_at)
JOIN coop_plans p ON p.student_id = r.student_id AND p.period_id = 'COOP-2569-01'
                  AND p.student_note LIKE 'demo:%'
JOIN app_users u  ON lower(u.email) = r.email
WHERE NOT EXISTS (
    SELECT 1 FROM plan_reviews x WHERE x.plan_id = p.plan_id AND x.step = r.step
);

UPDATE coop_plans p
SET reviewer_name = r.reviewer, reviewed_at = r.reviewed_at, review_comment = r.comment, updated_at = NOW()
FROM (VALUES
        ('6900000002', 'advisor1@example.com', TIMESTAMPTZ '2026-11-12 09:00+07', 'รับรองแผน (demo)'),
        ('6900000003', 'staff1@example.com',   TIMESTAMPTZ '2026-11-14 09:00+07', 'ผ่านเกณฑ์ของรอบ (demo)')
     ) AS r(student_id, reviewer, reviewed_at, comment)
WHERE p.student_id = r.student_id AND p.period_id = 'COOP-2569-01'
  AND p.student_note LIKE 'demo:%' AND p.reviewer_name IS NULL;

COMMIT;

-- ---------------------------------------------------------------------
-- 5. ตรวจผล (ควรได้ 5 แถว และแถว DEMO-2569-00 มี days_overdue > 0)
-- ---------------------------------------------------------------------
SELECT p.plan_id, p.student_id, p.period_id, p.status, p.position_id,
       ((NOW() AT TIME ZONE 'Asia/Bangkok')::date - s.end_date) AS days_overdue
FROM coop_plans p
LEFT JOIN coop_schedules s ON s.period_id = p.period_id AND s.activity_type = 'APPLICATION'
WHERE p.student_note LIKE 'demo:%'
ORDER BY p.period_id, p.student_id;

-- ---------------------------------------------------------------------
-- ล้างข้อมูล demo (ถ้าต้องการเริ่มใหม่) — คัดลอกไปรันเอง:
--   ลบเฉพาะแผนที่สคริปต์นี้สร้าง (student_note ขึ้นต้นด้วย 'demo:') ประวัติรีวิวและแถวไฟล์แนบลบตาม (CASCADE)
--   ข้อควรระวัง:
--   - ถ้าซ้อมแนบไฟล์ไปแล้ว ไฟล์จริงใน S3 จะค้างอยู่ (DB ลบแค่แถว) ลบใน bucket เองถ้าต้องการ
--   - ถ้าตอนซ้อมนักศึกษาแก้ข้อความ note ของแผน A แผนนั้นจะไม่ถูกลบ ให้ลบด้วย plan_id แทน
--
-- BEGIN;
-- DELETE FROM coop_plans WHERE student_note LIKE 'demo:%' OR period_id = 'DEMO-2569-00';
-- DELETE FROM position_periods WHERE period_id = 'DEMO-2569-00';
-- DELETE FROM coop_schedules  WHERE period_id = 'DEMO-2569-00';
-- DELETE FROM periods         WHERE period_id = 'DEMO-2569-00';
-- COMMIT;
-- ---------------------------------------------------------------------

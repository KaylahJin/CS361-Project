import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import pg from "pg";

const { Pool } = pg;
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const testDb = process.env.STUDENT_IMPORT_TEST_DB || "coop_db_student_import_test";
const evidenceDir = path.join(repoRoot, "docs", "evidence");
const sampleStudents = path.join(repoRoot, "infra", "migrate", "source", "student-import", "samples", "students.csv");
const sampleCourses = path.join(repoRoot, "infra", "migrate", "source", "student-import", "samples", "student_courses.csv");

function terraformOutput(name) {
  return execFileSync("terraform", ["-chdir=infra/terraform", "output", "-raw", name], {
    cwd: repoRoot,
    encoding: "utf8",
  }).trim();
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(`FAIL: ${message}`);
  }
  console.log(`PASS: ${message}`);
}

async function readSql(file) {
  return fs.readFile(path.join(repoRoot, file), "utf8");
}

async function runSql(pool, file) {
  await pool.query(await readSql(file));
}

function runImport(args) {
  const tsxCli = path.join(repoRoot, "node_modules", "tsx", "dist", "cli.mjs");
  const result = execFileSync(process.execPath, [tsxCli, "infra/migrate/source/student-import/import-students-grades.ts", ...args], {
    cwd: repoRoot,
    env: process.env,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  console.log(result);
}

function tryRunImport(args) {
  const tsxCli = path.join(repoRoot, "node_modules", "tsx", "dist", "cli.mjs");
  try {
    execFileSync(process.execPath, [tsxCli, "infra/migrate/source/student-import/import-students-grades.ts", ...args], {
      cwd: repoRoot,
      env: process.env,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { exitCode: 0, output: "" };
  } catch (error) {
    return {
      exitCode: error.status ?? 1,
      output: `${error.stdout?.toString() || ""}${error.stderr?.toString() || ""}`,
    };
  }
}

if (!/^[A-Za-z_][A-Za-z0-9_]{0,62}$/.test(testDb)) {
  throw new Error("Invalid scratch database name");
}
if (!process.env.PGPASSWORD) {
  throw new Error("Set PGPASSWORD before running the student import acceptance test");
}

const host = process.env.PGHOST || terraformOutput("rds_endpoint");
const adminDb = process.env.PGDATABASE || terraformOutput("db_name");
const user = process.env.PGUSER || terraformOutput("db_username");
const port = Number(process.env.PGPORT || 5432);
const ssl = process.env.PGSSLMODE === "require" ? { rejectUnauthorized: false } : undefined;

process.env.PGHOST = host;
process.env.PGPORT = String(port);
process.env.PGUSER = user;
process.env.PGDATABASE = testDb;

const admin = new Pool({ host, port, database: adminDb, user, password: process.env.PGPASSWORD, ssl });
const scratch = new Pool({ host, port, database: testDb, user, password: process.env.PGPASSWORD, ssl });

await fs.mkdir(evidenceDir, { recursive: true });

let scratchCreated = false;
try {
  const exists = await admin.query("SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname=$1)", [testDb]);
  if (exists.rows[0].exists) {
    throw new Error(`Scratch database already exists: ${testDb}`);
  }
  await admin.query(`CREATE DATABASE "${testDb}"`);
  scratchCreated = true;

  await runSql(scratch, "infra/schema.sql");
  await runSql(scratch, "infra/seed-students.sql");
  await runSql(scratch, "infra/migrate/migrations/v3_01_upgrade.sql");
  await runSql(scratch, "infra/migrate/migrations/v3_02_cognito_sub_cascade.sql");
  await runSql(scratch, "infra/migrate/migrations/v7_02_student_import_upgrade.sql");

  await scratch.query(`
    INSERT INTO app_users (cognito_sub, email, role)
    VALUES ('sub-import-test', 'import-test@example.com', 'STAFF')
    ON CONFLICT DO NOTHING
  `);
  await scratch.query(`
    INSERT INTO coop_plans (student_id, period_id, status)
    VALUES ('6100000001', NULL, 'PREPARING')
  `);
  const plan = await scratch.query("SELECT min(plan_id) AS plan_id FROM coop_plans WHERE student_id='6100000001'");
  const planId = plan.rows[0].plan_id;
  await scratch.query(`
    INSERT INTO plan_reviews (plan_id, reviewer_sub, decision, comment)
    VALUES ($1, 'sub-import-test', 'RETURNED', 'evidence review')
  `, [planId]);

  const count = async (table) => (await scratch.query(`SELECT count(*)::int AS count FROM ${table}`)).rows[0].count;
  const planSnapshot = async () =>
    (await scratch.query("SELECT row_to_json(p)::text AS value FROM coop_plans p WHERE plan_id=$1", [planId])).rows[0].value;
  const reviewSnapshot = async () =>
    (await scratch.query("SELECT coalesce(json_agg(row_to_json(r)), '[]'::json)::text AS value FROM (SELECT * FROM plan_reviews WHERE plan_id=$1) r", [planId])).rows[0].value;

  const studentsBefore = await count("students");
  const coursesBefore = await count("student_courses");
  const planBefore = await planSnapshot();
  const reviewsBefore = await reviewSnapshot();
  const auditBefore = await count("import_audit");

  const dryReport = path.join(evidenceDir, "270-01-dry-run.json");
  console.log("Running dry-run with sample files");
  runImport([
    "--dry-run",
    `--students=${sampleStudents}`,
    `--courses=${sampleCourses}`,
    `--report=${dryReport}`,
    "--imported-by=issue270-evidence",
  ]);
  assert(await count("students") === studentsBefore, "dry-run did not change students");
  assert(await count("student_courses") === coursesBefore, "dry-run did not change student_courses");
  assert(await count("import_audit") === auditBefore, "dry-run did not write import_audit");

  const realReport = path.join(evidenceDir, "270-02-real-run.json");
  console.log("Running real import, pass 1");
  runImport([
    `--students=${sampleStudents}`,
    `--courses=${sampleCourses}`,
    `--report=${realReport}`,
    "--imported-by=issue270-evidence",
  ]);
  const studentsAfterFirst = await count("students");
  const coursesAfterFirst = await count("student_courses");

  console.log("Running real import, pass 2");
  runImport([
    `--students=${sampleStudents}`,
    `--courses=${sampleCourses}`,
    `--report=${realReport}`,
    "--imported-by=issue270-evidence",
  ]);
  assert(await count("students") === studentsAfterFirst, "second import did not add student rows");
  assert(await count("student_courses") === coursesAfterFirst, "second import did not add student_course rows");

  assert(await planSnapshot() === planBefore, "import preserved the existing coop_plan");
  assert(await reviewSnapshot() === reviewsBefore, "import preserved existing plan_reviews");

  const latestAudit = await scratch.query(
    "SELECT imported_by, imported_at::text AS imported_at FROM import_audit ORDER BY imported_at DESC LIMIT 1",
  );
  assert(latestAudit.rowCount === 1, "successful import created an import_audit row");
  console.log(`PASS: latest import_audit row: ${JSON.stringify(latestAudit.rows[0])}`);

  const badStudents = path.join(evidenceDir, "270-bad-students.csv");
  const badCourses = path.join(evidenceDir, "270-bad-student-courses.csv");
  const badReport = path.join(evidenceDir, "270-03-bad-row.json");
  await fs.writeFile(
    badStudents,
    "student_id,first_name,last_name,email,phone,birth_date,curriculum,gpa\n" +
      "6100000001,เอเอ,สะกะดุ้ง,invalid-email,,,61,3.20\n",
    "utf8",
  );
  await fs.copyFile(sampleCourses, badCourses);

  const studentsBeforeBad = await count("students");
  const coursesBeforeBad = await count("student_courses");
  const auditBeforeBad = await count("import_audit");
  const badRun = tryRunImport([
    `--students=${badStudents}`,
    `--courses=${badCourses}`,
    `--report=${badReport}`,
    "--imported-by=issue270-evidence",
  ]);
  assert(badRun.exitCode !== 0, "bad-row import exits with failure");
  assert(await count("students") === studentsBeforeBad, "bad-row import wrote no student rows");
  assert(await count("student_courses") === coursesBeforeBad, "bad-row import wrote no course rows");
  assert(await count("import_audit") === auditBeforeBad, "bad-row import wrote no audit row");

  const badJson = await fs.readFile(badReport, "utf8");
  assert(badJson.includes('"row": 2'), "bad-row report identifies row 2");
  assert(badJson.includes("email is not valid"), "bad-row report identifies the email validation reason");

  const summary = [
    "Issue 270 acceptance evidence",
    `Scratch database: ${testDb}`,
    `Students before/after repeat: ${studentsBefore}/${await count("students")}`,
    `Student courses before/after repeat: ${coursesBefore}/${await count("student_courses")}`,
    "Dry-run: PASS",
    "Bad-row atomicity: PASS",
    "Existing plan and plan_reviews preservation: PASS",
    `Import audit: ${JSON.stringify(latestAudit.rows[0])}`,
  ].join("\n");
  await fs.writeFile(path.join(evidenceDir, "270-00-test-evidence.txt"), `${summary}\n`, "utf8");
  console.log(summary);
} finally {
  await scratch.end();
  await admin.query(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=$1 AND pid<>pg_backend_pid()`, [testDb]);
  if (scratchCreated) {
    await admin.query(`DROP DATABASE "${testDb}"`);
  }
  await admin.end();
}

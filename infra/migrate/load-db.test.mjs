// infra/load-db.sh had a syntax error on main for 18 days (#293) because no
// test ever ran it. These run it for real against a fake psql and terraform,
// so no database is needed.
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const LOAD_DB = resolve(dirname(fileURLToPath(import.meta.url)), '../load-db.sh');

const MIGRATIONS = [
  'v3_01_upgrade.sql',
  'v3_02_cognito_sub_cascade.sql',
  'v3_02_attachments_upgrade.sql',
  'v3_02_least_privilege.sql',
  'v3_03_upgrade.sql',
  'v3_04_review_steps_upgrade.sql',
  'v3_05_one_plan_per_period_upgrade.sql',
  'v7_01_plan_export_upgrade.sql',
  'v7_02_student_import_upgrade.sql',
  'v7_03_review_step_grants_upgrade.sql',
];

// On Windows a bare `bash` is WSL's, which cannot run this. Use Git's.
function findBash() {
  if (process.platform !== 'win32') return 'bash';
  const gitCore = execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim();
  const gitBash = join(gitCore, '..', '..', '..', 'bin', 'bash.exe');
  return existsSync(gitBash) ? gitBash : 'bash';
}
const BASH = findBash();

// Logs the file of every `psql -f`, answers the -tAc checks so the script
// reaches the end, and swallows the heredoc create_app_role pipes in.
const FAKE_PSQL = `#!/usr/bin/env bash
prev=""
for a in "$@"; do
  if [ "$prev" = "-f" ]; then basename "$a" >> "$CALL_LOG"; fi
  if [ "$prev" = "-tAc" ]; then
    case "$a" in
      *public.companies*|*public.app_users*|*public.plan_attachments*) echo t ;;
      *"FROM companies"*|*pg_trgm*) echo 1 ;;
      *) echo 0 ;;
    esac
  fi
  prev="$a"
done
case " $* " in *" -c "*|*" -tAc "*|*" -f "*) ;; *) cat >/dev/null ;; esac
`;

const FAKE_TERRAFORM = `#!/usr/bin/env bash
case "$*" in
  *rds_endpoint*) echo fake-host ;;
  *db_name*) echo coop_db ;;
  *db_username*) echo postgres ;;
  *) exit 1 ;;
esac
`;

const dirs = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function runLoadDb({ missing } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'load-db-')).replaceAll('\\', '/');
  dirs.push(root);
  const migrations = `${root}/infra/migrate/migrations`;
  mkdirSync(migrations, { recursive: true });
  mkdirSync(`${root}/infra/terraform`);
  mkdirSync(`${root}/bin`);
  writeFileSync(`${root}/infra/load-db.sh`, readFileSync(LOAD_DB));
  for (const name of MIGRATIONS) {
    if (name !== missing) writeFileSync(`${migrations}/${name}`, '');
  }
  writeFileSync(`${root}/infra/seed.sql`, "  ('C001', 'x')\n");
  writeFileSync(`${root}/bin/psql`, FAKE_PSQL);
  writeFileSync(`${root}/bin/terraform`, FAKE_TERRAFORM);
  chmodSync(`${root}/bin/psql`, 0o755);
  chmodSync(`${root}/bin/terraform`, 0o755);
  writeFileSync(`${root}/calls.log`, '');

  // Windows spells it Path; a second PATH key would be ambiguous.
  const pathKey = Object.keys(process.env).find((k) => k.toUpperCase() === 'PATH') ?? 'PATH';
  const result = spawnSync(BASH, [`${root}/infra/load-db.sh`, '--no-seed-users'], {
    encoding: 'utf8',
    env: {
      ...process.env,
      [pathKey]: `${join(root, 'bin')}${delimiter}${process.env[pathKey]}`,
      CALL_LOG: `${root}/calls.log`,
      PGPASSWORD: 'fake',
    },
  });
  const calls = readFileSync(`${root}/calls.log`, 'utf8').split('\n').filter(Boolean);
  return { status: result.status, output: result.stdout + result.stderr, calls };
}

describe('infra/load-db.sh', () => {
  it('passes bash -n', () => {
    const result = spawnSync(BASH, ['-n', LOAD_DB], { encoding: 'utf8' });
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
  });

  it('runs every migration once, in order', () => {
    const { status, calls, output } = runLoadDb();
    expect(output).not.toMatch(/syntax error/);
    expect(calls).toEqual(MIGRATIONS);
    expect(status).toBe(0);
  }, 30000);

  it('stops and names the file when a migration is missing', () => {
    const { status, calls, output } = runLoadDb({ missing: 'v3_04_review_steps_upgrade.sql' });
    expect(calls).toEqual(MIGRATIONS.slice(0, 5));
    expect(output).toMatch(/migration not found: .*v3_04_review_steps_upgrade\.sql/);
    expect(status).toBe(1);
  }, 30000);
});

#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TF_DIR="$REPO_ROOT/infra/terraform"

for cmd in psql terraform aws node; do
  command -v "$cmd" >/dev/null 2>&1 || {
    echo "error: '$cmd' not found on PATH" >&2
    exit 1
  }
done

: "${COOP_APPROVED_ADVISOR_SUB:?Set approved advisor Cognito sub}"
: "${COOP_APPROVED_STAFF_SUB:?Set approved staff Cognito sub}"
: "${COOP_APPROVED_ADMIN_SUB:?Set approved admin Cognito sub}"

# Keep the original single-student variables working. For a seeded cohort,
# pass comma-separated Cognito subs and student IDs in the same order.
STUDENT_SUBS_CSV="${COOP_APPROVED_STUDENT_SUBS:-${COOP_APPROVED_STUDENT_SUB:-}}"
STUDENT_IDS_CSV="${SEED_STUDENT_IDS:-${SEED_STUDENT_ID:-6600000001}}"
[ -n "$STUDENT_SUBS_CSV" ] || {
  echo "error: set COOP_APPROVED_STUDENT_SUB or COOP_APPROVED_STUDENT_SUBS." >&2
  exit 1
}

IFS=',' read -r -a STUDENT_SUBS <<< "$STUDENT_SUBS_CSV"
IFS=',' read -r -a STUDENT_IDS <<< "$STUDENT_IDS_CSV"
[ "${#STUDENT_SUBS[@]}" -eq "${#STUDENT_IDS[@]}" ] || {
  echo "error: student sub count (${#STUDENT_SUBS[@]}) must match student ID count (${#STUDENT_IDS[@]})." >&2
  exit 1
}

for value in "${STUDENT_SUBS[@]}" "${STUDENT_IDS[@]}"; do
  [ -n "$value" ] || {
    echo "error: student sub and ID lists must not contain empty values." >&2
    exit 1
  }
done

if [ "$(printf '%s\n' "${STUDENT_SUBS[@]}" | sort -u | wc -l | tr -d ' ')" != "${#STUDENT_SUBS[@]}" ]; then
  echo "error: approved student subs must be distinct." >&2
  exit 1
fi

if [ "$(printf '%s\n' "${STUDENT_IDS[@]}" | sort -u | wc -l | tr -d ' ')" != "${#STUDENT_IDS[@]}" ]; then
  echo "error: student IDs must be distinct." >&2
  exit 1
fi

# COM-1 is optional until #149 gives COMMITTEE something to do, so stacks
# seeded before #147 keep working without a fifth Cognito account.
COMMITTEE_SUB="${COOP_APPROVED_COMMITTEE_SUB:-}"
APPROVED_SUBS=("${STUDENT_SUBS[@]}" "$COOP_APPROVED_ADVISOR_SUB" "$COOP_APPROVED_STAFF_SUB" "$COOP_APPROVED_ADMIN_SUB")
[ -n "$COMMITTEE_SUB" ] && APPROVED_SUBS+=("$COMMITTEE_SUB")
EXPECTED="${#APPROVED_SUBS[@]}"

if [ "$(printf '%s\n' "${APPROVED_SUBS[@]}" | sort -u | wc -l | tr -d ' ')" != "$EXPECTED" ]; then
  echo "error: approved subs must be $EXPECTED distinct values." >&2
  exit 1
fi

cd "$TF_DIR"
for key in cognito_user_pool_id rds_endpoint db_name db_username; do
  terraform output -raw "$key" >/dev/null || {
    echo "error: Terraform output '$key' unavailable; database unchanged." >&2
    exit 1
  }
done

POOL_ID="$(terraform output -raw cognito_user_pool_id)"
PGHOST="$(terraform output -raw rds_endpoint)"
PGDATABASE="$(terraform output -raw db_name)"
PGUSER="$(terraform output -raw db_username)"
[ -n "$POOL_ID" ] || { echo "error: empty Cognito pool ID." >&2; exit 1; }

if [ -z "${PGPASSWORD:-}" ]; then
  printf 'DB password for %s@%s: ' "$PGUSER" "$PGHOST" >&2
  read -rs PGPASSWORD
  printf '\n' >&2
fi
export PGPASSWORD PGCLIENTENCODING=UTF8
ADVISOR_STUDENT_ID="${ADVISOR_STUDENT_ID:-${SEED_STUDENT_ID:-6600000001}}"

psql_var() {
  local sql="$1"; shift
  psql -X -h "$PGHOST" -p 5432 -U "$PGUSER" -d "$PGDATABASE" \
    -v ON_ERROR_STOP=1 "$@" <<< "$sql"
}

if [ "$(psql_var "SELECT to_regclass('public.app_users') IS NOT NULL;" -tA)" != t ]; then
  echo "error: app_users missing; run npm run db:load first." >&2
  exit 1
fi
for STUDENT_ID in "${STUDENT_IDS[@]}" "$ADVISOR_STUDENT_ID"; do
  if [ "$(psql_var "SELECT EXISTS (SELECT 1 FROM students WHERE student_id=:'id');" -v id="$STUDENT_ID" -tA)" != t ]; then
    echo "error: student $STUDENT_ID missing." >&2
    exit 1
  fi
done

# Resolve every approved immutable sub value before making any DB changes.
TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT
aws cognito-idp list-users --user-pool-id "$POOL_ID" --output json |
  COOP_APPROVED_STUDENT_SUBS="$STUDENT_SUBS_CSV" \
  SEED_STUDENT_IDS="$STUDENT_IDS_CSV" \
  COOP_APPROVED_ADVISOR_SUB="$COOP_APPROVED_ADVISOR_SUB" \
  COOP_APPROVED_STAFF_SUB="$COOP_APPROVED_STAFF_SUB" \
  COOP_APPROVED_ADMIN_SUB="$COOP_APPROVED_ADMIN_SUB" \
  COOP_APPROVED_COMMITTEE_SUB="$COMMITTEE_SUB" \
  node -e '
    let raw="";
    process.stdin.on("data", c => raw += c);
    process.stdin.on("end", () => {
      const studentSubs=process.env.COOP_APPROVED_STUDENT_SUBS.split(",");
      const studentIds=process.env.SEED_STUDENT_IDS.split(",");
      if (studentSubs.length!==studentIds.length || studentSubs.some((sub,i)=>!sub || !studentIds[i])) {
        console.error("error: approved student subs and student IDs must be non-empty and have matching counts.");
        process.exitCode=1; return;
      }
      const wanted=[
        ...studentSubs.map((sub,i)=>[sub,"STUDENT",studentIds[i]]),
        [process.env.COOP_APPROVED_ADVISOR_SUB,"ADVISOR"],
        [process.env.COOP_APPROVED_STAFF_SUB,"STAFF"],
        [process.env.COOP_APPROVED_ADMIN_SUB,"ADMIN"]
      ];
      if (process.env.COOP_APPROVED_COMMITTEE_SUB) {
        wanted.push([process.env.COOP_APPROVED_COMMITTEE_SUB,"COMMITTEE"]);
      }
      const users=JSON.parse(raw).Users ?? [];
      const rows=[];
      for (const [sub,role,studentId] of wanted) {
        const u=users.find(x=>x.Attributes?.some(a=>a.Name==="sub" && a.Value===sub));
        const email=u?.Attributes?.find(a=>a.Name==="email")?.Value?.trim().toLowerCase();
        if (!u || !email) {
          console.error(`error: approved ${role} sub missing from this pool or has no email.`);
          process.exitCode=1; return;
        }
        rows.push({sub,email,role,studentId:studentId ?? null});
      }
      if (new Set(rows.map(x=>x.email)).size!==rows.length) {
        console.error("error: duplicate email attributes among approved users.");
        process.exitCode=1; return;
      }
      rows.forEach(x=>console.log(JSON.stringify(x)));
    });
  ' > "$TMP"

[ "$(wc -l < "$TMP" | tr -d ' ')" = "$EXPECTED" ] || {
  echo "error: $EXPECTED approved users were not validated; database unchanged." >&2
  exit 1
}

ADVISOR_SUB="$COOP_APPROVED_ADVISOR_SUB"
STAFF_SUB="$COOP_APPROVED_STAFF_SUB"
ADMIN_SUB="$COOP_APPROVED_ADMIN_SUB"

while IFS= read -r account; do
  SUB="$(node -e 'process.stdout.write(JSON.parse(process.argv[1]).sub)' "$account")"
  EMAIL="$(node -e 'process.stdout.write(JSON.parse(process.argv[1]).email)' "$account")"
  ROLE="$(node -e 'process.stdout.write(JSON.parse(process.argv[1]).role)' "$account")"
  STUDENT_ID="$(node -e 'process.stdout.write(JSON.parse(process.argv[1]).studentId ?? "")' "$account")"

  if [ "$ROLE" = STUDENT ]; then
    [ -n "$STUDENT_ID" ] || {
      echo "error: approved STUDENT mapping has no student ID." >&2
      exit 1
    }
    LINK_SQL=":'student_id'"
    LINK_ARGS=(-v student_id="$STUDENT_ID")
  else
    LINK_SQL=NULL
    LINK_ARGS=()
  fi

  # Rekey a legacy row only after the new sub has been explicitly approved.
  # The migration below cascades this change to assignments and review history.
  psql_var "
    BEGIN;
    UPDATE app_users SET cognito_sub=:'sub'
    WHERE lower(email)=lower(:'email') AND cognito_sub <> :'sub'
      AND NOT EXISTS (
        SELECT 1
        FROM unnest(
          string_to_array(:'student_subs', ',') ||
          ARRAY[:'advisor_sub', :'staff_sub', :'admin_sub', NULLIF(:'committee_sub', '')]
        ) AS approved(sub)
        WHERE approved.sub IS NOT NULL
          AND approved.sub = app_users.cognito_sub
      );

    INSERT INTO app_users(cognito_sub,email,role,student_id,is_active)
    VALUES (:'sub',:'email',:'role',$LINK_SQL,TRUE)
    ON CONFLICT(cognito_sub) DO UPDATE SET
      email=EXCLUDED.email, role=EXCLUDED.role,
      student_id=EXCLUDED.student_id, is_active=TRUE;
    COMMIT;
  " -v sub="$SUB" -v email="$EMAIL" -v role="$ROLE" \
    -v student_subs="$STUDENT_SUBS_CSV" -v advisor_sub="$ADVISOR_SUB" \
    -v staff_sub="$STAFF_SUB" -v admin_sub="$ADMIN_SUB" \
    -v committee_sub="$COMMITTEE_SUB" "${LINK_ARGS[@]}" >/dev/null

  if [ "$ROLE" = ADVISOR ]; then
    psql_var "
      INSERT INTO advisor_student_assignments(advisor_sub,student_id)
      VALUES (:'sub',:'student_id') ON CONFLICT DO NOTHING;
    " -v sub="$SUB" -v student_id="$ADVISOR_STUDENT_ID" >/dev/null
  fi
  echo "upserted approved role: $ROLE"
done < "$TMP"

# Do not deactivate users outside the approved test accounts.
# This script only manages explicitly approved test identities.
echo "Skipped deactivation of users outside the approved test accounts."

psql -X -h "$PGHOST" -p 5432 -U "$PGUSER" -d "$PGDATABASE" \
  -v ON_ERROR_STOP=1 \
  -c "SELECT role,email,student_id,is_active FROM app_users ORDER BY role;"

#!/usr/bin/env bash
# Applies the Supabase shim + every migration + seed to a throwaway database
# and runs the SQL integration tests. Needs `psql` and a reachable Postgres 15+.
#
#   DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres pnpm test:db
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ADMIN_URL="${DATABASE_URL:-postgres://postgres:postgres@localhost:5432/postgres}"
DB_NAME="ricota_test_$$"
TEST_URL="${ADMIN_URL%/*}/${DB_NAME}"

cleanup() {
  psql "$ADMIN_URL" -q -c "drop database if exists ${DB_NAME} with (force);" >/dev/null 2>&1 || true
}
trap cleanup EXIT

psql "$ADMIN_URL" -q -c "create database ${DB_NAME};"

"$ROOT/scripts/apply-local.sh" "$TEST_URL" >/dev/null
echo "▸ shim + migrations + seed applied"

status=0
for test in "$ROOT"/supabase/tests/*.test.sql; do
  echo "▸ $(basename "$test")"
  output="$(psql "$TEST_URL" -X -v ON_ERROR_STOP=1 -f "$test" 2>&1)" || status=$?
  echo "$output" | grep -E 'ok - |FAILED|ERROR' | sed 's/^psql:[^:]*:[0-9]*: //'
  if [ "$status" -ne 0 ]; then
    echo "✗ $(basename "$test") failed"
    exit "$status"
  fi
done
passed="$(cat "$ROOT"/supabase/tests/*.test.sql | grep -cE "tests\.(ok|throws)\(")"
echo "✓ ${passed} database assertions passed"

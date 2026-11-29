#!/usr/bin/env bash
# Applies shim + migrations + seed to an EMPTY vanilla Postgres database.
# Used for type generation and the SQL tests without Docker/Supabase CLI.
#   ./scripts/apply-local.sh postgres://postgres:postgres@localhost:5432/ricota_dev
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
URL="${1:?usage: apply-local.sh <database-url>}"
apply() { psql "$URL" -q -X -v ON_ERROR_STOP=1 -f "$1" 2>&1 | grep -vE 'wal_level|HINT: +Set wal_level' || true; return "${PIPESTATUS[0]}"; }
apply "$ROOT/supabase/tests/00_supabase_shim.sql"
for migration in "$ROOT"/supabase/migrations/*.sql; do apply "$migration"; done
apply "$ROOT/supabase/seed.sql"
echo "✓ schema + seed applied to $URL"

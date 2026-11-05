#!/usr/bin/env bash
# Applies every migration to an EMPTY Postgres database and runs the behavior tests in supabase/tests.
#   DATABASE_URL=postgres://postgres:postgres@localhost:5432/koral_test npm run test:db
# The database must not already contain the schema (create a fresh one first).
set -euo pipefail
: "${DATABASE_URL:?Set DATABASE_URL to an empty Postgres database}"
psql_run() { psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q "$@"; }

psql_run -f supabase/tests/stub_auth.sql
for file in supabase/migrations/*.sql; do
  echo "migration: $file"
  psql_run -f "$file"
done
psql_run -f supabase/tests/behaviors.sql
bash supabase/tests/concurrency.sh

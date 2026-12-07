#!/usr/bin/env bash
# Writes src/lib/database.types.ts from a database that has every migration applied (CI's database
# job, or a local one after `npm run test:db`). The Supabase CLI reads the schema straight from Postgres.
# CI fails when the committed file differs from what this writes.
#   DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres npm run types:gen
set -euo pipefail
: "${DATABASE_URL:?Set DATABASE_URL to a database with every migration applied}"
out=src/lib/database.types.ts
{
  echo '// Generated from supabase/migrations by scripts/gen-types.sh (npm run types:gen). Do not edit:'
  echo '// CI regenerates it and fails when this file is out of date.'
  # The CLI can print status lines (a TLS notice) on stdout: keep only the generated code.
  npx -y supabase@3.5.0 gen types typescript --db-url "$DATABASE_URL" --schema public |
    sed -n '/^export type Json/,$p'
} > "$out.tmp"
mv "$out.tmp" "$out"
npx prettier --write "$out" > /dev/null

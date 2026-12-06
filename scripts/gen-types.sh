#!/usr/bin/env bash
# Writes src/lib/database.types.ts from a database that has every migration applied (CI's database
# job, or a local one after `npm run test:db`). Needs Docker: the Supabase CLI reads the schema with
# its postgres-meta container. CI fails when the committed file differs from what this writes.
#   DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres npm run types:gen
set -euo pipefail
: "${DATABASE_URL:?Set DATABASE_URL to a database with every migration applied}"
out=src/lib/database.types.ts
{
  echo '// Generated from supabase/migrations by scripts/gen-types.sh (npm run types:gen). Do not edit:'
  echo '// CI regenerates it and fails when this file is out of date.'
  npx -y supabase@3.5.0 gen types typescript --db-url "$DATABASE_URL" --schema public
} > "$out.tmp"
mv "$out.tmp" "$out"
npx prettier --write "$out" > /dev/null

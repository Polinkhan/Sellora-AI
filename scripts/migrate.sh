#!/bin/sh
# Writes a migration from schema.prisma and applies it to the dev and test databases.
# Usage, from the repo root: sh scripts/migrate.sh <name>
set -e
. ./scripts/env.sh
dir=packages/db/prisma/migrations/$(date -u +%Y%m%d%H%M%S)_$1
mkdir -p "$dir"
(cd packages/db && pnpm exec prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --script > "../../$dir/migration.sql")
# New tables with a shopId get their row-level security here.
printf '\nSELECT protect_shop_tables();\n' >> "$dir/migration.sql"
cat "$dir/migration.sql"
pnpm db:deploy | tail -1
pnpm test:setup | tail -1
pnpm --filter @sellora/db build | grep -iE 'error|Generated'

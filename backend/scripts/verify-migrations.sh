#!/usr/bin/env bash
# Verify Prisma migration history on a FRESH temp DB, then confirm the existing
# dev DB is intact and drift-free. Read-only for the existing DB.
# Requires a Postgres role that can CREATE DATABASE (app user has CREATEDB in dev).
set -euo pipefail
cd "$(dirname "$0")/.."
BASE="${PSQL_BASE:-postgresql://cosman:cosman@localhost:5432}"
PGP="${PGPASSWORD:-cosman}"
FRESH="cosman_mig_verify_$(date +%s)"
ADMIN="${BASE}/postgres"
EXISTING="${BASE}/cosman"

cleanup() { PGPASSWORD="$PGP" psql "$ADMIN" -c "DROP DATABASE IF EXISTS \"$FRESH\";" >/dev/null 2>&1 || true; }
trap cleanup EXIT

echo "== 1. create fresh DB $FRESH =="
PGPASSWORD="$PGP" psql "$ADMIN" -v ON_ERROR_STOP=1 -c "CREATE DATABASE \"$FRESH\";" >/dev/null

echo "== 2. migrate deploy (fresh) =="
DATABASE_URL="$BASE/$FRESH" npx prisma migrate deploy 2>&1 | grep -E "Applying|applied|Error" || true

echo "== 3. status (fresh) =="
DATABASE_URL="$BASE/$FRESH" npx prisma migrate status 2>&1 | grep -iE "up to date|pending|not yet" || true

echo "== 4. drift (fresh vs schema) — expect empty =="
DIFF="$(npx prisma migrate diff --from-url "$BASE/$FRESH" --to-schema-datamodel prisma/schema.prisma --script)"
echo "$DIFF" | grep -qi "empty migration" && echo "FRESH OK: no drift" || { echo "FRESH FAIL"; echo "$DIFF"; exit 1; }

echo "== 5. existing DB status + drift (read-only) =="
DATABASE_URL="$EXISTING" npx prisma migrate status 2>&1 | grep -iE "up to date|pending|not yet" || true
npx prisma migrate diff --from-url "$EXISTING" --to-schema-datamodel prisma/schema.prisma --script | grep -qi "empty migration" && echo "EXISTING OK: no drift" || echo "EXISTING DRIFT"

echo "== 6. historical orders preserved (all currency=MAD) =="
PGPASSWORD="$PGP" psql "$EXISTING" -tAc "SELECT 'orders='||count(*)||' all_mad='||(count(*)=count(*) FILTER (WHERE currency='MAD')) FROM orders;"

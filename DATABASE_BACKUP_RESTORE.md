# COSAN — Database Backup & Restore

## Backup (managed Postgres: use provider snapshots + logical dump)
```
pg_dump "$DATABASE_URL" --format=custom --no-owner --file=cosman_$(date +%F).dump
```
Automate daily (cron/host scheduler). Verify each dump is non-empty and restorable.

## Restore (to a DISPOSABLE database first — never overwrite production blindly)
```
createdb cosman_restore_test
pg_restore --no-owner --dbname=cosman_restore_test cosman_2026-12-05.dump
# verify: SELECT count(*) FROM orders; SELECT currency FROM orders LIMIT 1;
```

## Migration rollback / recovery
- Migrations are **forward-only** and additive (baseline, audit_log, currency, youcanpay). No down migrations.
- To recover from a bad migration: restore the pre-migration snapshot to a new DB, validate, then switch over.
- **Never** run `prisma migrate reset` or `db push` in production.
- Apply changes with `npx prisma migrate deploy`; verify with `prisma migrate status` and `prisma migrate diff` (expect empty).

## Retention recommendation
- Daily snapshots: 7 days
- Weekly: 4 weeks
- Monthly: 12 months
- Keep one pre-deploy snapshot before every production migration.

## Notes
- Monetary columns are `numeric(10,2)`; order `currency` defaults to `MAD`. Restores preserve exact decimals.
- Test restores quarterly and record results.

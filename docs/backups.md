# Database backups

Every night at 2:15 AM (Nepal time), the "Database backup" GitHub Action makes a full copy of the live
database, encrypts it with `BACKUP_PASSPHRASE`, and keeps it for 30 days under
**Actions › Database backup › (a run) › Artifacts**. You can also start one by hand with **Run workflow**.

## Restore

1. Download the artifact (a zip) and unzip it: you get `ankada-YYYY-MM-DD.dump.gpg`.
2. Decrypt it (asks for the passphrase):
   `gpg -o ankada.dump -d ankada-YYYY-MM-DD.dump.gpg`
3. Create a **new, empty** database first (never restore over the live one without a fresh backup),
   then load the copy into it with PostgreSQL 17 tools:
   `pg_restore --no-owner --no-privileges --dbname="postgres://NEW-DATABASE-URL" ankada.dump`
4. Check the data, then point the app's `DATABASE_URL` in Vercel at the new database and redeploy.

Prisma Postgres also has its own point-in-time recovery (Free plan: last 12 hours) and daily snapshots
on paid plans, in the database's **Backups** tab in the Prisma Console.

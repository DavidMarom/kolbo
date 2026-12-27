# A Backup is restored by running the migrations again

A Merchant downloads the whole Store as one Backup file from the Admin Panel, and restores it on a new server without the Store Operator's help. `pg_dump` can't be that file: it needs a program that neither Vercel nor the Docker image has, and its output only fits the schema it came from. The server that restores may well run a later version of Kolbo.

So the file holds each table's rows as Postgres writes them in JSON, with the list of migrations the database had. To restore, the tables are created again by those same migrations, filled, and then brought up to date by the migrations that came later. Old data goes through the same changes as it would in any Store that was upgraded in place, including migrations that change data (such as `0006_stock`). All of it happens in one transaction, so a Restore that fails changes nothing.

Filling in only the columns that both versions have was considered. It's simpler, but it silently gets wrong any data that a migration was written to change.

## Consequences

- A released migration must never be edited or removed, because Restores of old Backups still run it. Drizzle already needs that.
- A migration must work inside a transaction, right after the tables were filled. `CREATE INDEX CONCURRENTLY` doesn't.
- The server needs the `drizzle/` folder at run time. `next.config.ts` adds it to the build.
- Every table is in the Backup unless `LEFT_OUT` in `src/backup/format.ts` names it, so a fork's own tables are included.
- A Backup from a newer version, or from a fork with other migrations, is refused.
- An image kept in a bucket would be only a reference in the file. When buckets are built, the Backup has to include them.

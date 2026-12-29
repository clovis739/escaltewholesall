# Supabase application database

The website uses Prisma and its existing account system. Supabase supplies PostgreSQL;
it does not replace website accounts with Supabase Auth. The local development database
remains SQLite. Do not run `npm run setup` against the production database.

## Private connection files

Store the existing SQLite connection in `.env`. Store the hosted connections in the
Git-ignored `.env.supabase.local`:

- `DATABASE_URL`: Supabase transaction pooler, port 6543, including `pgbouncer=true`,
  `connection_limit=1`, `sslmode=require`, `connect_timeout=20` and `pool_timeout=20`.
- `DATABASE_URL_UNPOOLED`: the same project's session pooler, port 5432, including
  `sslmode=require`. This is used for the migration transaction.

Percent-encode the password component once when constructing a connection URL. Never
commit either file or paste the connection strings into build logs or support messages.
The migration helper requires Node.js 24 or newer for its consistent SQLite backup API.

## Initial import

Run these commands from the application directory:

```powershell
node scripts/migrate-supabase.mjs
node --test scripts/verify-supabase-migration.mjs
node scripts/migrate-supabase.mjs --apply
```

The first command only checks connectivity and lists application tables. `--apply`
refuses a nonempty public schema, takes a consistent SQLite backup, derives the hosted
schema from `prisma/schema.prisma`, and creates all application tables with row-level
security enabled before importing data. It never resets the database or touches
Supabase's managed auth/storage schemas.

Records are imported in dependency order in one transaction. Every record is compared
with the backup before commit and again afterward, preserving identifiers, dates,
relations and password hashes. Private backups and a count-only report are saved in
the ignored `.tmp/supabase-migration-*` directory. Retain that backup securely.

The script leaves the local SQLite client and database unchanged. An existing import
can be compared with the current local database using `--verify`; this is useful before
production receives new data. Once the databases intentionally diverge, equality is no
longer expected. `--apply` is a one-time import, not an ongoing synchronization tool.
If an import fails after table creation, inspect the private diagnostic and table state;
do not delete tables or rerun destructive schema commands to bypass the safeguard.

## Access protection

All application tables have RLS enabled and no public Data API policies. This denies
anonymous/client Data API access to customer records. The server's database connection
uses the supplied database owner role, which bypasses RLS; website authentication and
authorization still run on the server. Never expose this connection URL to the browser
or put it in a `NEXT_PUBLIC_` variable. Supabase publishable and service-role API keys
are not needed for the Prisma database connection.

## Activate Netlify

1. In the existing **truckloadss** project's environment settings, set the runtime
   `DATABASE_URL`, a fresh random `AUTH_SECRET` of at least 32 characters, and
   `APP_URL=https://truckloadss.netlify.app`. Values must be available to both builds
   and server functions. Keep the database URL and auth secret marked as secrets.
   If using the prepared private `.env.netlify.production.local`, open **Project
   configuration → Environment variables → Add a variable → Import from a .env file**,
   paste that file's contents into Netlify's form, choose the production deploy context
   and both Builds and Functions scopes, and replace existing conflicting values.
   See [Netlify's import instructions](https://docs.netlify.com/build/environment-variables/get-started/).
2. Set `FORCE_HTTPS=1`. Keep any intended public `STORE_NAME` and warehouse settings.
   The session pooler URL is only needed locally for migrations, not by the website.
3. After these values are saved, change `CATALOG_PREVIEW` to `"0"` in `netlify.toml`
   and push to `main`. A Netlify environment override must also be `0` or removed.
4. Confirm the deployment completes and test sign-in, catalogue, cart and administration
   on the live site. A successful local build does not prove a live deployment succeeded.

Email delivery, online payments and new image uploads need their own provider settings;
connecting PostgreSQL does not configure those services. See `NETLIFY-DEPLOYMENT.md`.

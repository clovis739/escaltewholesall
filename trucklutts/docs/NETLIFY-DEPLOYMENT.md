# Automatic Netlify deployments

## Production mode

`netlify.toml` sets **`CATALOG_PREVIEW = "0"`** to use the migrated Supabase database.
The production environment variables must be saved in Netlify for both Builds and Functions.
The database import preserved all 98 lots and existing accounts, settings and content;
the full production build and authenticated admin/buyer page checks passed locally.
Live deployment status must still be confirmed in Netlify after the push.

## Optional temporary catalogue preview

Setting **`CATALOG_PREVIEW = "1"`** allows the site to be previewed without hosted PostgreSQL.
In that mode, the build creates the ignored `prisma/netlify-preview.db` from the committed
catalogue, editorial content and public default settings. It includes all 98 lots and their
product images; it never copies the local database, customers, orders or messages.

The existing storefront design, browsing, category filters, language switch and galleries remain
available. WhatsApp inquiries use the previously configured test number (or `STORE_WHATSAPP`).
The site displays a preview banner. Online checkout, accounts, saved lots, form submissions and
appointment reservations are unavailable. The calendar can be viewed, but cannot reserve a date.
Middleware rejects mutation requests and the database wrapper rejects model writes. The public
snapshot resets on builds and is not a live inventory or order store. Merchant export and search
indexing are disabled during preview.

Local development stays in the normal mode unless you explicitly set `CATALOG_PREVIEW=1`.
To enable the full live store, provision and populate PostgreSQL, set the production environment
variables below, change `CATALOG_PREVIEW` to `"0"` in `netlify.toml`, then push/redeploy. That uses
the existing PostgreSQL build path and restores the full application.

Preview builds do not require a hosted `DATABASE_URL` or an account-signing secret; any local
SQLite URL already configured in Netlify is ignored by the preview runtime.

## Secret scanning

Netlify may flag public configuration copied from a local environment file as secret values.
`SECRETS_SCAN_OMIT_KEYS` excludes only `STORE_NAME` and `WAREHOUSE_LOCATION`, which are public
storefront labels. It does not exclude `DATABASE_URL`, `AUTH_SECRET` or service credentials.
The local SQLite connection string is not repeated as a literal in documentation or test fixtures;
the one-time adaptation script still generates the same local database filename.
Keep real database URLs and signing/API credentials marked as secrets in the Netlify dashboard.
Secret scanning remains enabled.

The deployment repository is `https://github.com/clovis739/ngalle`, with the Next.js application at
the repository root. `netlify.toml` provides its build settings. A Netlify account connection
is required: adding this file alone does not enable deployments. The existing `truckloadss`
project's build log confirms that it already reads `ngalle/main`.

## Connect once

1. Open the existing **truckloadss** project in Netlify. For a new project, choose
   **Add new project → Import an existing project → GitHub**.
2. In the existing project's repository settings, keep **clovis739/ngalle** connected.
3. Select **main** as the production branch. Leave the base directory empty.
4. Use build command `npm run build:netlify` and publish directory `.next`.
5. Configure the production database and environment variables below, then deploy.

After connection, every push to `main` triggers a production build. Netlify also supports
pull-request Deploy Previews; other branch pushes require enabling branch deploys in the
dashboard. No separate GitHub Action, GitHub secret or deploy hook is needed for native Git
integration. Keep automatic builds and auto-publishing enabled in the Netlify dashboard.

Official references: [Git deployment setup](https://docs.netlify.com/deploy/create-deploys/)
and [Next.js on Netlify](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/).

## Production data and secrets

For the backed-up SQLite-to-Supabase import, use the guarded migration helper documented in
[Supabase setup](SUPABASE-FRESH-SETUP.md). It preserves existing accounts and inventory and
enables row-level security before importing records. Production activation still requires
saving the hosted environment variables in Netlify and disabling catalogue preview.

The supplied deployment log built an older `ngalle/main` commit successfully using
`npm run build`, without a `netlify.toml` file. That success describes the build and upload;
it does not diagnose the public site's HTTP 500 error. Inspect the server function logs for
the runtime exception. The current configuration explicitly checks required database and
session settings before building.

This checkout currently runs on a local SQLite database. That ignored file is not uploaded
with Git. Provision a persistent PostgreSQL database, create its application tables and copy
the existing inventory, accounts, orders and editable content before expecting the live store
to match local data. Setting a connection URL alone does not perform this transfer.

The Netlify build derives `.netlify/prisma/schema.prisma` from the current application schema,
changes its provider to PostgreSQL, and generates the production client before Next.js builds.
The local schema remains SQLite. The reference `prisma/schema.postgresql.prisma` is not used,
because it may not contain the latest application fields.

Builds intentionally do not run `db push`, seed scripts, resets or data imports. Database
initialization/migrations and the initial data transfer are separate, reviewed operations.
Do not run `npm run setup` against production: the seed workflow replaces store content.

Set secrets using the Netlify dashboard with both **Builds** and **Functions** scopes:

| Variable                                                    | Purpose                                                                                                                              |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`                                              | Hosted PostgreSQL connection URL, preferably pooled for serverless functions. Required.                                              |
| `AUTH_SECRET`                                               | Random secret of at least 32 characters for account sessions. Required. Keep it stable across deployments.                           |
| `APP_URL`                                                   | Final HTTPS public domain for canonical links and emails. Netlify's default URL is detected when omitted.                            |
| `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_TO`                  | Existing customer/admin email integration. Configure a verified sender to deliver notifications.                                     |
| `CLOUDINARY_URL` or the existing `CLOUDINARY_*` credentials | Persistent storage for new admin image uploads. Vercel Blob's `BLOB_READ_WRITE_TOKEN` is also supported by the existing application. |

Already downloaded product photos under `public/images/products` deploy with the application.
New admin uploads require configured remote storage on Netlify. Local `.env` files and the
generated `.netlify` folder must remain ignored by Git.

Use separate database credentials for previews if enabling them; preview requests should not
write test data to the production store. Netlify uses the same build script in every context.

## Verification

- `node --test scripts/verify-netlify-build.mjs` checks preflight failures and exact schema parity.
- `npm run netlify:check` validates the generated PostgreSQL schema without connecting to it or
  replacing the local Prisma client. Supply PostgreSQL environment variables for this command.
- A successful Netlify production deploy and its live storefront still need to be verified in
  the connected account. Repository configuration is not evidence of a completed deployment.

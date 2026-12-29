# Escalate Wholesale on persistent SQLite

Run a single Next.js server in the trucklutts directory. Mount a private, persistent local disk at /data and give the service account write access. Use a filesystem supporting SQLite locks and hard links. Keep backups outside the release directory.

Set DATABASE_URL to file:/data/escalate.db, APP_URL to https://escalatewholesale.com and AUTH_SECRET to a private random secret of at least 32 characters in the host environment. Leave CATALOG_PREVIEW unset. Configure email and payment credentials separately.

Build with npm ci, npm run db:generate and npm run build. Run npm run start:sqlite. First startup copies prisma/catalog-seed.db to the mounted disk. Subsequent starts preserve the live data. Back up the live database before applying schema migrations. New seed versions do not overwrite live products or orders.

The seed includes public listings and editorial content only. Provision the owner account privately. Never commit a live database or expose the database directory through a web server.

Netlify can serve this SQLite snapshot with CATALOG_PREVIEW=1 in netlify.toml for a read-only preview. Keep the PostgreSQL configuration for transactional Netlify deployments. A Git push alone cannot provision a persistent disk.

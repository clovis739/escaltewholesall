# Tencent Lighthouse deployment (escalatewholesale.com)

The live store runs on the Tencent Lighthouse server `43.173.110.51` (Silicon Valley), beside the
peptideslabus.com site. Netlify keeps building a separate **test copy** from the same pushes; it has
no custom domain and is not the live store.

## How a push reaches the live site

1. A push to `main` starts `.github/workflows/deploy-tencent.yml`.
2. GitHub Actions packs the commit with `git archive` and streams it over SSH to the server.
3. The deploy key can only run `/usr/local/bin/escalatewholesale-update` (from `deploy/tencent/escalatewholesale-update.sh`).
   That script unpacks the release into `/var/www/escalatewholesale-next`, copies `/etc/escalatewholesale/escalatewholesale.env`
   in as `.env`, runs `npm ci` and `scripts/netlify-build.mjs` (PostgreSQL Prisma client + Next.js build)
   with memory and CPU limits, then swaps it in for `/var/www/escalatewholesale` and restarts the `escalatewholesale`
   service on port 3002.
4. If the new release does not answer within 90 seconds, the previous release is restored automatically.
5. The script then checks `https://escalatewholesale.com/` through the server's own Nginx, and the workflow
   checks it again from GitHub.

Deploys run one at a time. A failed build leaves the running site untouched. You can also start a deploy
by hand from the repository's **Actions** tab (**Deploy to Tencent**, then **Run workflow**).

## Server layout

| Path                                    | Purpose                                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------- |
| `/var/www/escalatewholesale`                    | Current release (owned by the `escalatewholesale` user)                                 |
| `/var/www/escalatewholesale-prev`               | Previous release, kept for rollback                                             |
| `/var/lib/escalatewholesale/uploads`            | Admin photo and media uploads, shared by every release                          |
| `/etc/escalatewholesale/escalatewholesale.env`          | Production settings and secrets (never in Git)                                  |
| `/etc/systemd/system/escalatewholesale.service` | Runs `next start` on 127.0.0.1:3002                                             |
| `/etc/nginx/conf.d/escalatewholesale.conf`      | Domain, HTTPS and proxy (reference copy: `deploy/tencent/nginx-escalatewholesale.conf`) |

Before switching domains, point the apex and www DNS records to the server and set
`APP_URL=https://escalatewholesale.com` in `/etc/escalatewholesale/escalatewholesale.env`. Issue a certificate for
both names, install the updated Nginx configuration and deploy script, and verify certificate renewal.

## One-time setup

1. Create a dedicated deploy key pair (`ssh-keygen -t ed25519 -C escalatewholesale-github-deploy -N ""`).
2. On the server, as root, copy `deploy/tencent/` over and run
   `bash install-deploy-access.sh '<public key>'`.
3. In GitHub, add the private key as the repository secret `TENCENT_SSH_KEY`
   (Settings → Secrets and variables → Actions).

## Changing production settings

Edit `/etc/escalatewholesale/escalatewholesale.env` on the server, then redeploy or run `systemctl restart escalatewholesale`.
Changing settings in Netlify only affects the test copy.
The server env must include `ESCALATE_SELF_HOSTED=1` so middleware rewrites (Spanish pages, admin 404) stay on the server.

## The self-check that used to report "HTTP 000"

A Lighthouse server cannot reach its own public IP address, so `curl https://escalatewholesale.com/` run on
the server itself fails even though the site works for visitors. The deploy script checks with
`curl --resolve escalatewholesale.com:443:127.0.0.1 ...`, which goes through the same Nginx and certificate.

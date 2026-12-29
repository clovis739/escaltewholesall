#!/usr/bin/env bash
# Escalate release script for the Tencent Lighthouse server.
#
# Installed as /usr/local/bin/escalatewholesale-update and run as the forced command of the GitHub Actions
# deploy key, so that key can do nothing except deliver a release. It reads a .tar.gz of the
# repository from standard input, builds it beside the running site, swaps it in, and rolls back
# automatically when the new build does not answer. The peptides site and Nginx are never touched.
set -euo pipefail

APP=/var/www/escalatewholesale
NEXT=/var/www/escalatewholesale-next
PREV=/var/www/escalatewholesale-prev
SHARED=/var/lib/escalatewholesale
ENV_FILE=/etc/escalatewholesale/escalatewholesale.env
DOMAIN=escalatewholesale.com
PORT=3002
NODE_BIN=/usr/local/lighthouse/softwares/nodejs/node/bin
export PATH="$NODE_BIN:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

log() { printf '[escalatewholesale-update] %s\n' "$*"; }

# One deploy at a time; a second push waits in GitHub's queue instead of racing this one.
exec 9>/run/lock/escalatewholesale-deploy.lock
flock -n 9 || { log "Another deploy is already running."; exit 75; }

# The workflow sends "deploy <commit sha>". Accept nothing else from the SSH command line.
REQUEST="${SSH_ORIGINAL_COMMAND:-${1:-} ${2:-}}"
read -r ACTION REVISION _ <<<"$REQUEST" || true
if [ "${ACTION:-}" != "deploy" ] || ! [[ "${REVISION:-}" =~ ^[0-9a-f]{7,40}$ ]]; then
  log "Usage: deploy <commit sha>  (with the release .tar.gz on standard input)"
  exit 64
fi

test -s "$ENV_FILE" || { log "Missing $ENV_FILE"; exit 1; }

health_local() {
  curl --fail --silent --max-time 15 -o /dev/null \
    -H "Host: $DOMAIN" -H 'X-Forwarded-Proto: https' "http://127.0.0.1:$PORT/"
}

# Check the public HTTPS address through this server's own Nginx. The server cannot reach its own
# public IP (that is what produced "HTTP 000" before), so pin the domain to 127.0.0.1 instead.
health_https() {
  curl --silent --max-time 15 -o /dev/null -w '%{http_code}' \
    --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN/"
}

wait_healthy() {
  for _ in $(seq 1 45); do
    if health_local; then return 0; fi
    sleep 2
  done
  return 1
}

log "Receiving release $REVISION"
rm -rf "$NEXT"
mkdir -p "$NEXT"
tar -xzf - -C "$NEXT"
test -f "$NEXT/package.json" || { log "Release archive is empty or invalid."; exit 1; }
printf '%s\n' "$REVISION" >"$NEXT/REVISION"

install -m 600 "$ENV_FILE" "$NEXT/.env"

# Admin photo and media uploads live outside the release folder so deploys never delete them.
mkdir -p "$SHARED/uploads"
if [ -d "$APP/uploads" ] && [ ! -L "$APP/uploads" ] && [ -z "$(ls -A "$SHARED/uploads")" ]; then
  log "Moving existing uploads to $SHARED/uploads"
  cp -a "$APP/uploads/." "$SHARED/uploads/"
fi
rm -rf "$NEXT/uploads"
ln -s "$SHARED/uploads" "$NEXT/uploads"

log "Installing dependencies and building (this takes a few minutes)"
# Cap memory and CPU so the build cannot starve the live sites on this 2 GB server.
systemd-run --scope --quiet -p MemoryMax=1200M -p CPUQuota=100% \
  nice -n 10 env -C "$NEXT" PATH="$PATH" HOME=/root \
  NEXT_BUILD_CPUS=1 NODE_OPTIONS=--max-old-space-size=768 NEXT_TELEMETRY_DISABLED=1 \
  bash -c 'npm ci --no-audit --no-fund && node --env-file=.env scripts/netlify-build.mjs'

chown -R escalatewholesale:escalatewholesale "$NEXT" "$SHARED"

log "Switching to the new release"
systemctl stop escalatewholesale
rm -rf "$PREV"
if [ -d "$APP" ]; then mv "$APP" "$PREV"; fi
mv "$NEXT" "$APP"
systemctl start escalatewholesale

if ! wait_healthy; then
  log "New release did not answer on port $PORT. Rolling back."
  journalctl -u escalatewholesale -n 40 --no-pager || true
  systemctl stop escalatewholesale
  rm -rf "$NEXT"
  mv "$APP" "$NEXT"
  if [ -d "$PREV" ]; then mv "$PREV" "$APP"; fi
  systemctl start escalatewholesale
  wait_healthy && log "Previous release restored." || log "Previous release is not answering either."
  exit 1
fi

code="$(health_https || true)"
log "Release $REVISION is live. HTTPS check through Nginx: HTTP $code"
if [ "$code" != "200" ]; then
  log "Warning: the app answers but Nginx/HTTPS did not return 200. Check nginx -t and certificates."
  exit 2
fi

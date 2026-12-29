#!/usr/bin/env bash
# One-time server setup for automatic deploys. Run as root on the Lighthouse server:
#   bash install-deploy-access.sh '<public key of the GitHub Actions deploy key>'
# It installs the release script and lets that one key run it, and nothing else.
set -euo pipefail

PUBKEY="${1:?Pass the deploy public key (ssh-ed25519 ...) as the first argument}"
case "$PUBKEY" in ssh-ed25519\ *) ;; *) echo "Expected an ssh-ed25519 public key."; exit 1 ;; esac

HERE="$(cd "$(dirname "$0")" && pwd)"
install -m 755 "$HERE/novastock-update.sh" /usr/local/bin/novastock-update
install -d -m 755 /var/lib/novastock

install -d -m 700 /root/.ssh
touch /root/.ssh/authorized_keys
chmod 600 /root/.ssh/authorized_keys
LINE="command=\"/usr/local/bin/novastock-update\",restrict $PUBKEY"
if grep -qF "$PUBKEY" /root/.ssh/authorized_keys; then
  echo "Deploy key already present."
else
  printf '%s\n' "$LINE" >>/root/.ssh/authorized_keys
  echo "Deploy key added (restricted to /usr/local/bin/novastock-update)."
fi
restorecon -R /root/.ssh /usr/local/bin/novastock-update 2>/dev/null || true

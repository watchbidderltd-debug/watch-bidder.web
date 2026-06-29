#!/usr/bin/env bash
# Local-dev helper: starts the backend dev server and exposes it through a
# localtunnel so EasyPost (or any provider) can reach POST /tracking/webhook.
#
# Usage:
#   ./scripts/dev-tunnel.sh                 # port 4000, subdomain luvore-track
#   PORT=4000 SUBDOMAIN=my-name ./scripts/dev-tunnel.sh
#
# Register this URL in the EasyPost Dashboard → Webhooks:
#   https://<SUBDOMAIN>.loca.lt/tracking/webhook
set -euo pipefail

PORT="${PORT:-4000}"
SUBDOMAIN="${SUBDOMAIN:-luvore-track}"

cd "$(dirname "$0")/.."

BACKEND_PID=""
TUNNEL_PID=""
cleanup() {
  echo ""
  echo "[dev-tunnel] shutting down…"
  [ -n "$TUNNEL_PID" ] && kill "$TUNNEL_PID" 2>/dev/null || true
  [ -n "$BACKEND_PID" ] && kill "$BACKEND_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "[dev-tunnel] starting backend (npm run start:dev) on :$PORT…"
npm run start:dev &
BACKEND_PID=$!

# Wait for the backend to accept connections (any HTTP response, even 404, is up).
echo "[dev-tunnel] waiting for :$PORT…"
for _ in $(seq 1 60); do
  if curl -s -o /dev/null "http://localhost:$PORT"; then
    break
  fi
  # Bail early if the backend died during boot.
  if ! kill -0 "$BACKEND_PID" 2>/dev/null; then
    echo "[dev-tunnel] backend exited before becoming ready." >&2
    exit 1
  fi
  sleep 1
done

echo "[dev-tunnel] opening tunnel (subdomain: $SUBDOMAIN)…"
npx --yes localtunnel --port "$PORT" --subdomain "$SUBDOMAIN" &
TUNNEL_PID=$!

cat <<EOF

────────────────────────────────────────────────────────────
  Backend:  http://localhost:$PORT
  Webhook:  https://$SUBDOMAIN.loca.lt/tracking/webhook
            ↑ register this in EasyPost Dashboard → Webhooks
  Note: if the subdomain is taken, localtunnel prints a random
        URL above — use that host with /tracking/webhook.
  Ctrl-C to stop both.
────────────────────────────────────────────────────────────

EOF

# Keep running until either child exits, then cleanup trap fires.
wait -n "$BACKEND_PID" "$TUNNEL_PID"

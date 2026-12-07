#!/usr/bin/env bash
# Check that the site and its database answer, and report to healthchecks.io.
# Runs on the server every 5 minutes from cron (see ops/install-cron.sh).
#
# Set HEALTHCHECK_URL in .env to a check's ping URL (https://hc-ping.com/...).
# healthchecks.io then emails you when this reports a failure, and also when the
# pings stop arriving, which is how you hear about the whole Pi being down.
set -uo pipefail
cd "$(dirname "$0")/.."
set -a; . ./.env; set +a

# The web container's /api/health goes through nginx to the API to Postgres,
# so one request checks all three. -H skips nginx's cache.
if body=$(curl -fsS --max-time 15 -H 'Cache-Control: no-cache' http://127.0.0.1:8080/api/health 2>&1) \
   && [[ $body == *'"ok"'* ]]; then
  status=ok
else
  status=fail
fi

if [[ -n ${HEALTHCHECK_URL:-} ]]; then
  suffix=$([[ $status == fail ]] && echo /fail)
  curl -fsS --max-time 10 --retry 3 --data-raw "${body:0:500}" "$HEALTHCHECK_URL$suffix" >/dev/null || true
fi

echo "$(date -Is) $status"
[[ $status == ok ]]

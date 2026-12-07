#!/usr/bin/env bash
# Install (or update) the server's cron jobs: the health check every 5 minutes
# and a database backup every night at 3:30. Safe to run again.
#   ssh user@server legalgap/ops/install-cron.sh
set -euo pipefail
app=$(cd "$(dirname "$0")/.." && pwd)
logs=$HOME/legalgap-backups
mkdir -p "$logs"

jobs="*/5 * * * * $app/ops/healthcheck.sh >> $logs/health.log 2>&1 # legalgap
30 3 * * * $app/ops/backup.sh >> $logs/backup.log 2>&1 # legalgap
0 4 * * 0 tail -n 2000 $logs/health.log > $logs/health.tmp && mv $logs/health.tmp $logs/health.log # legalgap"

# Keep every other job; replace ours.
{ crontab -l 2>/dev/null | grep -v '# legalgap$' || true; echo "$jobs"; } | crontab -
echo "Installed:"
crontab -l | grep '# legalgap$'

#!/usr/bin/env bash
# Copy the server's database dumps to ./backups on this computer, so a failed
# SD card doesn't take the backups with it.
#   ./ops/pull-backups.sh user@server
set -euo pipefail
host=${1:?usage: ./ops/pull-backups.sh user@host}
cd "$(dirname "$0")/.."
mkdir -p backups
scp -q "$host:legalgap-backups/legalgap_*.sql.gz" backups/
ls -1t backups | head -5

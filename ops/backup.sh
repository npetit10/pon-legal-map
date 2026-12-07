#!/usr/bin/env bash
# Dump the database to ~/legalgap-backups and keep the newest 14 dumps.
# Runs on the server from cron (see ops/install-cron.sh).
#
# Restore one with:
#   gunzip -c FILE | docker compose exec -T db psql -U legalgap -d legalgap
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; . ./.env; set +a

dir=${BACKUP_DIR:-$HOME/legalgap-backups}
keep=${BACKUP_KEEP:-14}
mkdir -p "$dir"

file="$dir/legalgap_$(date +%F_%H%M).sql.gz"
# Write to a temporary name first, so a failed dump never looks like a good one.
docker compose exec -T db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists \
  | gzip > "$file.part"
mv "$file.part" "$file"
echo "$(date -Is) wrote $file ($(du -h "$file" | cut -f1))"

# Newest first; delete everything past the first $keep.
ls -1t "$dir"/legalgap_*.sql.gz | tail -n +$((keep + 1)) | xargs -r rm --

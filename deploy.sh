#!/usr/bin/env bash
# Ship the committed code to the server and rebuild the stack there.
#   ./deploy.sh root@203.0.113.10
# Uncommitted changes are not sent. The server's .env is left alone.
set -euo pipefail

host=${1:?usage: ./deploy.sh user@host}
dir=/opt/legalgap

git archive --format=tar HEAD | ssh "$host" "mkdir -p $dir && tar -x -C $dir"
ssh "$host" "cd $dir && test -f .env || { echo 'Create $dir/.env first (see .env.example)'; exit 1; }
  docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build --remove-orphans
  docker image prune -f >/dev/null"
echo "Deployed $(git rev-parse --short HEAD) to $host"

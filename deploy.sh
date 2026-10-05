#!/usr/bin/env bash
# Ship the committed code to the server (into ~/legalgap) and rebuild the stack there.
#   ./deploy.sh nathanael@raspberrypi.local
# Uncommitted changes are not sent. The server's .env is left alone.
set -euo pipefail

host=${1:?usage: ./deploy.sh user@host}
dir=legalgap  # relative to the remote user's home

git archive --format=tar HEAD | ssh "$host" "mkdir -p $dir && tar -x -C $dir"
ssh "$host" "cd $dir && test -f .env || { echo 'Create $dir/.env first (see .env.example)'; exit 1; }
  docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build --remove-orphans
  docker image prune -f >/dev/null"
echo "Deployed $(git rev-parse --short HEAD) to $host"

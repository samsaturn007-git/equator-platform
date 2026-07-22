#!/usr/bin/env bash
# Restore drill (PRD-01 §10) — v0: Postgres only. Run monthly on staging;
# record duration against RTO 4h.
# Usage: restore.sh backups/pg-equator_dev-<stamp>.sql.gz
set -euo pipefail

[ $# -eq 1 ] || { echo "Usage: $0 <pg-dump.sql.gz>"; exit 1; }
COMPOSE_FILE="$(dirname "$0")/../compose/docker-compose.dev.yml"

gunzip -c "$1" | docker compose -f "$COMPOSE_FILE" exec -T postgres \
  psql -U postgres -d equator_dev

echo "Restore complete from $1"
